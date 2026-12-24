import type {Data,Operation,Override} from './model';
import {isReceiptOperation} from './productionRules';
type Effective=Operation&Override;
type Group={machine:string;department:string;ops:Operation[];people:number;fixed:number|null;open:boolean[];usable:boolean[];hours:number[];weight:number};
export type StaffedDay={slots:Set<string>;requestedSlots:Set<string>;raw:number;requested:number;people:number;available:number;open:boolean;blocked:boolean};
export type StaffingWeek={days:Record<string,StaffedDay>;issues:{date:string;message:string}[]};
type Choice={raw:number[];slots:number[];skills:Record<string,number[]>;values:number[];value:number};
export type StaffingCache=Map<string,{best:Choice|undefined;bounded:boolean}>;
const count=(data:Data,raw:number,slots:number)=>!slots?0:Math.ceil(data.settings.absenceMethod==='excel'?(raw+data.settings.support)*(1+data.settings.absence):data.settings.absenceMethod==='coverage'?(raw+data.settings.support)/(1-data.settings.absence):raw+data.settings.support);
export function staffingWeek(data:Data,dates:string[],ops:Operation[],effective:(op:Operation,date:string)=>Effective,weight:Record<string,number>,cache?:StaffingCache):StaffingWeek{
 const groups:Group[]=[],issues:StaffingWeek['issues']=[];
 const working=(op:Operation,date:string)=>{const p=effective(op,date),day=new Date(date+'T12:00Z').getUTCDay();return !p.closed&&(day!==6||p.workSaturday)&&(day!==0||p.workSunday)};
 for(const op of ops)if(!isReceiptOperation(op)&&data.products.some(p=>p.id===op.product&&!p.archived))for(const machine of op.machines){
  let group=groups.find(g=>g.machine===machine);
  if(!group){group={machine,department:op.department,ops:[],people:0,fixed:null,open:dates.map(()=>false),usable:dates.map(()=>false),hours:dates.map(()=>0),weight:0};groups.push(group)}
  if(group.department!==op.department)issues.push({date:dates[0],message:machine+' : ressource partagée entre départements incompatibles.'});
  group.ops.push(op);group.weight+=(weight[op.id]||0)/op.machines.length;
  for(const [index,date] of dates.entries()){
   const p=effective(op,date);group.people=Math.max(group.people,p.operators);
   if(p.fixedShifts){if(group.fixed!==null&&group.fixed!==p.shifts)issues.push({date,message:machine+' : postes fixes contradictoires dans la semaine.'});group.fixed=p.shifts}
   if(working(op,date)){group.open[index]=true;group.hours[index]=Math.max(group.hours[index],p.hours);if(p.machineDown!==machine)group.usable[index]=true}
  }
 }
 const available=dates.map(date=>{let n=data.settings.available;for(const rule of data.overrides)if(!rule.operation&&date>=rule.from&&date<=rule.to&&rule.available!==undefined)n=rule.available;return Math.min(n,data.settings.workforceTarget?.max??n)});
 const open=dates.map((_,i)=>groups.some(g=>g.open[i]&&g.fixed!==0));
 for(const [i,date] of dates.entries())if(open[i]){
  const fixed=groups.filter(g=>g.fixed!==null&&g.open[i]),slots=fixed.reduce((n,g)=>n+g.fixed!,0),raw=fixed.reduce((n,g)=>n+g.people*g.fixed!,0),needed=count(data,raw,slots);
  if((data.settings.workforceTarget?.min||0)>available[i])issues.push({date,message:`${date} : minimum ${data.settings.workforceTarget!.min} personnes pour ${available[i]} disponibles.`});
  for(const group of fixed)if(group.fixed!*group.hours[i]>24+1e-8)issues.push({date,message:`${date} : ${group.machine}, ${group.fixed} postes de ${group.hours[i].toLocaleString('fr-FR')} h dépassent les 24 h disponibles par jour.`});
  if(needed>available[i])issues.push({date,message:`${date} : les postes fixes demandent ${needed} personnes pour ${available[i]} disponibles.`});
 }
 const skillNames=Object.keys(data.settings.skillCapacity).sort();
 // Repeated weeks with the same constraints and remaining demand have the same
 // solution. The cache belongs to a single plan; dates and diagnostics stay local.
 const cacheKey=JSON.stringify([groups.map(g=>[g.machine,g.department,g.people,g.fixed,g.open,g.usable,g.hours,g.weight]),available,data.settings.workforceTarget,data.settings.support,data.settings.absence,data.settings.absenceMethod,data.settings.skillCapacity]);
 const cached=cache?.get(cacheKey);
 let states:Choice[]=[{raw:dates.map(()=>0),slots:dates.map(()=>0),skills:Object.fromEntries(skillNames.map(name=>[name,dates.map(()=>0)])),values:[],value:0}];
 let bounded=false;
 // A vector per day preserves holidays and daily RH limits. Identical vectors
 // are merged, so an ordinary week is a small integer staffing DP, not 4^N.
 for(const group of cached?[]:groups){
  const next=new Map<string,Choice>();
  for(const state of states)for(const shifts of group.fixed===null?[0,1,2,3]:[group.fixed]){
   if(shifts>0&&group.open.some((day,i)=>day&&(!group.usable[i]||shifts*group.hours[i]>24+1e-8)))continue;
   const raw=state.raw.map((n,i)=>n+(group.open[i]?group.people*shifts:0)),slots=state.slots.map((n,i)=>n+(group.open[i]?shifts:0));
   const skills=Object.fromEntries(skillNames.map(name=>[name,state.skills[name].map((n,i)=>n+(name===group.department&&group.open[i]?group.people*shifts:0))]));
   if(raw.some((n,i)=>count(data,n,slots[i])>available[i])||skillNames.some(name=>skills[name].some(n=>n>data.settings.skillCapacity[name])))continue;
   const value=state.value+Math.min(shifts,group.weight)*100-shifts*.001;
   const candidate={raw,slots,skills,values:[...state.values,shifts],value},signature=raw.join(',')+'|'+slots.map(n=>Number(n>0)).join(',')+'|'+skillNames.map(name=>skills[name].join(',')).join('|');
   if(!next.has(signature)||next.get(signature)!.value<value)next.set(signature,candidate);
  }
  states=[...next.values()];
  if(states.length>20000){bounded=true;states.sort((a,b)=>penalty(a)-penalty(b)||b.value-a.value);states=states.slice(0,20000)}
  if(!states.length)break;
 }
 function penalty(state:Choice){return state.raw.reduce((sum,n,i)=>sum+(open[i]?Math.max(0,(data.settings.workforceTarget?.min||0)-count(data,n,state.slots[i])):0),0)}
 states.sort((a,b)=>penalty(a)-penalty(b)||b.value-a.value||a.raw.reduce((n,v)=>n+v,0)-b.raw.reduce((n,v)=>n+v,0));
 const best=cached?cached.best:states[0];
 if(cached)bounded=cached.bounded;else cache?.set(cacheKey,{best,bounded});
 const values=best?.values||groups.map(g=>g.fixed??0);
 const feasible=!!best&&penalty(best)===0&&!issues.length;
 if(!feasible&&!issues.length)issues.push({date:dates[0],message:!best?'Postes fixes incompatibles avec les effectifs disponibles ou les compétences.':`${bounded?'Recherche limitée : aucune':'Aucune'} répartition hebdomadaire trouvée dans la cible ${data.settings.workforceTarget?.min}–${data.settings.workforceTarget?.max}.`});
 const days:StaffingWeek['days']={};
 for(const [i,date] of dates.entries()){
  const requestedSlots=new Set<string>();let raw=0;
  groups.forEach((g,j)=>{if(g.open[i]){raw+=g.people*values[j];for(let shift=1;shift<=values[j];shift++)requestedSlots.add(g.machine+'|'+shift)}});
  const requested=count(data,raw,requestedSlots.size),blocked=!feasible&&open[i];
  days[date]={slots:blocked?new Set():requestedSlots,requestedSlots,raw:blocked?0:raw,requested,people:blocked?0:requested,available:available[i],open:open[i],blocked};
 }
 return {days,issues};
}
