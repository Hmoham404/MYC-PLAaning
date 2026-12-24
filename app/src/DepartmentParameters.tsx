import {useEffect,useState} from 'react';
import {Factory} from 'lucide-react';
import {addDays} from './engine';
import {isReceiptOperation} from './productionRules';
import {commonDepartmentParameter,departmentOperations,departmentRules,type DepartmentChange} from './departmentRules';
import type {Data,Override} from './model';
function ParameterNumber({value,label,min,onChange}:{value:number|null;label:string;min:number;onChange:(value:number)=>void}){
 const [text,setText]=useState(value===null?'':String(value));useEffect(()=>setText(value===null?'':String(value)),[value]);
 return <input aria-label={label} type="number" min={min} step="1" placeholder="Variable" value={text} onBlur={()=>{if(!text||!Number.isSafeInteger(+text)||+text<min)setText(value===null?'':String(value))}} onChange={e=>{setText(e.target.value);if(e.target.value!==''&&Number.isSafeInteger(+e.target.value)&&+e.target.value>=min)onChange(+e.target.value)}}/>;
}
export default function DepartmentParameters({data,from,to,onChange}:{data:Data;from:string;to:string;onChange:(rules:Override[])=>void}){
 const [scope,setScope]=useState<'week'|'horizon'>('week'),[error,setError]=useState('');
 const start=scope==='week'?from:data.settings.start,end=scope==='week'?to:addDays(data.settings.start,data.settings.days-1);
 const departments=[...new Set(data.operations.filter(op=>!isReceiptOperation(op)&&data.products.some(p=>p.id===op.product&&!p.archived)).map(op=>op.department))];
 function change(department:string,value:DepartmentChange){try{onChange(departmentRules(data,department,start,end,value));setError('')}catch(e){setError(e instanceof Error?e.message:String(e))}}
 return <section className="pd-department-parameters" aria-label="Paramètres par département"><div className="pd-department-heading"><Factory size={16}/><h3>Réglages par département</h3></div><label className="pd-department-scope">Appliquer sur<select aria-label="Période des paramètres département" value={scope} onChange={e=>setScope(e.target.value as typeof scope)}><option value="week">Semaine choisie</option><option value="horizon">Tout le planning</option></select></label><div className="pd-department-cards">{departments.map(department=>{
 const ops=departmentOperations(data,department),shifts=commonDepartmentParameter(data,department,start,end,'shifts'),operators=commonDepartmentParameter(data,department,start,end,'operators'),quantity=commonDepartmentParameter(data,department,start,end,'quantityPerShift');
 return <article key={department}><header><strong>{department}</strong><span>{ops.length} processus</span></header><small>{data.products.filter(p=>ops.some(op=>op.product===p.id)).map(p=>p.name).join(' · ')}</small><div className="pd-department-fields"><label>Postes / jour<select aria-label={`Équipes semaine · ${department}`} value={shifts??'mixed'} onChange={e=>change(department,{shifts:+e.target.value})}>{shifts===null&&<option value="mixed" disabled>Variable</option>}<option value="0">Repos</option>{[1,2,3].map(n=><option key={n} value={n}>{n} poste{n>1?'s':''}</option>)}</select></label><label>Effectif / poste<ParameterNumber label={`Effectif par poste département · ${department}`} min={0} value={operators} onChange={operators=>change(department,{operators})}/></label><label className="pd-department-quantity">Quantité / poste<ParameterNumber label={`Quantité par poste département · ${department}`} min={1} value={quantity} onChange={quantityPerShift=>change(department,{quantityPerShift})}/></label></div></article>
 })}</div>{error&&<p role="alert">{error}</p>}</section>;
}

