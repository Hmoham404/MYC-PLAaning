import {workbookSnapshotPlan} from './workbookSnapshot';
import {staffingWeek,type StaffedDay,type StaffingCache} from './fixedStaffing';
import {isReceiptOperation} from './productionRules';
import type {Data,Operation,Override,Plan,Cell,Actual} from './model';
export const addDays=(d:string,n:number)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
export const daysBetween=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
export const key=(op:string,date:string)=>op+'|'+date;
export const netCapacity=(capacity:number,shifts:number,yieldRate=1,scrap=0)=>Math.floor(capacity*shifts*yieldRate*(1-scrap));
export const cycleCapacity=(hours:number,pauses:number,cycle:number,pieces:number)=>Math.floor(Math.max(0,hours-pauses)*3600/cycle)*pieces;
export function capacityPerShift(op:Operation & Pick<Override,'quantityPerShift'|'quantityReferenceHours'|'workRegime'>,nominalHours=op.hours){if(op.quantityPerShift!==undefined)return Math.floor(op.quantityPerShift*(op.quantityReferenceHours?op.hours/op.quantityReferenceHours:1)+1e-8);const productive=Math.max(0,op.hours-op.setupHours);switch(op.capacityMode){case 'cycle':return cycleCapacity(productive,op.pauseHours||0,op.cycleSeconds||1,op.piecesPerCycle||1);case 'hour':return Math.floor(op.capacity*productive);case 'day':return Math.floor(op.capacity/Math.max(1,op.shifts)*(op.workRegime?op.hours/nominalHours:1));default:return Math.floor(op.capacity*productive/nominalHours)}}
export const balance=(opening:number,production:number,consumption:number,receipts=0,shipments=0)=>opening+production+receipts-consumption-shipments;
export const staffing=(n:number,rate:number,method:Data['settings']['absenceMethod'])=>Math.ceil(method==='excel'?n*(1+rate):method==='coverage'?n/(1-rate):n);
export function params(data:Data,op:Operation,date:string):Operation & Override {
 const p:Operation&Override={...op,from:date,to:date,workSaturday:data.settings.saturday,workSunday:data.settings.sunday,available:data.settings.available};
 for(const v of data.overrides) if(date>=v.from&&date<=v.to&&(!v.operation||v.operation===op.id)){if(v.workRegime)delete p.dailyHours;if(v.quantityPerShift!==undefined&&v.quantityReferenceHours===undefined)delete p.quantityReferenceHours;Object.assign(p,v)}
 if(p.workRegime){p.hours=48/p.workRegime.days;p.workSaturday=p.workRegime.days===6;p.workSunday=false}
 if(p.dailyHours!==undefined)p.hours=p.dailyHours;
 // Only an explicit factory day decision can reopen an earlier factory closure.
 let factoryClosed=false,dayStatus:Override['dayStatus'];
 for(const rule of data.overrides)if(!rule.operation&&date>=rule.from&&date<=rule.to){if(rule.workRegime&&dayStatus==='work')dayStatus=undefined;if(rule.closed){factoryClosed=true;dayStatus=rule.dayStatus}else if(rule.dayStatus==='work'){factoryClosed=false;dayStatus='work'}}
 if(dayStatus==='work'){p.workSaturday=true;p.workSunday=true}
 if(dayStatus)p.dayStatus=dayStatus;else delete p.dayStatus;
 if(factoryClosed)p.closed=true;
 return p;
}
export function topological(ops:Operation[]):Operation[]{
 const result:Operation[]=[],visiting=new Set<string>(),done=new Set<string>();
 const outputs=new Set<string>(); for(const o of ops){if(outputs.has(o.output))throw Error('Plusieurs opérations produisent '+o.output+' : définir une alternative explicite.');outputs.add(o.output)}
 function visit(o:Operation){if(done.has(o.id))return;if(visiting.has(o.id))throw Error('Cycle dans la gamme : '+o.name);visiting.add(o.id);for(const i of o.inputs){const parent=ops.find(x=>x.output===i.item);if(parent)visit(parent)}visiting.delete(o.id);done.add(o.id);result.push(o)}
 ops.forEach(visit); return result;
}
export function upsertActuals(existing:Actual[],incoming:Actual[]){const m=new Map(existing.map(a=>[a.id,a]));for(const a of incoming){if(!a.id||!Number.isInteger(a.good)||a.good<0||!Number.isInteger(a.rejects)||a.rejects<0||!Number.isInteger(a.shift)||a.shift<1||a.shift>3||!a.machine||!/^\d{4}-\d{2}-\d{2}$/.test(a.date))throw Error('Relevé QOS invalide');m.set(a.id,a)}return [...m.values()]}
export function validate(data:Data){
 if(!Number.isInteger(data.settings.days)||data.settings.days<1||data.settings.days>366)throw Error('Horizon : 1 à 366 jours.');
 if(data.settings.available<0||data.settings.absence<0||data.settings.absence>=1)throw Error('Effectif ou absentéisme invalide.');
 const target=data.settings.workforceTarget;if(target&&(!Number.isInteger(target.min)||!Number.isInteger(target.max)||target.min<1||target.max<target.min))throw Error('Cible d’effectif invalide.');
 if(data.settings.weeklyStaffing&&(!Number.isSafeInteger(data.settings.available)||!Number.isFinite(data.settings.support)||data.settings.support<0||data.operations.some(op=>!Number.isSafeInteger(op.operators)||op.operators<0)||data.overrides.some(rule=>rule.operators!==undefined&&(!Number.isSafeInteger(rule.operators)||rule.operators<0))))throw Error('Effectifs invalides pour la répartition hebdomadaire.');
 const ids=new Set<string>();for(const o of data.operations){if(ids.has(o.id))throw Error('Identifiant opération dupliqué');ids.add(o.id);if(o.capacity<=0||o.hours<=0||o.yield<=0||o.yield>1||o.scrap<0||o.scrap>=1||o.initial<0||o.operators<0||o.shifts<0||o.shifts>3||o.inputs.some(i=>i.quantity<=0))throw Error('Paramètres invalides : '+o.name)}
 for(const o of data.orders)if(!data.products.some(p=>p.id===o.product)||o.quantity<=0||o.delivered<0||o.delivered>o.quantity||o.margin<0)throw Error('Commande invalide : '+o.id);
 if(new Set(data.orders.map(o=>o.id)).size!==data.orders.length)throw Error('Référence de commande dupliquée');
 for(const v of data.overrides){if((v.dayStatus!==undefined&&!['work','leave','rest'].includes(v.dayStatus))||(v.dailyHours!==undefined&&(!Number.isFinite(v.dailyHours)||v.dailyHours<=0||v.dailyHours>12))||(v.workRegime&&v.workRegime.days!==5&&v.workRegime.days!==6)||(v.quantityReferenceHours!==undefined&&(!Number.isFinite(v.quantityReferenceHours)||v.quantityReferenceHours<=0))||v.from>v.to||(v.quantityPerShift!==undefined&&(!Number.isSafeInteger(v.quantityPerShift)||v.quantityPerShift<=0))||(v.shifts!==undefined&&(!Number.isInteger(v.shifts)||v.shifts<0||v.shifts>3))||(v.capacity!==undefined&&(!Number.isFinite(v.capacity)||v.capacity<=0))||(v.hours!==undefined&&(v.hours<=0||v.hours>12))||(v.yield!==undefined&&(v.yield<=0||v.yield>1))||(v.scrap!==undefined&&(v.scrap<0||v.scrap>=1)))throw Error('Paramètre de simulation invalide')}
 for(const r of data.receipts)if(!Number.isFinite(r.quantity)||r.quantity<0)throw Error('Réception invalide');
 topological(data.operations);
}
// Deterministic backward requirements followed by a finite-capacity chronological dispatch.
export function plan(data:Data):Plan{
 const snapshot=workbookSnapshotPlan(data);if(snapshot)return snapshot;
 validate(data);const ops=topological(data.operations),s=data.settings;
 // Effective rules are immutable during one calculation; reuse each resolution.
 const parameterCache=new Map<string,Operation & Override>();
 const effective=(op:Operation,date:string)=>{const address=key(op.id,date);let value=parameterCache.get(address);if(!value){value=params(data,op,date);parameterCache.set(address,value)}return value};
 const dates=Array.from({length:s.days},(_,i)=>addDays(s.start,i));
 const result:Plan={cells:{},dates,orders:[],workforce:{},alerts:[],stock:{},assignments:[]};
 const staffed:Record<string,StaffedDay>={},staffingCache:StaffingCache=new Map();
 const inventory:Record<string,number>={};ops.forEach(o=>inventory[o.output]=o.initial);
 const held:{item:string;until:string;quantity:number}[]=[];
 const reserved={...inventory};const tasks:{op:Operation;remaining:number;launch:string;order:string;priority:number;due:string}[]=[];
 const pendingReceipts=data.receipts.map(r=>({...r}));
 const sorted=[...data.orders].sort((a,b)=>b.priority-a.priority||a.etd.localeCompare(b.etd)||a.id.localeCompare(b.id));
 const working=(date:string,o:Operation)=>{const p=effective(o,date),day=new Date(date+'T12:00Z').getUTCDay();return !p.closed&&(day!==6||p.workSaturday)&&(day!==0||p.workSunday)};
 function back(o:Operation,q:number,due:string,order:string,priority:number):string{
  const take=Math.min(reserved[o.output]||0,q);reserved[o.output]=(reserved[o.output]||0)-take;q-=take;
  for(const receipt of pendingReceipts)if(receipt.item===o.output&&receipt.date>=s.start&&receipt.date<=due){const used=Math.min(q,receipt.quantity);receipt.quantity-=used;q-=used}
  if(q<=0)return due;
  if(isReceiptOperation(o)){result.alerts.push({date:due<s.start?s.start:due,operation:o.id,message:`Réception magasin requise : ${q.toLocaleString('fr-FR')} pcs de ${o.name} avant le ${due}.`});return due}
  let left=q,d=due,count=0;
  while(left>0&&count++<730){if(working(d,o)){const p=effective(o,d);left-=netCapacity(capacityPerShift(p,o.hours),p.shifts*p.machines.length,p.capacityMode==='historical'&&p.quantityPerShift===undefined?1:p.yield,p.capacityMode==='historical'&&p.quantityPerShift===undefined?0:p.scrap)}if(left>0)d=addDays(d,-1)}
  const launch=d;tasks.push({op:o,remaining:q,launch:s.dispatch==='earliest'?s.start:launch,order,priority,due});
  for(const i of o.inputs){const parent=ops.find(x=>x.output===i.item);const need=Math.ceil(q*i.quantity/(1-o.scrap));if(parent)back(parent,need,addDays(launch,-Math.max(1,parent.transfer)),order,priority)}return launch;
 }
 const shipment:Record<string,number>={};
 const allocated:Record<string,number>={},shipped:Record<string,number>={},reservedFinished:Record<string,number>={};
 for(const o of sorted){const product=data.products.find(p=>p.id===o.product)!;const op=ops.find(x=>x.output===product.finished);if(!op)throw Error('Gamme sans produit fini : '+product.name);shipment[o.id]=Math.max(0,o.quantity-o.delivered);const launch=product.routingConfirmed===false?s.start:back(op,shipment[o.id],addDays(o.etd,-o.margin),o.id,o.priority);if(product.routingConfirmed===false)result.alerts.push({date:s.start,message:o.id+' : gamme ou mod\u00e8le \u00e0 pr\u00e9ciser.'});result.orders.push({id:o.id,quantity:0,remaining:shipment[o.id],finish:null,late:null,marginGap:null,launch,feasible:false})}
 for(const date of dates){
  if(s.weeklyStaffing&&!staffed[date]){const weekday=new Date(date+'T12:00Z').getUTCDay(),last=addDays(date,6-((weekday+6)%7)),weekDates=dates.filter(d=>d>=date&&d<=last);const weight:Record<string,number>={};for(const task of tasks)weight[task.op.id]=(weight[task.op.id]||0)+task.remaining/Math.max(1,capacityPerShift(effective(task.op,date),task.op.hours));const fixed=staffingWeek(data,weekDates,ops,(op,day)=>effective(op,day),weight,staffingCache);Object.assign(staffed,fixed.days);(result.staffingIssues??=[]).push(...fixed.issues)}
  const allocation=staffed[date];
  const opening={...inventory};const usedMachines=new Set<string>();let rawPeople=allocation?.raw||0;let available=s.available;for(const v of data.overrides)if(!v.operation&&date>=v.from&&date<=v.to&&v.available!==undefined)available=v.available;
  if(s.workforceTarget)available=Math.min(available,s.workforceTarget.max);
  const deptUsed:Record<string,number>={};let demandPeople=allocation?.requested||0;const usedOps=new Set<string>();
  for(const r of data.receipts.filter(r=>r.date===date))inventory[r.item]=(inventory[r.item]||0)+r.quantity;
  // availableInput excludes today's production: transfer is at least one day.
  const availableInput={...inventory};
  for(const h of held)if(h.until>date)availableInput[h.item]=(availableInput[h.item]||0)-h.quantity;
  const queue=[...tasks].filter(t=>t.remaining>0&&(t.launch<=date||!!s.workforceTarget)).sort((a,b)=>Number(b.launch<=date)-Number(a.launch<=date)||b.priority-a.priority||a.due.localeCompare(b.due)||ops.indexOf(a.op)-ops.indexOf(b.op));
  for(const t of queue){const op=t.op,p={...effective(op,date)};if(usedOps.has(op.id)||!working(date,op)||allocation?.blocked)continue;
   if(allocation)p.shifts=Math.max(0,...p.machines.flatMap(machine=>[1,2,3].filter(shift=>allocation.slots.has(machine+'|'+shift))));
   const advance=t.launch>date;if(!allocation&&advance&&s.workforceTarget&&rawPeople>0&&staffing(rawPeople+s.support,s.absence,s.absenceMethod)>=s.workforceTarget.min)continue;
   const actuals=data.actuals.filter(a=>a.operation===op.id&&a.date===date);
   const theoretical=netCapacity(capacityPerShift(p,op.hours),p.shifts*p.machines.length,p.capacityMode==='historical'&&p.quantityPerShift===undefined?1:p.yield,p.capacityMode==='historical'&&p.quantityPerShift===undefined?0:p.scrap);
   if(!allocation)demandPeople+=staffing(p.operators*p.shifts*p.machines.length,s.absence,s.absenceMethod);
   let qty=0,shifts=0;const machines:string[]=[];const alerts:string[]=[];const shiftDetails:{machine:string;shift:number;planned:number}[]=[];
   const inputLimit=()=>Math.floor(Math.min(Infinity,...op.inputs.map(i=>(availableInput[i.item]||0)/i.quantity*(1-p.scrap))));
   for(let shift=1;shift<=p.shifts;shift++)for(const machine of p.machines){
    if(qty>=t.remaining||inputLimit()<=0)break;
    if(!allocation&&advance&&s.workforceTarget&&rawPeople>0&&staffing(rawPeople+s.support,s.absence,s.absenceMethod)>=s.workforceTarget.min)break;
    if(machine===p.machineDown||usedMachines.has(machine+'|'+shift)||allocation&&!allocation.slots.has(machine+'|'+shift))continue;
    const nextPeople=allocation?rawPeople:rawPeople+p.operators;const needed=staffing(nextPeople+s.support,s.absence,s.absenceMethod);
    if(!allocation&&(needed>available||(deptUsed[p.department]||0)+p.operators>(s.skillCapacity[p.department]??Infinity))){alerts.push('Effectif disponible insuffisant');continue}
    const cap=netCapacity(capacityPerShift(p,op.hours),1,p.capacityMode==='historical'&&p.quantityPerShift===undefined?1:p.yield,p.capacityMode==='historical'&&p.quantityPerShift===undefined?0:p.scrap);
    const produced=Math.min(cap,t.remaining-qty,inputLimit());if(produced<=0)continue;
    shiftDetails.push({machine,shift,planned:produced});
    qty+=produced;rawPeople=nextPeople;deptUsed[p.department]=(deptUsed[p.department]||0)+p.operators;usedMachines.add(machine+'|'+shift);machines.push(machine+' / '+shift);shifts=Math.max(shifts,shift);
    for(const i of op.inputs)availableInput[i.item]-=Math.ceil(produced*i.quantity/(1-p.scrap));
   }
   const actual=actuals.length?actuals.reduce((n,a)=>n+a.good,0):null;
   const produced=actual===null?qty:actual;
   const actualGross=actuals.reduce((n,a)=>n+a.good+a.rejects,0);
   if(actual!==null){for(const i of op.inputs){const extra=Math.ceil(actualGross*i.quantity)-Math.ceil(qty*i.quantity/(1-p.scrap));availableInput[i.item]=(availableInput[i.item]||0)-extra;if(availableInput[i.item]<0)alerts.push('Réalisé incohérent avec les stocks : inventaire à rapprocher')}}
   for(const i of op.inputs)inventory[i.item]=(inventory[i.item]||0)-(actual===null?Math.ceil(produced*i.quantity/(1-p.scrap)):Math.ceil(actualGross*i.quantity));
   inventory[op.output]=(inventory[op.output]||0)+produced;t.remaining=Math.max(0,t.remaining-produced);
   if(produced>0)result.assignments!.push({order:t.order,operation:op.id,date,quantity:produced});
   if(produced)held.push({item:op.output,until:addDays(date,Math.max(1,op.transfer)),quantity:produced});
   if(qty<Math.min(t.remaining+produced,theoretical)&&!alerts.length)alerts.push('Composant ou ressource limitant');
   result.cells[key(op.id,date)]={date,operation:op.id,planned:qty,quantity:produced,actual,stockStart:opening[op.output]||0,stock:inventory[op.output],consumed:0,shifts,operators:staffing(p.operators*machines.length,s.absence,s.absenceMethod),machines,alerts,shiftDetails};usedOps.add(op.id);
  }
  // Actuals on operations with no remaining requirements still update physical projections.
  for(const op of ops)if(!usedOps.has(op.id)){
   const aa=data.actuals.filter(a=>a.operation===op.id&&a.date===date);if(aa.length){const q=aa.reduce((n,a)=>n+a.good,0),gross=aa.reduce((n,a)=>n+a.good+a.rejects,0);for(const i of op.inputs)inventory[i.item]=(inventory[i.item]||0)-Math.ceil(gross*i.quantity);inventory[op.output]=(inventory[op.output]||0)+q;held.push({item:op.output,until:addDays(date,Math.max(1,op.transfer)),quantity:q});result.cells[key(op.id,date)]={date,operation:op.id,planned:0,actual:q,quantity:q,stockStart:opening[op.output]||0,stock:inventory[op.output],consumed:0,shifts:0,operators:0,machines:[],alerts:['Réalisé hors besoins planifiés']}}
  }
  for(const o of sorted){const product=data.products.find(p=>p.id===o.product)!;const outcome=result.orders.find(x=>x.id===o.id)!;if(shipment[o.id]>0){const q=Math.min(shipment[o.id],Math.max(0,(inventory[product.finished]||0)-(reservedFinished[product.finished]||0)));allocated[o.id]=(allocated[o.id]||0)+q;reservedFinished[product.finished]=(reservedFinished[product.finished]||0)+q;shipment[o.id]-=q;outcome.quantity+=q;outcome.remaining=shipment[o.id]}if(!shipment[o.id]&&!outcome.finish){outcome.finish=date;outcome.late=daysBetween(o.etd,date);outcome.marginGap=daysBetween(addDays(o.etd,-o.margin),date);outcome.feasible=outcome.late<=0;for(const t of tasks)if(t.order===o.id)t.remaining=0}}
  // Finished goods remain physically present and reserved until the ETD shipment.
  for(const o of sorted)if(date>=o.etd){const item=data.products.find(p=>p.id===o.product)!.finished;const q=(allocated[o.id]||0)-(shipped[o.id]||0);inventory[item]=(inventory[item]||0)-q;reservedFinished[item]=(reservedFinished[item]||0)-q;shipped[o.id]=(shipped[o.id]||0)+q}
  const open=allocation?.open??ops.some(op=>!isReceiptOperation(op)&&working(date,op)&&effective(op,date).shifts>0);
  result.workforce[date]={used:allocation?allocation.people:rawPeople?staffing(rawPeople+s.support,s.absence,s.absenceMethod):0,available,unconstrained:allocation?allocation.requested:demandPeople?demandPeople+staffing(s.support,s.absence,s.absenceMethod):0,...(allocation?{requested:allocation.requested,staffingBlocked:allocation.blocked}:{}),...(s.workforceTarget||allocation?{open,targetGap:open&&s.workforceTarget?Math.max(0,s.workforceTarget.min-(allocation?allocation.people:rawPeople?staffing(rawPeople+s.support,s.absence,s.absenceMethod):0)):0}:{})};
  for(const op of ops){const k=key(op.id,date),c:Cell=result.cells[k]||{date,operation:op.id,planned:0,quantity:0,actual:null,stockStart:opening[op.output]||0,stock:0,consumed:0,shifts:0,operators:0,machines:[],alerts:[]};if(allocation){const slots=op.machines.flatMap(machine=>[1,2,3].filter(shift=>allocation.requestedSlots.has(machine+'|'+shift)));const requested=effective(op,date),prescribed=allocation.blocked&&requested.fixedShifts;c.assignedShifts=working(date,op)?prescribed?requested.shifts:Math.max(0,...slots):0;c.assignedOperators=working(date,op)?staffing(requested.operators*(prescribed?requested.shifts*op.machines.length:slots.length),s.absence,s.absenceMethod):0;c.staffingBlocked=allocation.blocked;if(allocation.blocked)c.alerts.push('Répartition hebdomadaire à corriger : postes non affectables')}c.stock=inventory[op.output]||0;c.consumed=c.stockStart+c.quantity-c.stock;if(c.stock<op.safety&&shipment&&tasks.some(t=>t.remaining>0&&t.op.inputs.some(i=>i.item===op.output)))c.alerts.push('Stock sous le seuil de sécurité');if(c.stock<0)c.alerts.push('Stock négatif : rapprochement nécessaire');result.cells[k]=c;for(const message of [...new Set(c.alerts)])if(result.alerts.length<500)result.alerts.push({date,operation:op.id,message})}
 }
 for(const o of result.orders){if(o.remaining>0)result.alerts.push({date:dates.at(-1)!,message:`${o.id} : ${o.remaining.toLocaleString('fr-FR')} pièces non couvertes sur l’horizon`});else if(o.marginGap!==null&&o.marginGap>0)result.alerts.push({date:o.finish!,message:`${o.id} : marge de sécurité réduite de ${o.marginGap} jours ; écart ETD ${o.late} jours`})}
 if(s.workforceTarget){const low=dates.filter(d=>(result.workforce[d].targetGap||0)>0);if(low.length)result.alerts.push({date:low[0],message:`Cible d’effectif ${s.workforceTarget.min}–${s.workforceTarget.max} : ${low.length} jour(s) ouvert(s) sous le minimum. Vérifier les besoins, composants, équipes et ressources ; la répartition est heuristique.`})}
 for(const issue of result.staffingIssues||[])result.alerts.push(issue);
 result.stock=inventory;return result;
}
export function score(p:Plan){return p.orders.reduce((n,o)=>n+o.remaining*10000+Math.max(0,o.late||0)*1000,0)}
export function recommendations(data:Data,baseline:Plan){
 const candidates:{label:string;override:Override}[]=[{label:'Ouvrir les samedis',override:{from:data.settings.start,to:addDays(data.settings.start,data.settings.days-1),workSaturday:true}},{label:'Passer à trois équipes',override:{from:data.settings.start,to:addDays(data.settings.start,data.settings.days-1),shifts:3}}];
 return candidates.map(c=>{const next=plan({...data,overrides:[...data.overrides,c.override]});return {...c,plan:next,gain:score(baseline)-score(next),recovered:baseline.orders.reduce((n,o)=>n+o.remaining,0)-next.orders.reduce((n,o)=>n+o.remaining,0),staff:Math.max(...Object.values(next.workforce).map(w=>w.used))-Math.max(...Object.values(baseline.workforce).map(w=>w.used))}}).filter(c=>c.gain>0).sort((a,b)=>b.gain-a.gain);
}
