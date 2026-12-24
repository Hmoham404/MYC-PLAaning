import {useEffect,useState} from 'react';

// Keep incomplete keystrokes local. Only a completed edit changes the plan.
export default function SimulationNumber({value,min,label,placeholder,disabled,onCommit}:{value:number|null;min:number;label:string;placeholder:string;disabled:boolean;onCommit:(value:number)=>void}){
 const [text,setText]=useState(value===null?'':String(value));
 useEffect(()=>setText(value===null?'':String(value)),[value]);
 function commit(){
  const next=Number(text);
  if(text.trim()===''||!Number.isSafeInteger(next)||next<min){setText(value===null?'':String(value));return}
  if(next!==value)onCommit(next);
 }
 return <input aria-label={label} disabled={disabled} type="number" min={min} step="1" placeholder={placeholder} value={text} onChange={e=>setText(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}if(e.key==='Escape'){e.preventDefault();setText(value===null?'':String(value))}}}/>;
}
