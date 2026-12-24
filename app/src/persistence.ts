import {createClient} from '@supabase/supabase-js';
import type {Data,Version} from './model';
import seed from './seed.json';
import {importRequestedWorkbook,requestedWorkbookRevision} from './workbookSnapshot';
import {applyMrpReference} from './mrpReference';
// Vite recognizes this exact syntax and injects the browser configuration.
const supabaseUrl=import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey=import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase=supabaseUrl&&supabaseAnonKey?createClient(supabaseUrl,supabaseAnonKey):null;
export const fresh=()=>structuredClone(seed) as Data;
export const localKey='myc-planning-demo-v1';
export function loadLocal():{data:Data;versions:Version[];baseline:Data;scenarios?:Version[]}{
 let state:{data:Data;versions:Version[];baseline:Data;scenarios?:Version[]};
 try{const saved=localStorage.getItem(localKey);state=saved?JSON.parse(saved):{data:fresh(),baseline:fresh(),versions:[],scenarios:[]}}catch{state={data:fresh(),baseline:fresh(),versions:[],scenarios:[]}}
 if(state.data.requestedWorkbookRevision!==requestedWorkbookRevision&&['kiko','aroma','belotti'].every(id=>state.data.products.some(p=>p.id===id))){
  // Keep the complete previous state before this user-requested replacement.
  const key='myc-before-exact-workbook-'+requestedWorkbookRevision;
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state));
  const data=importRequestedWorkbook(applyMrpReference(state.data));
  const version:Version={id:requestedWorkbookRevision,name:'PLANIFICATION DEC 26_V2_SL',date:new Date().toISOString(),data:structuredClone(data)};
  state={...state,data,versions:[...state.versions,version]};
  localStorage.setItem(localKey,JSON.stringify(state));
 }
 return state;
}
export function saveLocal(data:Data,baseline:Data,versions:Version[],scenarios:Version[]=[]){localStorage.setItem(localKey,JSON.stringify({data,baseline,versions,scenarios}))}
export function download(name:string,content:string,type='application/json'){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
