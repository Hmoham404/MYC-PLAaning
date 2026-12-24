import {addDays,capacityPerShift,params} from './engine';
import type {Data,Override} from './model';
import {isReceiptOperation} from './productionRules';
export type DepartmentChange={shifts?:number;operators?:number;quantityPerShift?:number};
export function departmentOperations(data:Data,department:string){return data.operations.filter(op=>op.department===department&&!isReceiptOperation(op)&&data.products.some(p=>p.id===op.product&&!p.archived))}
export function departmentRules(data:Data,department:string,from:string,to:string,change:DepartmentChange):Override[]{
 const end=addDays(data.settings.start,data.settings.days-1);
 if(!/^\d{4}-\d\d-\d\d$/.test(from)||!/^\d{4}-\d\d-\d\d$/.test(to)||from>to||from<data.settings.start||to>end)throw Error('Période hors du planning.');
 if(change.shifts!==undefined&&(!Number.isInteger(change.shifts)||change.shifts<0||change.shifts>3))throw Error('Postes : de 0 à 3.');
 if(change.operators!==undefined&&(!Number.isSafeInteger(change.operators)||change.operators<0))throw Error('Effectif : entier positif ou nul.');
 if(change.quantityPerShift!==undefined&&(!Number.isSafeInteger(change.quantityPerShift)||change.quantityPerShift<=0))throw Error('Quantité par poste : entier strictement positif.');
 if(!Object.keys(change).length)throw Error('Aucun paramètre à appliquer.');
 const operations=departmentOperations(data,department);if(!operations.length)throw Error('Aucun processus de production dans ce département.');
 return operations.map(op=>({operation:op.id,from,to,...change}));
}
export function commonDepartmentParameter(data:Data,department:string,from:string,to:string,field:keyof DepartmentChange):number|null{
 let value:number|undefined;
 for(const op of departmentOperations(data,department))for(let date=from;date<=to;date=addDays(date,1)){
  const effective=params(data,op,date),next=field==='quantityPerShift'?capacityPerShift(effective,op.hours):effective[field];
  if(value!==undefined&&value!==next)return null;value=next;
 }
 return value??null;
}
