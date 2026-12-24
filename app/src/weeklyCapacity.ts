import {getISOWeek,getISOWeekYear} from 'date-fns';
import {addDays,params} from './engine';
import type {Data,Operation,Override} from './model';
export function capacityWeek(anchor:string,start:string,end:string){
 const day=new Date(anchor+'T12:00Z').getUTCDay();
 const monday=addDays(anchor,-((day+6)%7)),sunday=addDays(monday,6);
 const dates:string[]=[];for(let d=monday;d<=sunday;d=addDays(d,1))if(d>=start&&d<=end)dates.push(d);
 return {id:monday,week:getISOWeek(new Date(anchor+'T12:00Z')),year:getISOWeekYear(new Date(anchor+'T12:00Z')),from:dates[0],to:dates.at(-1),dates};
}
export function capacityWeeks(start:string,end:string){
 const weeks:ReturnType<typeof capacityWeek>[]=[];
 for(let d=start;d<=end;){const week=capacityWeek(d,start,end);weeks.push(week);d=addDays(week.to!,1)}return weeks;
}
export function commonWeeklyParameter(data:Data,operations:Operation[],dates:string[],field:'shifts'|'operators'){
 const values=new Set(operations.flatMap(op=>dates.map(date=>params(data,op,date)[field])));
 return values.size===1?[...values][0]:null;
}
export function weeklyCapacityRules(operations:Operation[],week:ReturnType<typeof capacityWeek>,value:{shifts:number}|{operators:number}|{workSaturday:boolean}):Override[]{
 if(!week.from||!week.to)throw Error('Semaine hors horizon.');
 if('shifts' in value&&(!Number.isInteger(value.shifts)||value.shifts<0||value.shifts>3))throw Error('Équipes : de 0 à 3.');
 if('operators' in value&&(!Number.isInteger(value.operators)||value.operators<0))throw Error('MOD : entier positif ou nul.');
 return operations.map(op=>({operation:op.id,from:week.from!,to:week.to!,...value}));
}
