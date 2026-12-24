import {addDays,daysBetween} from './engine';
import {columnName,calculateWorkbook,type SheetOverrides,type WorkbookSource,type SheetResult} from './workbookEngine';
export type WeeklyProcess={id:string;product:string;name:string;capacityRow:number;teamsRow:number;productionRow?:number;coefficient:string;staffRows:number[];stockRows:number[];linked?:string};
// Explicit adapter to the supplied workbook, not generic industrial constants.
export const weeklyProcesses:WeeklyProcess[]=[
 {id:'ki',product:'KIKO',name:'Injection',capacityRow:11,teamsRow:10,productionRow:9,coefficient:'B57',staffRows:[63],stockRows:[12],linked:'Équipes et capacité partagées avec la soudure'},
 {id:'kw',product:'KIKO',name:'Soudure',capacityRow:11,teamsRow:10,productionRow:9,coefficient:'B61',staffRows:[65],stockRows:[13],linked:'Équipes et capacité partagées avec l’injection'},
 {id:'ks',product:'KIKO',name:'Sérigraphie',capacityRow:15,teamsRow:16,coefficient:'B71',staffRows:[75],stockRows:[17]},
 {id:'kmc',product:'KIKO',name:'Métallisation Cover',capacityRow:19,teamsRow:20,coefficient:'B82',staffRows:[87],stockRows:[23],linked:'MOD par équipe commune aux deux branches de métallisation KIKO'},
 {id:'kmb',product:'KIKO',name:'Métallisation Base',capacityRow:21,teamsRow:22,coefficient:'B82',staffRows:[87],stockRows:[24],linked:'MOD par équipe commune aux deux branches de métallisation KIKO'},
 {id:'ka',product:'KIKO',name:'Assemblage',capacityRow:5,teamsRow:6,coefficient:'B96',staffRows:[101],stockRows:[7]},
 {id:'ai',product:'AROMA',name:'Injection',capacityRow:34,teamsRow:33,productionRow:32,coefficient:'B58',staffRows:[63],stockRows:[35,36]},
 {id:'as',product:'AROMA',name:'Sérigraphie',capacityRow:38,teamsRow:39,coefficient:'B72',staffRows:[75],stockRows:[40]},
 {id:'amc',product:'AROMA',name:'Métallisation Cover',capacityRow:42,teamsRow:43,coefficient:'B83',staffRows:[88],stockRows:[46]},
 {id:'amb',product:'AROMA',name:'Métallisation Base',capacityRow:44,teamsRow:45,coefficient:'B83',staffRows:[88],stockRows:[47]},
 {id:'aa',product:'AROMA',name:'Assemblage',capacityRow:28,teamsRow:29,coefficient:'B97',staffRows:[102],stockRows:[30]},
 {id:'bm',product:'BELOTTI',name:'Métallisation',capacityRow:51,teamsRow:52,coefficient:'B84',staffRows:[89],stockRows:[53]},
];
export const sheetAddress=(source:WorkbookSource,date:string,row:number)=>columnName(16+daysBetween(source.from,date))+row;
export function weekDates(source:WorkbookSource,date:string){const weekday=new Date(date+'T12:00Z').getUTCDay();const monday=addDays(date,-((weekday+6)%7));return Array.from({length:7},(_,i)=>addDays(monday,i)).filter(d=>d>=source.from&&d<=source.to)}
export function numeric(result:SheetResult,address:string){const value=result.values[address];return typeof value==='number'?value:0}
export const coefficientAddress=(source:WorkbookSource,date:string,p:WeeklyProcess)=>sheetAddress(source,date,200+Number(p.coefficient.slice(1)));
export function processDay(source:WorkbookSource,result:SheetResult,date:string,p:WeeklyProcess){const teams=numeric(result,sheetAddress(source,date,p.teamsRow)),capacity=numeric(result,sheetAddress(source,date,p.capacityRow));const variable=result.values[coefficientAddress(source,date,p)];const people=typeof variable==='number'?variable:numeric(result,p.coefficient);return {teams,capacity,people,quantity:p.productionRow?numeric(result,sheetAddress(source,date,p.productionRow)):capacity*teams,staff:people*teams,stock:Math.min(...p.stockRows.map(r=>numeric(result,sheetAddress(source,date,r))))}}
export function setWeeklyProcess(source:WorkbookSource,overrides:SheetOverrides,p:WeeklyProcess,dates:string[],patch:{teams?:number;capacity?:number;people?:number}):SheetOverrides{
 if(patch.teams!==undefined&&(!Number.isFinite(patch.teams)||patch.teams<0||patch.teams>3))throw Error('Le nombre d’équipes doit être compris entre 0 et 3.');
 if(patch.capacity!==undefined&&(!Number.isFinite(patch.capacity)||patch.capacity<0))throw Error('L’objectif par équipe doit être positif ou nul.');
 if(patch.people!==undefined&&(!Number.isInteger(patch.people)||patch.people<0))throw Error('La MOD doit être un nombre entier positif ou nul.');
 const next={...overrides};
 for(const date of dates){
  if(patch.teams!==undefined)next[sheetAddress(source,date,p.teamsRow)]=patch.teams;
  if(patch.capacity!==undefined)next[sheetAddress(source,date,p.capacityRow)]=patch.capacity;
  if(p.productionRow&&(patch.teams!==undefined||patch.capacity!==undefined))next[sheetAddress(source,date,p.productionRow)]={formula:'of:=[.'+sheetAddress(source,date,p.teamsRow)+']*[.'+sheetAddress(source,date,p.capacityRow)+']'};
  if(patch.people!==undefined){
   const local=coefficientAddress(source,date,p);next[local]=patch.people;
   for(const row of p.staffRows){const address=sheetAddress(source,date,row),previous=next[address];const formula=typeof previous==='object'?previous.formula:source.cells[address]?.f;if(!formula)throw Error('Formule MOD manquante : '+address);
    const relative='[.$'+p.coefficient+']';const normal='[.'+p.coefficient+']';next[address]={formula:formula.replaceAll(relative,'[.'+local+']').replaceAll(normal,'[.'+local+']')};
   }
  }
 }
 return next;
}
export function distributeWeeklyGoal(source:WorkbookSource,overrides:SheetOverrides,p:WeeklyProcess,dates:string[],target:number){
 if(!dates.length||!Number.isFinite(target)||target<0)throw Error('Choisissez des jours travaillés et un objectif positif ou nul.');
 const result=calculateWorkbook(source,overrides);let remaining=target;let next={...overrides};
 for(const date of [...dates].sort()){const capacity=processDay(source,result,date,p).capacity;const teams=capacity>0?Math.min(3,Math.ceil(Math.max(0,remaining)/capacity)):0;next=setWeeklyProcess(source,next,p,[date],{teams});remaining-=teams*capacity}
 return {overrides:next,uncovered:Math.max(0,remaining),surplus:Math.max(0,-remaining)};
}
