import {plan,validate,addDays,key} from './engine';
import type {Data,Order,Plan} from './model';
export type AutoOptions={maxShifts:number;allowSaturday:boolean};
export type AutoCandidate={id:string;label:string;data:Data;plan:Plan;covered:number;uncovered:number;late:number;effort:number;score:number[]};
export function appendClientOrder(data:Data,order:Order):Data{
 const next={...order,id:order.id.trim()};
 if(!next.id||data.orders.some(o=>o.id===next.id))throw Error('Saisissez une référence de commande unique.');
 if(!data.products.some(p=>p.id===next.product)||!Number.isSafeInteger(next.quantity)||next.quantity<=0||!isoDate(next.etd)||next.etd<data.settings.start||!Number.isInteger(next.priority)||next.priority<1||next.priority>5||!Number.isInteger(next.margin)||next.margin<0||next.margin>365||next.delivered!==0)throw Error('Vérifiez le produit, la quantité entière et la date ETD de la nouvelle commande.');
 if(next.customer!==undefined){next.customer=next.customer.trim();if(!next.customer||next.customer.length>120)throw Error('Le nom du client doit contenir 1 à 120 caractères.');next.customer=knownClients(data).find(c=>c.toLocaleLowerCase()===next.customer!.toLocaleLowerCase())||next.customer;}
 const updated=next.customer?registerClient(data,next.customer):data;
 return {...updated,orders:[...data.orders,next]};
}
export function knownClients(data:Data){const clients=new Map<string,string>();for(const name of [...(data.clients||[]),...data.products.map(p=>p.customer),...data.orders.map(o=>o.customer||'')]){const value=name.trim();if(value&&!clients.has(value.toLocaleLowerCase()))clients.set(value.toLocaleLowerCase(),value)}return [...clients.values()].sort((a,b)=>a.localeCompare(b,'fr'))}
export function registerClient(data:Data,name:string){const client=name.trim();if(!client||client.length>120)throw Error('Saisissez un nom de client de 1 à 120 caractères.');const existing=knownClients(data).find(c=>c.toLocaleLowerCase()===client.toLocaleLowerCase());return {...data,clients:[...new Set([...(data.clients||[]),existing||client])]}}
export function initialFinishedReservations(data:Data){
 const stock=Object.fromEntries(data.products.map(p=>[p.id,data.operations.find(op=>op.output===p.finished)?.initial||0]));
 const reserved:Record<string,number>={};
 for(const order of [...data.orders].sort((a,b)=>b.priority-a.priority||a.etd.localeCompare(b.etd)||a.id.localeCompare(b.id))){const quantity=Math.min(Math.max(0,order.quantity-order.delivered),stock[order.product]||0);reserved[order.id]=quantity;stock[order.product]-=quantity}
 return reserved;
}
export function isoDate(s:string){return /^\d{4}-\d\d-\d\d$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00Z'))&&new Date(s+'T12:00Z').toISOString().slice(0,10)===s}
export function validateAutoInput(data:Data,options:AutoOptions){
 if(!data.orders.length)throw Error('Ajoutez au moins une commande client.');
 if(!isoDate(data.settings.start))throw Error('Date de départ invalide.');
 if(!Number.isInteger(options.maxShifts)||options.maxShifts<1||options.maxShifts>3)throw Error('Choisissez entre 1 et 3 équipes maximum.');
 for(const o of data.orders){if(!o.id.trim()||!isoDate(o.etd)||o.etd<data.settings.start||!Number.isSafeInteger(o.quantity)||o.quantity<=0||!Number.isInteger(o.delivered)||o.delivered<0||o.delivered>o.quantity||!Number.isInteger(o.priority)||o.priority<1||o.priority>5||!Number.isInteger(o.margin)||o.margin<0||o.margin>365)throw Error('Vérifiez la référence, la quantité, la priorité et les dates de la commande '+o.id+'.')}
 for(const o of data.operations){if(![o.capacity,o.operators,o.shifts,o.yield,o.scrap,o.transfer,o.setupHours,o.hours,o.safety,o.initial].every(Number.isFinite)||!Number.isInteger(o.shifts)||!Number.isInteger(o.operators)||o.machines.length===0||o.machines.some(m=>!m.trim())||new Set(o.machines).size!==o.machines.length)throw Error('Règle ou ressource invalide : '+o.name)}
 if(![data.settings.available,data.settings.absence,data.settings.support].every(Number.isFinite)||data.settings.support<0||!Number.isInteger(data.settings.available)||data.settings.available<0)throw Error('Effectif disponible ou support invalide.');
 validate(data);
}
const compare=(a:AutoCandidate,b:AutoCandidate)=>{for(let i=0;i<a.score.length;i++){if(a.score[i]!==b.score[i])return a.score[i]-b.score[i]}return a.id.localeCompare(b.id)};
// Bounded, deterministic search. Never invents capacity, stock or additional people.
// The chosen dispatch strategy is persisted so adoption reproduces the same plan.
export function generateAutoPlan(input:Data,options:AutoOptions):AutoCandidate[]{
 validateAutoInput(input,options);const candidates:AutoCandidate[]=[];const end=addDays(input.settings.start,input.settings.days-1);
 const shiftChoices=[0,...Array.from({length:options.maxShifts},(_,i)=>i+1)];
 for(const saturday of options.allowSaturday&&!input.settings.saturday?[false,true]:[input.settings.saturday])for(const shifts of shiftChoices)for(const dispatch of ['backward','earliest'] as const){
  const data=structuredClone(input);data.settings={...data.settings,saturday,dispatch};
  const defaults=data.operations.filter(op=>op.shifts>0).map(op=>({operation:op.id,from:data.settings.start,to:end,shifts:shifts||Math.min(op.shifts,options.maxShifts)}));
  data.overrides=[...defaults,...data.overrides];
  const computed=plan(data);let weightedMissing=0,weightedLate=0;
  for(const outcome of computed.orders){const order=data.orders.find(o=>o.id===outcome.id)!;weightedMissing+=outcome.remaining*order.priority;weightedLate+=Math.max(0,outcome.late||0)*order.priority}
  const effort=Object.values(computed.workforce).reduce((n,w)=>n+w.used,0);
  const earlyStock=Object.values(computed.cells).reduce((n,c)=>n+Math.max(0,c.stock),0);
  const uncovered=computed.orders.reduce((n,o)=>n+o.remaining,0),covered=computed.orders.filter(o=>o.feasible).length,late=computed.orders.filter(o=>o.finish&&(o.late??0)>0).length;
  candidates.push({id:`${Number(saturday)}-${shifts}-${dispatch}`,label:`${shifts?shifts+' équipe(s)':'Équipes paramétrées'} · ${saturday?'samedi ouvert':'calendrier actuel'} · ${dispatch==='earliest'?'anticipation':'au plus tard'}`,data,plan:computed,covered,uncovered,late,effort,score:[weightedMissing,weightedLate,...(data.settings.workforceTarget?[Object.values(computed.workforce).reduce((n,w)=>n+(w.targetGap||0),0)]:[]),effort,earlyStock]});
 }
 return candidates.sort(compare);
}
export function parseClientOrders(text:string,data:Data):Order[]{
 const lines=text.trim().split(/\r?\n/).filter(l=>l.trim());if(!lines.length)throw Error('Collez vos commandes, une par ligne.');
 const seen=new Set(data.orders.map(o=>o.id));
 return lines.map((line,i)=>{
  const [reference,product,quantity,etd,priority='3',margin='7']=line.split(';').map(s=>s.trim());
  const match=data.products.find(p=>[p.id,p.name,p.reference].some(s=>s.toLocaleLowerCase()===product?.toLocaleLowerCase()));
  if(!match||!reference||seen.has(reference)||!isoDate(etd)||!/^\d+$/.test(quantity)||!Number.isSafeInteger(Number(quantity))||Number(quantity)<=0||!/^\d$/.test(priority)||+priority<1||+priority>5||!/^\d+$/.test(margin)||+margin>365)throw Error(`Ligne ${i+1} : référence unique ; produit connu ; quantité entière ; ETD AAAA-MM-JJ ; priorité 1–5 ; marge 0–365.`);
  seen.add(reference);return {id:reference,product:match.id,quantity:Number(quantity),etd,priority:Number(priority),margin:Number(margin),delivered:0};
 });
}
export function autoPlanRows(candidate:AutoCandidate){return candidate.plan.dates.flatMap(date=>candidate.data.operations.map(op=>({op,cell:candidate.plan.cells[key(op.id,date)]})).filter(({cell})=>cell.quantity>0||cell.alerts.length>0).map(({op,cell})=>({Date:date,Produit:candidate.data.products.find(p=>p.id===op.product)?.name||op.product,Processus:op.name,Quantite:cell.quantity,Equipes:cell.shifts,MOD:cell.operators,Ressources:cell.machines.join(', '),Stock:cell.stock,Alertes:cell.alerts.join(' ; ')})))}
