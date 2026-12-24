import type {Data,Override} from './model';
import {addDays} from './engine';
import {isoDate} from './autoPlanning';
export const closureKey=(rule:Override)=>rule.calendarId||JSON.stringify([rule.operation||'',rule.from,rule.to,rule.calendarLabel||'Fermeture']);
export function closureRules(data:Data,from:string,to:string,label:string,scope:string,id:string):Override[]{
 if(!isoDate(from)||!isoDate(to)||from>to||from<data.settings.start||to>addDays(data.settings.start,data.settings.days-1))throw Error('Choisissez des dates comprises dans l’horizon du planning.');
 if(scope!=='factory'&&!data.operations.some(o=>o.id===scope))throw Error('Choisissez un atelier valide.');
 return [{from,to,closed:true,calendarLabel:label,calendarId:id,...(scope==='factory'?{}:{operation:scope})}];
}
