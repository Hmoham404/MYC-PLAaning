import {addDays,params} from './engine';
import {isReceiptOperation} from './productionRules';
import type {Data,Override} from './model';

export type WorkDays=5|6;
export const workDayDuration=(days:WorkDays)=>days===5?'09:36':'08:00';
export function workRegimeAt(data:Data,date:string):WorkDays|null{
 let days:WorkDays|null=null;
 for(const rule of data.overrides)if(!rule.operation&&date>=rule.from&&date<=rule.to&&rule.workRegime)days=rule.workRegime.days;
 return days;
}
export function workRegimeRules(data:Data,from:string,to:string,days:WorkDays):Override[]{
 const end=addDays(data.settings.start,data.settings.days-1);
 if(days!==5&&days!==6)throw Error('Choisissez 5 ou 6 jours de travail.');
 if(!/^\d{4}-\d\d-\d\d$/.test(from)||!/^\d{4}-\d\d-\d\d$/.test(to)||from>to||from<data.settings.start||to>end)throw Error('Période hors du planning.');
 const rules:Override[]=[{from,to,workRegime:{days},workSaturday:days===6,workSunday:false}];
 // Keep the original hourly rate when a source/custom capacity is expressed
 // as a quantity per post. Store its reference duration to avoid rounding drift.
 for(const op of data.operations.filter(op=>!isReceiptOperation(op)&&data.products.some(p=>p.id===op.product&&!p.archived))){
  let previous:Override|undefined;
  for(let date=from;date<=to;date=addDays(date,1)){
   const p=params(data,op,date);if(p.quantityPerShift===undefined)continue;
   const reference=p.quantityReferenceHours??p.hours;
   if(previous&&previous.to===addDays(date,-1)&&previous.quantityPerShift===p.quantityPerShift&&previous.quantityReferenceHours===reference)previous.to=date;
   else{previous={operation:op.id,from:date,to:date,quantityPerShift:p.quantityPerShift,quantityReferenceHours:reference};rules.push(previous)}
  }
 }
 return rules;
}
