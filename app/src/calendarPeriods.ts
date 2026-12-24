import {getISOWeek} from 'date-fns';
import {addDays,key} from './engine';
import type {Plan} from './model';
export type CalendarView='month'|'quarter'|'year';
export function calendarPeriod(anchor:string,view:CalendarView){
 const year=+anchor.slice(0,4),month=+anchor.slice(5,7)-1;
 const startMonth=view==='year'?0:view==='quarter'?Math.floor(month/3)*3:month;
 const start=new Date(Date.UTC(year,startMonth,1)).toISOString().slice(0,10);
 const end=new Date(Date.UTC(year,startMonth+(view==='year'?12:view==='quarter'?3:1),0)).toISOString().slice(0,10);
 const dates:string[]=[];for(let d=start;d<=end;d=addDays(d,1))dates.push(d);
 const label=view==='year'?String(year):view==='quarter'?`T${Math.floor(month/3)+1} · ${year}`:new Date(start+'T12:00Z').toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
 return {start,end,dates,label};
}
export function calendarColumns(dates:string[],view:CalendarView){
 const columns:{id:string;label:string;dates:string[]}[]=[];
 for(const d of dates){
  const week=getISOWeek(new Date(d+'T12:00Z'));
  const id=view==='month'?d:view==='year'?d.slice(0,7):String(week);
  const previous=columns.at(-1);
  if(previous?.id===id)previous.dates.push(d);
  else columns.push({id,label:view==='month'?String(+d.slice(8)):view==='quarter'?`S${String(week).padStart(2,'0')}`:new Date(d+'T12:00Z').toLocaleDateString('fr-FR',{month:'short'}),dates:[d]});
 }
 return columns;
}
export function aggregateCalendarCell(result:Plan,operation:string,dates:string[]){
 const cells=dates.flatMap(d=>result.cells[key(operation,d)]?[result.cells[key(operation,d)]]:[]);
 return {covered:cells.length,shifts:Math.max(0,...cells.map(c=>c.assignedShifts??c.shifts)),planned:cells.reduce((n,c)=>n+c.planned,0),stock:cells.at(-1)?.stock,partial:cells.length>0&&cells.length<dates.length};
}
