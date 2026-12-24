import {useState} from 'react';
import {Clock3} from 'lucide-react';
import type {Data,Override} from './model';
import {workRegimeAt,workRegimeRules,type WorkDays} from './workRegime';

export default function WorkRegimeControls({data,from,to,canEdit,onApply}:{data:Data;from:string;to:string;canEdit:boolean;onApply:(rules:Override[])=>void}){
 const [days,setDays]=useState<WorkDays>(workRegimeAt(data,from)??6),[error,setError]=useState('');
 const duration=days===5?'9 h 36':'8 h';
 return <form className="sim-work-regime" onSubmit={event=>{event.preventDefault();try{onApply(workRegimeRules(data,from,to,days));setError('')}catch(error){setError(error instanceof Error?error.message:String(error))}}}>
  <h4><Clock3 size={16}/> Régime 48 h</h4>
  <label>Jours travaillés<select aria-label="Jours de travail de la semaine" value={days} disabled={!canEdit} onChange={event=>setDays(Number(event.target.value) as WorkDays)}><option value="5">Lundi–vendredi · 5 jours</option><option value="6">Lundi–samedi · 6 jours</option></select></label>
  <label>Durée par jour / équipe<input aria-label="Durée quotidienne par équipe" value={duration} readOnly/></label>
  <output aria-label="Durée hebdomadaire par équipe">{days} × {duration} = 48 h / semaine / équipe</output>
  <button className="pd-primary" disabled={!canEdit}>Appliquer les horaires</button>
  {workRegimeAt(data,from)!==null&&<span className="sim-regime-applied">Horaires appliqués · {workRegimeAt(data,from)===5?'Lundi–vendredi':'Lundi–samedi'}</span>}
  {error&&<p role="alert">{error}</p>}
 </form>;
}
