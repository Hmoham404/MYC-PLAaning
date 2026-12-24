import type {Data,Plan} from './model';
import {key} from './engine';
export function shiftProduction(data:Data,result:Plan,operation:string,date:string){
 const rows=new Map<string,{machine:string;shift:number;planned:number;actual:number|null;rejects:number}>();
 for(const detail of result.cells[key(operation,date)]?.shiftDetails||[])rows.set(detail.machine+'|'+detail.shift,{...detail,actual:null,rejects:0});
 for(const actual of data.actuals.filter(a=>a.operation===operation&&a.date===date)){const id=actual.machine+'|'+actual.shift;const row=rows.get(id)||{machine:actual.machine,shift:actual.shift,planned:0,actual:null,rejects:0};row.actual=(row.actual??0)+actual.good;row.rejects+=actual.rejects;rows.set(id,row)}
 return [...rows.values()].sort((a,b)=>a.shift-b.shift||a.machine.localeCompare(b.machine));
}
export function productionExportRows(data:Data,result:Plan){return result.dates.flatMap(date=>data.operations.flatMap(op=>shiftProduction(data,result,op.id,date).map(row=>({Date:date,Produit:data.products.find(p=>p.id===op.product)?.name||op.product,Processus:op.name,Equipe:row.shift,Ressource:row.machine,Prevu:row.planned,Realise:row.actual,Ecart:row.actual===null?null:row.actual-row.planned,Rebuts:row.actual===null?null:row.rejects}))))}
