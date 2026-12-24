import sourceData from './workbook-source.json';
import seed from './seed.json';
import {columnIndex,type WorkbookSource} from './workbookEngine';
import {originalWorkbookOrders,workbookOrderReset} from './workbookOrders';
import {applyWorkbookReference} from './workbookReference';
import type {Data,Plan,WorkbookSnapshot} from './model';

const source=sourceData as WorkbookSource;
export const requestedWorkbookRevision='exact-workbook-'+source.id+'-2026-12-23';
const mappings=[
 {operation:'k-assembly',teams:6,quantity:5,stock:7},
 {operation:'k-cover',teams:10,quantity:11,stock:12},
 {operation:'k-weld',teams:10,quantity:11,stock:13},
 {operation:'k-print',teams:16,quantity:15,stock:17},
 {operation:'k-meta-cover',teams:20,quantity:19,stock:23},
 {operation:'k-meta-base',teams:22,quantity:21,stock:24},
 {operation:'a-assembly',teams:29,quantity:28,stock:30},
 {operation:'a-inj',teams:33,quantity:34,stock:35},
 {operation:'a-base-inj',teams:33,quantity:34,stock:36},
 {operation:'a-print',teams:39,quantity:38,stock:40},
 {operation:'a-file-meta-cover',teams:43,quantity:42,stock:46},
 {operation:'a-file-meta-base',teams:45,quantity:44,stock:47},
 {operation:'b-meta',teams:52,quantity:51,stock:53},
];
const number=(address:string)=>{const v=source.cells[address]?.v;if(v===undefined||v===null||v==='')return 0;if(typeof v!=='number'||!Number.isFinite(v))throw Error('Valeur du fichier non numérique : '+address);return v};
export const workbookSnapshotSignature=(data:Data)=>JSON.stringify([data.products,data.operations,data.orders,data.settings,data.overrides,data.actuals,data.receipts]);
export function isWorkbookSnapshot(data:Data){return !!data.workbookSnapshot&&data.workbookSnapshot.signature===workbookSnapshotSignature(data)}
export function workbookSnapshotOperationIds(data:Data){return isWorkbookSnapshot(data)?new Set(data.workbookSnapshot!.rows.map(row=>row.operation)):null}

export function importRequestedWorkbook(input:Data):Data{
 if(input.requestedWorkbookRevision===requestedWorkbookRevision)return input;
 if(!['kiko','aroma','belotti'].every(id=>input.products.some(p=>p.id===id)))return input;
 let data=structuredClone(input);
 // AROMA has two metal lines in this file. Keep them separate and leave the
 // manufacturing links unconfirmed rather than guessing the user's routing.
 const template=data.operations.find(op=>op.id==='k-meta-cover');
 if(template)for(const part of ['cover','base']){
  const id='a-file-meta-'+part;
  if(!data.operations.some(op=>op.id===id))data.operations.push({...structuredClone(template),id,product:'aroma',name:part==='cover'?'Cover métallisé':'Base métallisée',output:id,inputs:[],initial:0,operators:number('B83')});
 }
 const columns=Object.entries(source.cells).flatMap(([address,cell])=>{
  const match=/^([A-Z]+)3$/.exec(address);
  return match&&columnIndex(match[1])>=16&&typeof cell.v==='string'&&/^\d{4}-\d\d-\d\dT/.test(cell.v)?[{column:match[1],date:cell.v.slice(0,10)}]:[];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const rows:WorkbookSnapshot['rows']=mappings.filter(row=>data.operations.some(op=>op.id===row.operation)).map(row=>({operation:row.operation,initial:number('O'+row.stock),sourceRows:[row.teams,row.quantity,row.stock],days:columns.map(({column})=>[number(column+row.teams),number(column+row.teams)*number(column+row.quantity),number(column+row.stock)])}));
 const affected=new Set(['kiko','aroma','belotti',...data.products.filter(p=>p.id.startsWith('belotti-')).map(p=>p.id)]);
 const sourceIds=new Set(seed.operations.map(op=>op.id));
 data={...data,orders:[...originalWorkbookOrders(data),...data.orders.filter(o=>!affected.has(o.product))],
  operations:data.operations.map(op=>{const row=rows.find(row=>row.operation===op.id);return row?{...op,initial:row.initial}:sourceIds.has(op.id)?{...op,initial:0}:op}),
  settings:{...data.settings,start:source.from,days:columns.length,weeklyStaffing:false,workforceTarget:undefined},
  overrides:data.overrides.filter(rule=>rule.operation&&!data.operations.some(op=>op.id===rule.operation&&affected.has(op.product))),
  orderImportRevision:workbookOrderReset,workbookImportRevision:undefined,requestedWorkbookRevision};
 data=applyWorkbookReference(data);
 const workbookSnapshot:WorkbookSnapshot={revision:source.id,name:source.name,signature:'',dates:columns.map(c=>c.date),workforce:columns.map(c=>number(c.column+'116')),rows};
 data={...data,workbookSnapshot};workbookSnapshot.signature=workbookSnapshotSignature(data);
 return data;
}

// This is a source snapshot, not a finite-capacity optimisation. Cached stocks,
// half-posts and factory totals remain exactly as supplied, including shortages.
export function workbookSnapshotPlan(data:Data):Plan|null{
 if(!isWorkbookSnapshot(data))return null;
 const snapshot=data.workbookSnapshot!,result:Plan={dates:[...snapshot.dates],cells:{},workforce:{},orders:[],alerts:[],stock:{},assignments:[]};
 for(const [i,date] of snapshot.dates.entries()){
  const used=snapshot.workforce[i];result.workforce[date]={used,available:data.settings.available,unconstrained:used,open:used>0};
  for(const op of data.operations){
   const row=snapshot.rows.find(row=>row.operation===op.id),values=row?.days[i],shifts=values?.[0]||0,quantity=values?.[1]||0,stock=values?.[2]??op.initial;
   const stockStart=i?(result.cells[op.id+'|'+snapshot.dates[i-1]]?.stock??op.initial):op.initial;
   const alerts=stock<0?['Stock négatif dans le fichier source']:[];
   result.cells[op.id+'|'+date]={operation:op.id,date,planned:quantity,quantity,actual:null,stockStart,stock,consumed:stockStart+quantity-stock,shifts,operators:op.operators*shifts,machines:[],alerts};
   result.stock[op.output]=stock;
   if(alerts.length)result.alerts.push({date,operation:op.id,message:alerts[0]});
  }
 }
 // Only finished-product allocations are inferred. No upstream order links or
 // BELOTTI model classification are invented from aggregate workbook rows.
 for(const product of data.products){
  const op=data.operations.find(op=>op.output===product.finished);if(!op)continue;
  let available=op.initial;
  const orders=data.orders.filter(order=>order.product===product.id).sort((a,b)=>a.etd.localeCompare(b.etd)||a.id.localeCompare(b.id));
  const outcomes=orders.map(order=>({id:order.id,quantity:0,remaining:order.quantity-order.delivered,finish:null as string|null,late:null as number|null,marginGap:null as number|null,launch:snapshot.dates[0],feasible:false}));
  for(const date of snapshot.dates){available+=result.cells[op.id+'|'+date]?.quantity||0;
   for(const [i,outcome] of outcomes.entries()){
    const taken=Math.min(available,outcome.remaining);available-=taken;outcome.quantity+=taken;outcome.remaining-=taken;
    if(!outcome.remaining&&!outcome.finish){outcome.finish=date;outcome.late=Math.round((Date.parse(date)-Date.parse(orders[i].etd))/86400000);outcome.marginGap=outcome.late+orders[i].margin;outcome.feasible=outcome.late<=0}
   }
  }
  result.orders.push(...outcomes);
 }
 return result;
}
