import {useEffect,useState} from 'react';
import {workbookSnapshotOperationIds} from './workbookSnapshot';
import type {Data,Plan} from './model';
import {key} from './engine';
import {shiftProduction} from './productionDetails';
const number=(n:number)=>n.toLocaleString('fr-FR');
function InitialStockInput({value,label,onChange}:{value:number;label:string;onChange:(value:number)=>void}){
 const [text,setText]=useState(String(value));
 useEffect(()=>setText(String(value)),[value]);
 const valid=text!==''&&Number.isSafeInteger(Number(text))&&Number(text)>=0;
 return <input className="pd-stock-input" aria-label={label} aria-invalid={!valid} type="number" min="0" step="1" required value={text} onChange={e=>setText(e.target.value)} onBlur={()=>{if(!valid)setText(String(value));else if(Number(text)!==value)onChange(Number(text))}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}if(e.key==='Escape'){e.preventDefault();setText(String(value))}}}/>;
}
export function ShiftProductionPanel({data,result,operation,date,expanded}:{data:Data;result:Plan;operation:string;date:string;expanded:boolean}){
 const op=data.operations.find(o=>o.id===operation),rows=shiftProduction(data,result,operation,date);
 return <details className="pd-shift-details" open={expanded}><summary>Quantités par équipe · {op?.name} · {date}</summary><div className="pd-command-table-wrap"><table className="pd-command-table" aria-label="Quantités par équipe"><thead><tr><th>Équipe / Poste</th><th>Ressource</th><th>Prévu (pcs)</th><th>Réalisé conforme</th><th>Écart</th><th>Rebuts renseignés</th></tr></thead><tbody>{rows.map(row=><tr key={row.machine+'|'+row.shift}><th>Équipe {row.shift}</th><td>{row.machine}</td><td>{number(row.planned)}</td><td>{row.actual===null?'—':number(row.actual)}</td><td>{row.actual===null?'—':number(row.actual-row.planned)}</td><td>{row.actual===null?'—':number(row.rejects)}</td></tr>)}</tbody></table></div>{!rows.length&&<p>Aucune équipe planifiée et aucun réalisé renseigné pour ce processus à cette date.</p>}</details>
}
export function ClosingStockPanel({data,result,product,products,date,onDate,onInitialStockChange}:{data:Data;result:Plan;product:string;products?:string[];date:string;onDate:(d:string)=>void;onInitialStockChange?:(operation:string,quantity:number)=>void}){
 const sourceOperations=workbookSnapshotOperationIds(data);
 const ops=data.operations.filter(o=>(products||[product]).includes(o.product)&&(!sourceOperations||sourceOperations.has(o.id)));const dates=result.dates.filter(d=>d<=date);
 return <section className="pd-closing-stock"><div className="pd-command-heading"><h3>Stocks après le planning</h3><label>Stock à la date du<input aria-label="Date des stocks après planning" type="date" min={result.dates[0]} max={result.dates.at(-1)} value={date} onChange={e=>{if(e.target.value>=result.dates[0]&&e.target.value<=result.dates.at(-1)!)onDate(e.target.value)}}/></label></div><div className="pd-command-table-wrap"><table className="pd-command-table" aria-label="Stocks après le planning"><thead><tr><th>Étape / Stock</th><th>Stock initial</th><th>Production intégrée</th><th>Stock restant</th><th>Seuil de sécurité</th></tr></thead><tbody>{ops.map(op=>{const stock=result.cells[key(op.id,date)]?.stock;return <tr key={op.id}><th>{products&&products.length>1?data.products.find(p=>p.id===op.product)?.name+' · ':''}{op.name}</th><td>{onInitialStockChange?<InitialStockInput value={op.initial} label={'Stock initial tableau '+(data.products.find(p=>p.id===op.product)?.name||op.product)+' · '+op.name} onChange={value=>onInitialStockChange(op.id,value)}/>:number(op.initial)}</td><td>{number(dates.reduce((n,d)=>n+(result.cells[key(op.id,d)]?.quantity||0),0))}</td><td className={stock!==undefined&&stock<op.safety?'pd-negative':''}><strong>{stock===undefined?'—':number(stock)}</strong></td><td>{number(op.safety)}</td></tr>})}</tbody></table></div></section>
}
