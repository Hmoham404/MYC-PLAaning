import {useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';
import {capacityPerShift,key,params} from './engine';
import {calendarDayStatus,calendarWorking,cellEditRules,dayStatusRules,departmentDays,departmentDayRules,type DayStatus} from './calendarEditing';
import type {Data,Override,Plan} from './model';

export type CalendarEditSelection={kind:'day';date:string}|{kind:'cell';operation:string;from:string;to:string};
type Props={selection:CalendarEditSelection;data:Data;result:Plan;canEdit:boolean;onClose:()=>void;onApply:(rules:Override[])=>void;onDay:(date:string)=>void};
const dateLabel=(date:string)=>new Date(date+'T12:00Z').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
export default function CalendarEditingDialog(props:Props){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;ref.current?.querySelector<HTMLElement>('select,input,button')?.focus();return()=>previous?.focus()},[]);
 const title=props.selection.kind==='day'?'Configurer le jour':'Modifier la case du planning';
 return <div className="pd-dialog-backdrop" onClick={event=>{if(event.target===event.currentTarget)props.onClose()}}><div ref={ref} className="pd-dialog" role="dialog" aria-modal="true" aria-label={title} onKeyDown={event=>{
  if(event.key==='Escape'){event.stopPropagation();props.onClose()}
  if(event.key==='Tab'){const nodes=ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled)');if(!nodes?.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
 }}><header><h2>{title}</h2><button aria-label="Fermer la fenêtre du calendrier" onClick={props.onClose}><X size={20}/></button></header>{props.selection.kind==='day'?<DayForm {...props} date={props.selection.date}/>:<CellForm {...props} cell={props.selection}/>}</div></div>;
}
function DayForm({data,date,canEdit,onApply,onClose}:{data:Data;date:string;canEdit:boolean;onApply:Props['onApply'];onClose:()=>void}){
 const initialStatus=calendarDayStatus(data,date),groups=departmentDays(data,date);
 const [status,setStatus]=useState<DayStatus>(initialStatus),[error,setError]=useState('');
 const [wanted,setWanted]=useState<Record<string,boolean>>(()=>Object.fromEntries(groups.map(g=>[g.department,g.working])));
 const workshopsEditable=canEdit&&status==='work';
 return <form onSubmit={event=>{event.preventDefault();try{
  let rules=status!==initialStatus?dayStatusRules(data,date,status):[];
  if(status==='work'){const base={...data,overrides:[...data.overrides,...rules]};rules=[...rules,...departmentDayRules(base,date,wanted)]}
  if(!rules.length){onClose();return}
  onApply(rules);onClose()}catch(error){setError(error instanceof Error?error.message:String(error))}}}>
  <strong>{dateLabel(date)}</strong>
  <label>Statut du jour<select aria-label="Statut du jour" value={status} disabled={!canEdit} onChange={event=>{const next=event.target.value as DayStatus;setStatus(next);if(next==='work'&&initialStatus!=='work')setWanted(Object.fromEntries(groups.map(g=>[g.department,true])))}}><option value="work">Travaillé</option><option value="leave">Congé</option><option value="rest">Repos</option></select></label>
  {status==='work'?<fieldset className="pd-day-workshops" disabled={!workshopsEditable}><legend>Ateliers ce jour-là</legend>{groups.map(g=><div key={g.department} className={wanted[g.department]?'pd-day-workshop on':'pd-day-workshop off'}><span>{g.department}</span><div role="group" aria-label={'Atelier '+g.department} className="pd-day-toggle"><button type="button" aria-pressed={!!wanted[g.department]} onClick={()=>setWanted({...wanted,[g.department]:true})}>En marche</button><button type="button" aria-pressed={!wanted[g.department]} onClick={()=>setWanted({...wanted,[g.department]:false})}>Arrêt</button></div></div>)}</fieldset>:<p className="pd-day-note">Toute l’usine est arrêtée ce jour-là. Choisissez « Travaillé » pour régler les ateliers un par un.</p>}
  {error&&<div className="pd-dialog-error" role="alert">{error}</div>}
  <div className="pd-calendar-dialog-actions"><button type="button" className="pd-outline" onClick={onClose}>Annuler</button><button className="pd-primary" disabled={!canEdit}>Appliquer le jour</button></div>
 </form>;
}
function CellForm({data,result,cell,canEdit,onApply,onClose,onDay}:{data:Data;result:Plan;cell:Extract<CalendarEditSelection,{kind:'cell'}>;canEdit:boolean;onApply:Props['onApply'];onClose:()=>void;onDay:Props['onDay']}){
 const op=data.operations.find(op=>op.id===cell.operation)!,first=result.dates.find(date=>date>=cell.from&&date<=cell.to&&calendarWorking(data,op,date))??cell.from,p=params(data,op,first);
 const [quantity,setQuantity]=useState(String(capacityPerShift(p,op.hours))),[duration,setDuration]=useState(()=>{const minutes=Math.round(p.hours*60);return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')}),[error,setError]=useState('');
 const shifts=result.cells[key(op.id,first)]?.assignedShifts??result.cells[key(op.id,first)]?.shifts??p.shifts,[wantedShifts,setWantedShifts]=useState(String(Math.min(3,Math.max(0,Math.round(shifts))))),closed=!result.dates.some(date=>date>=cell.from&&date<=cell.to&&calendarWorking(data,op,date));
 return <form onSubmit={event=>{event.preventDefault();const [hours,minutes]=duration.split(':').map(Number);try{onApply(cellEditRules(data,op.id,cell.from,cell.to,Number(quantity),hours+minutes/60,Number(wantedShifts)!==Math.round(shifts)?Number(wantedShifts):undefined));onClose()}catch(error){setError(error instanceof Error?error.message:String(error))}}}>
  <strong>{data.products.find(product=>product.id===op.product)?.name} · {op.name}</strong><span>{cell.from===cell.to?dateLabel(cell.from):`${dateLabel(cell.from)} → ${dateLabel(cell.to)}`}</span>
  <label>Nombre de postes (équipes)<select aria-label="Postes affectés à la case" value={wantedShifts} disabled={!canEdit||closed} onChange={event=>setWantedShifts(event.target.value)}><option value="0">0 · arrêt</option><option value="1">1 poste</option><option value="2">2 postes</option><option value="3">3 postes</option></select></label>
  <div className="pd-dialog-fields"><label>Quantité brute / poste / machine<input aria-label="Quantité par poste de la case" type="number" min="1" step="1" required value={quantity} disabled={!canEdit||closed} onChange={event=>setQuantity(event.target.value)}/></label><label>Durée par poste<input aria-label="Durée par poste de la case" type="time" step="60" required value={duration} disabled={!canEdit||closed} onChange={event=>setDuration(event.target.value)}/></label></div>
  {!closed&&<span>Capacité brute / jour : {(Math.max(0,Number(quantity)||0)*Number(wantedShifts)*op.machines.length).toLocaleString('fr-FR')} pcs</span>}
  {closed&&<button type="button" className="pd-outline" onClick={()=>onDay(cell.from)}>Configurer ce jour fermé</button>}
  {error&&<div className="pd-dialog-error" role="alert">{error}</div>}
  <div className="pd-calendar-dialog-actions"><button type="button" className="pd-outline" onClick={onClose}>Annuler</button><button className="pd-primary" disabled={!canEdit||closed}>Mettre à jour la case</button></div>
 </form>;
}
