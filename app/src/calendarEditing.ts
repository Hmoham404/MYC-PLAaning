import {addDays,params} from './engine';
import {isoDate} from './autoPlanning';
import {isReceiptOperation} from './productionRules';
import type {Data,Operation,Override} from './model';

export type DayStatus='work'|'leave'|'rest';
export const calendarWorking=(data:Data,op:Operation,date:string)=>{const p=params(data,op,date),day=new Date(date+'T12:00Z').getUTCDay();return !p.closed&&(day!==6||p.workSaturday)&&(day!==0||p.workSunday)};
const weekDates=(date:string)=>{const day=new Date(date+'T12:00Z').getUTCDay(),monday=addDays(date,-((day+6)%7));return Array.from({length:7},(_,i)=>addDays(monday,i))};
function checkRange(data:Data,from:string,to:string){if(!isoDate(from)||!isoDate(to)||from>to||from<data.settings.start||to>addDays(data.settings.start,data.settings.days-1))throw Error('Choisissez une date dans le planning.')}
export function calendarDayStatus(data:Data,date:string):DayStatus{
 const ops=data.operations.filter(op=>!isReceiptOperation(op)&&data.products.some(p=>p.id===op.product&&!p.archived));
 if(ops.some(op=>calendarWorking(data,op,date)))return 'work';
 const p=ops[0]&&params(data,ops[0],date);
 return p?.dayStatus==='rest'?'rest':p?.closed?'leave':'rest';
}
export function dayStatusRules(data:Data,date:string,status:DayStatus):Override[]{
 checkRange(data,date,date);if(!['work','leave','rest'].includes(status))throw Error('Choisissez le statut du jour.');
 const rules:Override[]=[{from:date,to:date,dayStatus:status,closed:status!=='work',workSaturday:status==='work',workSunday:status==='work',calendarLabel:status==='leave'?'Congé':status==='rest'?'Repos':'Jour travaillé',calendarId:'day-'+date+'-'+crypto.randomUUID()}];
 if(status!=='work')return rules;
 const ops=data.operations.filter(op=>!isReceiptOperation(op)&&data.products.some(p=>p.id===op.product&&!p.archived));
 for(const op of ops){const p=params(data,op,date);if(!p.shifts&&!p.fixedShifts&&op.shifts>0)rules.push({operation:op.id,from:date,to:date,shifts:op.shifts})}
 const proposed={...data,overrides:[...data.overrides,...rules]};
 // Opening an extra day must not add overtime. Rebalance the week's durations
 // within 48 h, preserving closures and using whole minutes.
 for(const op of ops){
  const dates=weekDates(date).filter(day=>calendarWorking(proposed,op,day));
  const minutes=dates.map(day=>Math.round(params(proposed,op,day).hours*60)),total=minutes.reduce((a,b)=>a+b,0);if(total<=2880)continue;
  const editable=dates.map((day,i)=>({day,minutes:minutes[i]})).filter(item=>item.day>=data.settings.start&&item.day<=addDays(data.settings.start,data.settings.days-1));
  const fixed=dates.reduce((n,day,i)=>n+(editable.some(item=>item.day===day)?0:minutes[i]),0),budget=2880-fixed,editableTotal=editable.reduce((n,item)=>n+item.minutes,0);
  if(budget<=0||!editableTotal)throw Error('Les 48 h de cette semaine sont déjà utilisées.');
  const allocation=editable.map(item=>Math.floor(item.minutes*budget/editableTotal));let remaining=budget-allocation.reduce((a,b)=>a+b,0);
  for(let i=0;remaining>0;i++,remaining--)allocation[i%allocation.length]++;
  editable.forEach(({day},i)=>{checkRange(data,day,day);const p=params(proposed,op,day);rules.push({operation:op.id,from:day,to:day,dailyHours:allocation[i]/60,...(p.quantityPerShift!==undefined?{quantityPerShift:p.quantityPerShift,quantityReferenceHours:p.quantityReferenceHours??p.hours}:{})})});
 }
 return rules;
}
export function cellEditRules(data:Data,operation:string,from:string,to:string,quantity:number,hours:number,shifts?:number):Override[]{
 if(shifts!==undefined&&(!Number.isInteger(shifts)||shifts<0||shifts>3))throw Error('Choisissez 0, 1, 2 ou 3 postes.');
 checkRange(data,from,to);const op=data.operations.find(op=>op.id===operation);if(!op||isReceiptOperation(op))throw Error('Choisissez un processus de fabrication.');
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('La quantité par poste doit être un entier positif.');
 if(!Number.isFinite(hours)||hours<=0||hours>12)throw Error('La durée par poste doit être comprise entre 0 et 12 h.');
 const rules:Override[]=[];
 for(let date=from;date<=to;date=addDays(date,1))if(calendarWorking(data,op,date))rules.push({operation,from:date,to:date,quantityPerShift:quantity,quantityReferenceHours:hours,dailyHours:hours,...(shifts!==undefined?{shifts}:{})});
 if(!rules.length)throw Error('Ce jour est fermé. Choisissez « Travaillé » dans le calendrier.');
 const proposed={...data,overrides:[...data.overrides,...rules]},weeks=new Set<string>();
 for(let date=from;date<=to;date=addDays(date,1)){
  if(!calendarWorking(proposed,op,date))continue;
  const p=params(proposed,op,date);if((p.fixedShifts||!data.settings.weeklyStaffing)&&p.shifts*hours>24+1e-8)throw Error('Ces postes dépassent les 24 h disponibles par machine et par jour.');
  const dates=weekDates(date),week=dates[0];if(weeks.has(week))continue;weeks.add(week);
  const total=dates.reduce((n,day)=>n+(calendarWorking(proposed,op,day)?params(proposed,op,day).hours:0),0);
  if(total>48+1e-8)throw Error(`Cette modification porte la semaine à ${total.toLocaleString('fr-FR')} h par équipe. Maximum : 48 h.`);
 }
 return rules;
}

// Per-workshop day control: stop (or resume) every production process of a workshop on one date.
export type DepartmentDay={department:string;operations:Operation[];working:boolean};
const productionOperations=(data:Data)=>data.operations.filter(op=>!isReceiptOperation(op)&&data.products.some(p=>p.id===op.product&&!p.archived));
export function departmentDays(data:Data,date:string):DepartmentDay[]{
 const groups=new Map<string,Operation[]>();
 for(const op of productionOperations(data))groups.set(op.department,[...(groups.get(op.department)||[]),op]);
 return [...groups].map(([department,operations])=>({department,operations,working:operations.some(op=>calendarWorking(data,op,date))}));
}
export function departmentDayRules(data:Data,date:string,wanted:Record<string,boolean>):Override[]{
 checkRange(data,date,date);
 const rules:Override[]=[];
 for(const group of departmentDays(data,date)){
  const target=wanted[group.department];if(target===undefined||target===group.working)continue;
  for(const op of group.operations){
   if(!target&&calendarWorking(data,op,date))rules.push({operation:op.id,from:date,to:date,closed:true,calendarLabel:'Arrêt '+group.department,calendarId:'dept-'+date+'-'+op.id+'-'+crypto.randomUUID()});
   if(target&&!calendarWorking(data,op,date)){const p=params(data,op,date);rules.push({operation:op.id,from:date,to:date,closed:false,workSaturday:true,workSunday:true,...(!p.shifts&&!p.fixedShifts&&op.shifts>0?{shifts:op.shifts}:{})})}
  }
 }
 // Resuming work must not push a machine team past 48 h in the week.
 const proposed={...data,overrides:[...data.overrides,...rules]};
 for(const rule of rules.filter(r=>r.closed===false)){
  const op=data.operations.find(o=>o.id===rule.operation)!,dates=weekDates(date);
  const total=dates.reduce((n,day)=>n+(calendarWorking(proposed,op,day)?params(proposed,op,day).hours:0),0);
  if(total>48+1e-8)throw Error(`Reprendre ${op.department} porte la semaine à ${total.toLocaleString('fr-FR')} h par équipe. Maximum : 48 h.`);
 }
 return rules;
}
