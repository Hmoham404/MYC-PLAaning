import {type WorkbookSource,type SheetOverrides,type SheetResult} from './workbookEngine';
import {weeklyProcesses,processDay,sheetAddress} from './weeklyPlanning';
export type QosArticle={id:string;code:string;name:string;department:string};
export type QosRecord={id:string;date:string;department:string;article_id:string;press_id:string;shift:string;good_qty:number;startup_rejects:number;production_rejects:number;blocked_qty:number;updated_at:string};
export type QosSnapshot={articles:QosArticle[];records:QosRecord[];at:string};
export type QosMapping=Record<string,string>;
export const qosDepartments:Record<string,string>={injection:'Injection',welding:'Soudure','screen-printing':'Sérigraphie',metallization:'Métallisation',assembly:'Assemblage'};
// Only these six exact department + article references have a verified counterpart.
const references:Record<string,string>={'injection:2.1.30171':'ki','welding:2.4.30049':'kw','screen-printing:2.4.30051':'ks','metallization:2.3.30156':'kmc','metallization:2.4.30050':'kmb','assembly:3.3.30273':'ka'};
export function defaultQosMapping(articles:QosArticle[]):QosMapping{return Object.fromEntries(articles.map(a=>[a.id,references[a.department+':'+a.code]||'']))}
export type ActualDay={process:string;date:string;good:number;rejects:number;blocked:number;count:number};
export function aggregateActuals(records:QosRecord[],mapping:QosMapping){
 const days=new Map<string,ActualDay>();const unique=new Map<string,QosRecord>();
 for(const row of records){const prior=unique.get(row.id);if(!prior||row.updated_at>=prior.updated_at)unique.set(row.id,row)}
 for(const row of unique.values()){
  const process=mapping[row.article_id];if(!process||!weeklyProcesses.some(p=>p.id===process))continue;
  if(!/^\d{4}-\d\d-\d\d$/.test(row.date)||![row.good_qty,row.startup_rejects,row.production_rejects,row.blocked_qty].every(n=>Number.isInteger(n)&&n>=0))throw Error('Relevé QOS invalide : '+row.id);
  const key=process+':'+row.date;const day=days.get(key)||{process,date:row.date,good:0,rejects:0,blocked:0,count:0};
  day.good+=row.good_qty;day.rejects+=row.startup_rejects+row.production_rejects;day.blocked+=row.blocked_qty;day.count++;days.set(key,day);
 }return days;
}
export function actualStatus(goal:number,actual:ActualDay|undefined,closed:boolean){if(!actual)return 'Non renseigné';if(goal<=0)return actual.good>0?'Hors objectif':'Sans objectif';if(actual.good>=goal)return 'Atteint';return closed?'Sous objectif':'En cours'}
// Replaces a process quantity wherever it enters/leaves a stock, preserving targets,
// staffing and all other source formulas. Injection and welding are kept separate.
export function actualForecast(source:WorkbookSource,plan:SheetOverrides,days:Map<string,ActualDay>,closedThrough:string):SheetOverrides{
 const next={...plan};
 const stockRows=[...new Set(weeklyProcesses.flatMap(p=>p.stockRows))];
 for(const day of days.values()){
  if(day.date<source.from||day.date>source.to||day.date>closedThrough)continue;
  const process=weeklyProcesses.find(p=>p.id===day.process)!;
  // AROMA's source production feeds two components; a single article cannot safely replace both.
  if(process.id==='ai'||process.id==='bm')continue;
  const cap=sheetAddress(source,day.date,process.capacityRow),teams=sheetAddress(source,day.date,process.teamsRow);
  for(const row of stockRows){const address=sheetAddress(source,day.date,row);const override=next[address];let formula=typeof override==='object'?override.formula:source.cells[address]?.f;if(!formula||typeof override==='number')continue;
   if(process.id==='ki'||process.id==='kw'){
    if(row!==(process.id==='ki'?12:13))continue;
    formula=formula.replaceAll('[.'+sheetAddress(source,day.date,9)+']',String(day.good));
   }else{
    formula=formula.replaceAll(`[.${cap}]*[.${teams}]`,String(day.good)).replaceAll(`[.${teams}]*[.${cap}]`,String(day.good));
   }
   const original=typeof override==='object'?override.formula:source.cells[address]?.f;
   if(formula!==original)next[address]={formula};
  }
 }return next;
}
export const qosConfigured=Boolean(import.meta.env.VITE_QOS_URL&&import.meta.env.VITE_QOS_PUBLIC_KEY);
export async function fetchQosSnapshot(signal?:AbortSignal):Promise<QosSnapshot>{
 const url=import.meta.env.VITE_QOS_URL?.replace(/\/$/,'');const key=import.meta.env.VITE_QOS_PUBLIC_KEY;
 if(!url||!key)throw Error('Connexion QOS non configurée.');
 if(!/^https:\/\/[^/]+$/.test(url))throw Error('Adresse QOS invalide.');
 const headers={apikey:key,Authorization:'Bearer '+key};
 async function read(table:string,select:string){const all:unknown[]=[];let cursor='';for(;;){const query=new URLSearchParams({select,order:'id.asc',limit:'1000'});if(cursor)query.set('id','gt.'+cursor);const response=await fetch(`${url}/rest/v1/${table}?${query}`,{headers,signal,redirect:'error'});if(!response.ok)throw Error(`Lecture QOS impossible (HTTP ${response.status}).`);const rows=await response.json();if(!Array.isArray(rows))throw Error('Réponse QOS invalide.');all.push(...rows);if(rows.length<1000)return all;cursor=rows.at(-1).id}}
 const [articles,raw]=await Promise.all([read('articles','id,code,name,department'),read('production_records','id,date,department,article_id,press_id,shift,good_qty,startup_rejects,production_rejects,blocked_qty,updated_at')]);
 const records=(raw as QosRecord[]).map(r=>({...r,blocked_qty:r.blocked_qty??0}));
 if(records.some(r=>!r.id||!r.article_id||!/^\d{4}-\d\d-\d\d$/.test(r.date)||![r.good_qty,r.startup_rejects,r.production_rejects,r.blocked_qty].every(n=>Number.isInteger(n)&&n>=0)))throw Error('Quantités ou dates invalides dans QOS. La dernière lecture est conservée.');
 return {articles:articles as QosArticle[],records,at:new Date().toISOString()};
}
export function comparisonGoal(source:WorkbookSource,result:SheetResult,process:string,date:string){const p=weeklyProcesses.find(p=>p.id===process);return p&&date>=source.from&&date<=source.to?processDay(source,result,date,p).quantity:null}
