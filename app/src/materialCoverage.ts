import {key,params,topological} from './engine';
import {isReceiptOperation} from './productionRules';
import type {Data,Operation,Plan} from './model';
import type {BomLine,MaterialBalance,MaterialStatus,MrpResult,MrpState} from './mrpModel';
const epsilon=1e-8;
const pieces=(quantity:number,unit:string)=>unit==='PC'?Math.ceil(quantity-epsilon):quantity;
// A receipt confirmed after the inventory remains a dated movement. It must not
// become opening stock and retrospectively cover an earlier production day.
const arrivalDate=(receipt:MrpState['materials'][number]['receipts'][number])=>receipt.status==='planned'?receipt.date:receipt.receivedOn||null;
export const materialStatusLabel=(status:MaterialStatus)=>({covered:'Couvert',shortage:'Manque',late:'Livraison tardive',unknown:'À compléter',none:'Sans besoin'}[status]);

// Independent net explosion includes work that finite capacity could not schedule.
// Stocks and incoming semi-finished items are each reserved only once.
function netRequirements(data:Data,through:string){
 const ops=topological(data.operations),inventory=Object.fromEntries(ops.map(op=>[op.output,op.initial])),receipts=data.receipts.filter(r=>r.date>=data.settings.start).map(r=>({...r})),required:Record<string,number>={};
 function need(op:Operation,quantity:number,due:string){
  const stock=Math.min(quantity,Math.max(0,inventory[op.output]||0));inventory[op.output]-=stock;quantity-=stock;
  for(const receipt of receipts)if(receipt.item===op.output&&receipt.date<=due){const take=Math.min(quantity,receipt.quantity);receipt.quantity-=take;quantity-=take}
  if(quantity<=0||isReceiptOperation(op))return;
  required[op.id]=(required[op.id]||0)+quantity;
  const scrap=params(data,op,due).scrap;
  for(const input of op.inputs){const parent=ops.find(p=>p.output===input.item);if(parent)need(parent,Math.ceil(quantity*input.quantity/(1-scrap)-epsilon),due)}
 }
 for(const order of [...data.orders].filter(o=>o.etd<=through).sort((a,b)=>b.priority-a.priority||a.etd.localeCompare(b.etd)||a.id.localeCompare(b.id))){
  const product=data.products.find(p=>p.id===order.product);if(!product||product.routingConfirmed===false)continue;
  const op=ops.find(op=>op.output===product.finished);if(op)need(op,Math.max(0,order.quantity-order.delivered),order.etd);
 }
 return required;
}

export function analyseMaterials(data:Data,plan:Plan,through=plan.dates.at(-1)!):MrpResult{
 const state=data.mrp;if(!state)return {materials:[],cells:{},unmapped:[],incompleteOperations:[],unresolvedOrders:[]};
 const dates=plan.dates.filter(d=>d>=state.stockDate&&d<=through),required=netRequirements(data,through),allDates=plan.dates.filter(d=>d<=through);
 const cells:MrpResult['cells']={},demand:Record<string,Record<string,number>>={},extra:Record<string,number>={},incomplete:Record<string,string[]>={};
 const usedBy:Record<string,Set<string>>={},operationUnits:Record<string,{scheduled:Record<string,number>;missing:number;shipment:Record<string,number>;missingShipment:number}>={};
 for(const op of data.operations){
  const scheduled:Record<string,number>={},shipment:Record<string,number>={};let produced=0,shipped=0;
  for(const date of allDates){const cell=plan.cells[key(op.id,date)];if(!cell)continue;
   // Cell.consumed is a net stock movement: add same-day product receipts
   // back to recover actual outgoing units (including received finished goods).
   const outgoing=Math.max(0,cell.consumed+data.receipts.filter(r=>r.item===op.output&&r.date===date).reduce((n,r)=>n+r.quantity,0));
   produced+=cell.quantity;shipped+=outgoing;
   if(date<state.stockDate)continue;
   const actuals=data.actuals.filter(a=>a.operation===op.id&&a.date===date);
   scheduled[date]=cell.actual!==null?actuals.reduce((n,a)=>n+a.good+a.rejects,0):Math.ceil(cell.quantity/(1-params(data,op,date).scrap)-epsilon);
   shipment[date]=outgoing;
  }
  const product=data.products.find(p=>p.finished===op.output),ordered=product?data.orders.filter(o=>o.product===product.id&&o.etd<=through).reduce((n,o)=>n+Math.max(0,o.quantity-o.delivered),0):0;
  operationUnits[op.id]={scheduled,shipment,missing:Math.max(0,(required[op.id]||0)-produced)/(1-params(data,op,through).scrap),missingShipment:Math.max(0,ordered-shipped)};
 }
 const active=state.bom.filter(line=>line.enabled&&line.operation&&(line.basis==='shipment'||!state.noMaterialOperations.includes(line.operation)));
 for(const line of active){
  const units=operationUnits[line.operation!];if(!units)continue;
  const daily=line.basis==='shipment'?units.shipment:units.scheduled,missing=line.basis==='shipment'?units.missingShipment:units.missing;
  const material=state.materials.find(m=>m.code===line.material),quantity=Object.values(daily).reduce((n,q)=>n+q,0)+missing;
  if(quantity<=epsilon||line.usage===0)continue;
  // Shipping supplies remain in the shared material ledger, but must not turn
  // a manufacturing shift red. Its colour checks production BOM lines only.
  if(line.basis==='production'){usedBy[line.material]??=new Set();Object.entries(daily).forEach(([date,q])=>{if(q>0)usedBy[line.material].add(key(line.operation!,date))})}
  if(line.usage===null||!material||material.unit!==line.unit){(incomplete[line.material]??=[]).push(line.id);continue}
  demand[line.material]??={};for(const [date,q] of Object.entries(daily))demand[line.material][date]=(demand[line.material][date]||0)+q*line.usage;
  extra[line.material]=(extra[line.material]||0)+missing*line.usage;
 }
 const materials:MaterialBalance[]=state.materials.map(material=>{
  let consumed=0,received=0,minimum=material.onHand??0,firstShortage:string|null=null;
  const timeline=dates.map((date,index)=>{
   const previous=pieces(consumed,material.unit);consumed+=demand[material.code]?.[date]||0;
   const cumulative=pieces(consumed,material.unit),today=cumulative-previous;
   const arrival=material.receipts.filter(r=>{const due=arrivalDate(r);return due&&due>=state.stockDate&&due<=date&&(!dates[index-1]||due>dates[index-1])}).reduce((n,r)=>n+r.quantity,0);
   received+=arrival;const balance=material.onHand===null?null:material.onHand+received-cumulative;
   if(balance!==null){minimum=Math.min(minimum,balance);if(balance< -epsilon&&!firstShortage)firstShortage=date}
   return {date,consumed:today,received:arrival,balance};
  });
  const scheduled=pieces(consumed,material.unit),requirement=pieces(consumed+(extra[material.code]||0),material.unit),transit=material.receipts.filter(r=>{const due=arrivalDate(r);return due&&due>=state.stockDate&&due<=through}).reduce((n,r)=>n+r.quantity,0);
  const balance=material.onHand===null?null:material.onHand+transit-requirement,shortage=Math.max(0,-minimum,balance===null?0:-balance);
  const gaps=incomplete[material.code]||[];
  const status:MaterialStatus=gaps.length||material.onHand===null?'unknown':shortage>epsilon?(balance!==null&&balance>=-epsilon?'late':'shortage'):requirement-scheduled>epsilon?'unknown':requirement>epsilon?'covered':'none';
  for(const cell of usedBy[material.code]||[]){
   const date=cell.slice(cell.lastIndexOf('|')+1),day=timeline.find(d=>d.date===date);
   const cellStatus:MaterialStatus=gaps.length||material.onHand===null?'unknown':day?.balance!==null&&day?.balance!==undefined&&day.balance< -epsilon?'shortage':'covered';
   const previous=cells[cell],rank=(status:MaterialStatus)=>status==='shortage'?2:status==='unknown'?1:0;
   // Retain just the materials responsible for the displayed status. A covered
   // pin or adhesive must not be listed as missing beside an exhausted mirror.
   if(!previous||rank(cellStatus)>rank(previous.status))cells[cell]={status:cellStatus,materials:[material.code]};
   else if(cellStatus===previous.status)cells[cell]={status:cellStatus,materials:[...new Set([...previous.materials,material.code])]};
  }
  return {material,requirement,scheduled,unscheduled:Math.max(0,requirement-scheduled),transit,balance,shortage,firstShortage,status,timeline,incomplete:gaps};
 });
 const incompleteOperations=data.operations.filter(op=>!isReceiptOperation(op)&&!state.noMaterialOperations.includes(op.id)&&!active.some(line=>line.operation===op.id&&line.basis==='production')&&((required[op.id]||0)>0||Object.values(operationUnits[op.id]?.scheduled||{}).some(q=>q>0))).map(op=>op.id);
 for(const id of incompleteOperations)for(const date of dates)if((operationUnits[id]?.scheduled[date]||0)>0)cells[key(id,date)]={status:'unknown',materials:[]};
 const unresolvedOrders=data.orders.filter(o=>o.etd<=through&&data.products.find(p=>p.id===o.product)?.routingConfirmed===false).map(o=>o.id);
 return {materials,cells,unmapped:state.bom.filter(line=>line.enabled&&(!line.operation||!data.operations.some(op=>op.id===line.operation))),incompleteOperations,unresolvedOrders};
}

export function validateMrp(state:MrpState){
 const validDate=(value:string)=>/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00Z'))&&new Date(value+'T12:00Z').toISOString().slice(0,10)===value;
 if(!validDate(state.stockDate))throw Error('Date d’inventaire invalide.');
 if(new Set(state.materials.map(m=>m.code)).size!==state.materials.length)throw Error('Code matière dupliqué.');
 for(const material of state.materials){if(!material.code||!material.unit||(material.onHand!==null&&(!Number.isFinite(material.onHand)||material.onHand<0||material.unit==='PC'&&!Number.isSafeInteger(material.onHand))))throw Error('Stock invalide : '+material.code);
  for(const receipt of material.receipts)if(!Number.isFinite(receipt.quantity)||receipt.quantity<0||material.unit==='PC'&&!Number.isSafeInteger(receipt.quantity)||receipt.date!==null&&!validDate(receipt.date)||receipt.receivedOn!==undefined&&!validDate(receipt.receivedOn))throw Error('Réception invalide : '+material.code);
 }
 for(const line of state.bom){if(!state.materials.some(m=>m.code===line.material))throw Error('Matière absente : '+line.material);if(line.usage!==null&&(!Number.isFinite(line.usage)||line.usage<0))throw Error('Consommation unitaire invalide.');}
}
export function receiveMaterial(state:MrpState,code:string,id:string,date=state.stockDate):MrpState{
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00Z'))||new Date(date+'T12:00Z').toISOString().slice(0,10)!==date)throw Error('Date de réception invalide.');
 const next=structuredClone(state),material=next.materials.find(m=>m.code===code),receipt=material?.receipts.find(r=>r.id===id);
 if(!material||!receipt||receipt.status==='received')return state;
 if(material.onHand===null)throw Error('Renseignez le stock physique avant de réceptionner.');
 if(date>state.stockDate)receipt.receivedOn=date;else material.onHand+=receipt.quantity;
 receipt.status='received';validateMrp(next);return {...next,updatedAt:new Date().toISOString()};
}
