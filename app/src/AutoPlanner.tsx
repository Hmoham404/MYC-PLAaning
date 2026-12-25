import {requestedWorkbookRevision} from './workbookSnapshot';
import {applyMrpReference,confirmRouting,mrpRevision} from './mrpReference';
import {registerClientRouting,type ClientRoutingDraft} from './clientRouting';
import {applyWorkbookReference,resetToWorkbookSchedule,workbookReferenceRevision} from './workbookReference';
import {useEffect,useState,useRef} from 'react';
import {Sparkles,Plus,Trash2,ArrowUpRight,Settings2,X} from 'lucide-react';
import type {Data,Order} from './model';
import {addDays,key,plan} from './engine';
import {generateAutoPlan,parseClientOrders,appendClientOrder,registerClient,type AutoCandidate,type AutoOptions} from './autoPlanning';
import RoutingEditor from './RoutingEditor';
import AutoResources from './AutoResources';
import PlanDashboard,{type PlannerEditorContext} from './PlanDashboard';
import {applyRequestedWorkforceTarget} from './workforceTarget';
import {restoreOriginalOrders,removeClientOrder,workbookOrderReset} from './workbookOrders';
import OpeningStocksPanel from './OpeningStocksPanel';
import {loadWorkbookOpeningStocks,applyOpeningStocks} from './openingStocks';
import './auto-planner.css';
const number=(n:number)=>n.toLocaleString('fr-FR',{maximumFractionDigits:0});
const date=(d:string|null)=>d?new Date(d+'T12:00Z').toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'}):'Non couvert';
const storage='myc-plan-ia-draft-v1';
export function restore(data:Data,restoreSourceOrders=false){
 let saved:any=null;try{const value=JSON.parse(localStorage.getItem(storage)||'null');if(value?.base===JSON.stringify(data)&&value?.data)saved=value}catch{}
 let draft=saved?.data||structuredClone(data);
 if(draft.requestedWorkbookRevision===requestedWorkbookRevision)return {...saved,data:draft,stockSignature:requestedWorkbookRevision,options:saved?.options||{maxShifts:3,allowSaturday:false}};
 const migrate=restoreSourceOrders&&draft.orderImportRevision!==workbookOrderReset&&['KIKO','AROMA','BELOTTI'].every(name=>draft.products.some((p:Data['products'][number])=>p.name.toUpperCase()===name));
 const orderBackup=migrate?structuredClone(draft):undefined;
 const mrpBackup=restoreSourceOrders&&!draft.mrp?structuredClone(draft):undefined;
 if(migrate)draft=restoreOriginalOrders(draft);
 if(restoreSourceOrders&&['KIKO','AROMA','BELOTTI'].every(name=>draft.products.some((p:Data['products'][number])=>p.name.toUpperCase()===name)))draft=applyWorkbookReference(draft);
 if(restoreSourceOrders&&['KIKO','AROMA','BELOTTI'].every(name=>draft.products.some((p:Data['products'][number])=>p.name.toUpperCase()===name)))draft=applyRequestedWorkforceTarget(draft);
 if(restoreSourceOrders&&['KIKO','AROMA','BELOTTI'].every(name=>draft.products.some((p:Data['products'][number])=>p.name.toUpperCase()===name)))draft=applyMrpReference(draft);
 try{const stock=loadWorkbookOpeningStocks();return {...saved,orderBackup,mrpBackup,data:saved?.stockSignature===stock.signature?draft:applyOpeningStocks(draft,stock),stockSignature:stock.signature,options:saved?.options||{maxShifts:3,allowSaturday:false}}}catch(e){return {...saved,orderBackup,mrpBackup,data:draft,stockSignature:'invalid',stockError:String(e),options:saved?.options||{maxShifts:3,allowSaturday:false}}}
}
export default function AutoPlanner({data,onClose,onApply,canEdit,onWorkbook,onWorkingChange,onLogout,onPersistMrp,restoreSourceOrders=false}:{onPersistMrp?:(mrp:Data['mrp'])=>Promise<void>;data:Data;onClose:()=>void;onApply:(d:Data)=>void;canEdit:boolean;onWorkbook?:()=>void;onWorkingChange?:(d:Data)=>void;onLogout?:()=>void;restoreSourceOrders?:boolean}){
 const [initial]=useState(()=>restore(data,restoreSourceOrders));
 const [draft,setDraft]=useState<Data>(initial.data),[options,setOptions]=useState<AutoOptions>(initial.options||{maxShifts:3,allowSaturday:false});
 useEffect(()=>{if(initial.orderBackup)try{const key='myc-before-workbook-import-'+workbookReferenceRevision;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({date:new Date().toISOString(),data:initial.orderBackup}))}catch{setError('Les commandes ont été reprises ; sauvegarde de précaution indisponible.')}},[initial]);
 useEffect(()=>{if(initial.mrpBackup&&initial.data.mrp)try{const key='myc-before-mrp-import-'+mrpRevision;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({date:new Date().toISOString(),data:initial.mrpBackup}))}catch{setError('Sauvegarde MRP de précaution indisponible.')}},[initial]);
 const [tab,setTab]=useState('orders'),[candidates,setCandidates]=useState<AutoCandidate[]>(()=>{try{return [workingCandidate(initial.data)]}catch{return []}}),[selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(initial.stockError||''),[paste,setPaste]=useState(''),[showPaste,setShowPaste]=useState(false);
 const [focusReceipt,setFocusReceipt]=useState(false);
 const [editorOpen,setEditorOpen]=useState(false);
 const working=useRef<Data>(initial.data);
 const editorRef=useRef<HTMLElement>(null);
 const [focusOrder,setFocusOrder]=useState<string>(initial.focusOrder||initial.data.orders[0]?.id||'');
 const [order,setOrder]=useState<Order>({id:'',product:data.products[0]?.id||'',quantity:10000,etd:addDays(data.settings.start,30),priority:3,margin:7,delivered:0});
 const [ruleProduct,setRuleProduct]=useState(data.products[0]?.id||'');
 const chosen=candidates.find(c=>c.id===selected)||candidates[0];
 function change(next:Data){if(busy)return;setDraft(next);setError('')}
 function configure(next:AutoOptions){if(busy)return;setOptions(next);setError('')}
 useEffect(()=>{try{localStorage.setItem(storage,JSON.stringify({base:JSON.stringify(data),data:draft,options,focusOrder,stockSignature:initial.stockSignature}))}catch{setError('Brouillon non sauvegardé : le stockage du navigateur est plein.')}},[data,draft,options,focusOrder,initial.stockSignature]);
 function addOrder(e:React.FormEvent){e.preventDefault();if(busy)return;try{change(appendClientOrder(draft,order));setFocusOrder(order.id.trim());setOrder({...order,id:''})}catch(e){setError(e instanceof Error?e.message:String(e))}}
 async function generate(){
  if(busy)return;
  let input=draft;
  try{if(order.id.trim()){input=appendClientOrder(draft,order);setDraft(input);setFocusOrder(order.id.trim());setOrder({...order,id:''})}}catch(e){setError(e instanceof Error?e.message:String(e));return}
  setBusy(true);setError('');await new Promise(resolve=>setTimeout(resolve,30));try{const results=generateAutoPlan(input,options);setCandidates(results);setSelected(results[0].id);working.current=results[0].data;setEditorOpen(false);}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 async function addFromDashboard(current:Data,order:Order){
  if(!canEdit)throw Error('Votre rôle ne permet pas de créer une commande.');
  if(busy)throw Error('Un calcul est déjà en cours.');
  const input=appendClientOrder(current,order);setBusy(true);
  await new Promise(resolve=>setTimeout(resolve,30));
  try{const results=generateAutoPlan(input,options);setDraft(input);setFocusOrder(order.id.trim());setCandidates(results);setSelected(results[0].id);setError('')}finally{setBusy(false)}
 }
 async function removeFromDashboard(current:Data,id:string){
  if(!canEdit)throw Error('Votre rôle ne permet pas de retirer une commande.');
  if(busy)throw Error('Un calcul est déjà en cours.');
  const next=removeClientOrder(current,id),candidate=workingCandidate(next);working.current=next;setDraft(next);setFocusOrder(next.orders[0]?.id||'');setCandidates([candidate]);setSelected(candidate.id);setError('');
 }
 function addDashboardClient(name:string){
  if(!canEdit)throw Error('Votre rôle ne permet pas de créer un client.');
  const next=registerClient(draft,name);setDraft(next);setCandidates(previous=>previous.map(c=>({...c,data:registerClient(c.data,name)})));
 }
 async function addRoutingFromDashboard(current:Data,route:ClientRoutingDraft){
  if(!canEdit)throw Error('Votre r\u00f4le ne permet pas de cr\u00e9er une gamme.');
  if(busy)throw Error('Un calcul est d\u00e9j\u00e0 en cours.');
  const {data:next,product}=registerClientRouting(current,route),candidate={...workingCandidate(next),id:chosen?.id||'working'};
  working.current=next;setDraft(next);setCandidates([candidate]);setSelected(candidate.id);setError('');return product;
 }
 async function exportPlan(exportData?:Data){if(!chosen)return;try{const data=exportData||chosen.data;const {downloadPlanningExcel}=await import('./planningExcel');downloadPlanningExcel(data,plan(data),{label:chosen.label})}catch(e){setError('Export impossible : '+String(e))}}
 const ops=draft.operations.filter(o=>o.product===ruleProduct);
 function openEditor(current:Data,context?:PlannerEditorContext){setTab(context?.tab||'orders');if(context?.product)setRuleProduct(context.product);setFocusReceipt(!!context?.receipt);working.current=current;setDraft(structuredClone(current));setEditorOpen(true);setError('')}
 function closeEditor(){if(busy)return;setDraft(structuredClone(working.current));setEditorOpen(false);setError('')}
 function simulationChanged(next:Data){working.current=next;if(!editorOpen)setDraft(next);onWorkingChange?.(next)}
 const editor=<aside className="auto-input"><div className="auto-intro"><span className="auto-eyebrow">01 / VOTRE DEMANDE</span><h1>Des commandes.<br/>Un plan de travail.</h1></div><div className="auto-input-tabs"><button className={tab==='orders'?'active':''} onClick={()=>setTab('orders')}>Commandes <span>{draft.orders.length}</span></button><button className={tab==='rules'?'active':''} onClick={()=>setTab('rules')}><Settings2 size={14}/> Règles métier</button></div>
 <div className="auto-input-scroll">{tab==='orders'?<><OpeningStocksPanel data={draft} onChange={change}/><form className="auto-order-form" onSubmit={addOrder}><h3>Nouvelle commande client</h3><label>Référence de commande<input aria-label="Référence commande IA" required value={order.id} placeholder="BC-CLIENT-001" onChange={e=>setOrder({...order,id:e.target.value})}/></label><label>Client / Produit<select aria-label="Produit commande IA" required value={order.product} onChange={e=>setOrder({...order,product:e.target.value})}>{draft.products.filter(p=>!p.archived).map(p=><option key={p.id} value={p.id}>{p.customer} · {p.name}</option>)}</select></label><div className="auto-two"><label>Quantité (pcs)<input aria-label="Quantité commande IA" type="number" min="1" step="1" required value={order.quantity} onChange={e=>setOrder({...order,quantity:+e.target.value})}/></label><label>ETD client<input aria-label="ETD commande IA" type="date" min={draft.settings.start} required value={order.etd} onChange={e=>setOrder({...order,etd:e.target.value})}/></label></div><div className="auto-two"><label>Priorité<select aria-label="Priorité commande IA" value={order.priority} onChange={e=>setOrder({...order,priority:+e.target.value})}>{[1,2,3,4,5].map(p=><option key={p} value={p}>{p}{p===5?' · Urgent':p===3?' · Normal':''}</option>)}</select></label><label>Marge avant ETD (jours)<input aria-label="Marge commande IA" type="number" min="0" max="365" value={order.margin} onChange={e=>setOrder({...order,margin:+e.target.value})}/></label></div><button className="btn auto-add" disabled={busy}><Plus size={16}/> Ajouter à la demande</button></form><button className="auto-text-button" onClick={()=>setShowPaste(!showPaste)}>Coller plusieurs commandes <ArrowUpRight size={14}/></button>{showPaste&&<div className="auto-paste"><textarea aria-label="Commandes à coller" value={paste} onChange={e=>setPaste(e.target.value)} placeholder="BC-001;KIKO;50000;2027-02-01;3;7"/><button className="btn" onClick={()=>{try{const orders=parseClientOrders(paste,draft);change({...draft,orders:[...draft.orders,...orders]});setFocusOrder(orders.at(-1)?.id||focusOrder);setPaste('');setShowPaste(false)}catch(e){setError(String(e))}}} disabled={busy}>Ajouter les lignes</button></div>}<div className="auto-queue-heading"><h3>Commandes à planifier</h3><span>{number(draft.orders.reduce((n,o)=>n+o.quantity-o.delivered,0))} pcs restantes</span></div><div className="auto-order-list">{draft.orders.map(o=><article key={o.id}><div><span>{draft.products.find(p=>p.id===o.product)?.name}</span><strong>{o.id}</strong><small>{date(o.etd)} · priorité {o.priority} · {o.delivered?number(o.delivered)+' déjà livrées':'marge '+o.margin+' j'}</small></div><b>{number(o.quantity-o.delivered)}<small>pcs</small></b><button aria-label={'Retirer '+o.id} title="Retirer de cette proposition" disabled={busy} onClick={()=>change({...draft,orders:draft.orders.filter(x=>x.id!==o.id)})}><Trash2 size={15}/></button></article>)}</div></>:<div className="auto-rules"><h3>Les règles qui guident le calcul</h3><label>Produit / Gamme<select aria-label="Produit règles IA" value={ruleProduct} onChange={e=>setRuleProduct(e.target.value)}>{draft.products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{draft.products.find(p=>p.id===ruleProduct)?.routingConfirmed===false&&<div className="mrp-preview"><strong>Gamme à compléter</strong><button type="button" className="btn" disabled={!canEdit} onClick={()=>{try{if(ruleProduct==='belotti')throw Error('Choisissez le modèle et la pièce CO ou FD dans Matières / MRP.');change(confirmRouting(draft,ruleProduct));setError('')}catch(e){setError(e instanceof Error?e.message:String(e))}}}>Valider la gamme</button></div>}<div className="auto-route">{ops.map((o,i)=><div key={o.id}><span>{String(i+1).padStart(2,'0')}</span><div><strong>{o.name}</strong><small>{o.inputs.map(input=>draft.operations.find(parent=>parent.output===input.item)?.name||input.item).join(' + ')||'Entrée matière'} → {o.output}</small></div></div>)}</div><RoutingEditor key={ruleProduct} text={JSON.stringify(ops)} onChange={text=>{try{const changed=JSON.parse(text);change({...draft,operations:draft.operations.map(o=>changed.find((c:typeof o)=>c.id===o.id)||o)})}catch{setError('Règle invalide.')}}}/><AutoResources key={'resources:'+ruleProduct} data={draft} onChange={change} initialProduct={ruleProduct} focusReceipt={focusReceipt}/></div>}
 <section className="auto-calendar"><h3>Périmètre du calcul</h3><div className="auto-two"><label>Départ / date de l’inventaire<input aria-label="Départ Plan IA" type="date" value={draft.settings.start} onChange={e=>change({...draft,settings:{...draft.settings,start:e.target.value}})}/></label><label>Horizon (jours)<input aria-label="Horizon Plan IA" type="number" min="1" max="366" value={draft.settings.days} onChange={e=>change({...draft,settings:{...draft.settings,days:+e.target.value}})}/></label></div><div className="auto-two"><label>MOD disponibles / jour<input aria-label="MOD Plan IA" type="number" min="0" step="1" value={draft.settings.available} onChange={e=>change({...draft,settings:{...draft.settings,available:+e.target.value}})}/></label><label>Équipes maximum<select aria-label="Équipes maximum IA" value={options.maxShifts} onChange={e=>configure({...options,maxShifts:+e.target.value})}>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}</select></label></div><label className="auto-checkbox"><input type="checkbox" checked={options.allowSaturday} onChange={e=>configure({...options,allowSaturday:e.target.checked})}/> Comparer aussi une ouverture des samedis</label></section></div>
 <div className="auto-generate">{error&&<p role="alert">{error}</p>}<button type="button" className="auto-excel-reset" onClick={()=>{if(!busy){change(resetToWorkbookSchedule(draft));setError('')}}} disabled={busy||!canEdit} title="Remet les équipes, postes, cadences et effectifs du fichier PLANIFICATION DEC 26_V2_SL ; commandes, stocks et réalisés conservés.">Reprendre le planning Excel</button><button onClick={generate} disabled={busy||(!draft.orders.length&&!order.id.trim())}><Sparkles size={18}/>{busy?'Calcul des scénarios…':'Générer le planning'}<ArrowUpRight size={18}/></button></div></aside>;
 useEffect(()=>{if(!editorOpen&&chosen)return;const previous=document.activeElement as HTMLElement|null;const node=editorRef.current;node?.querySelector<HTMLElement>('button:not(:disabled),input:not(:disabled)')?.focus();const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy){e.preventDefault();closeEditor()}if(e.key==='Tab'&&node){const items=[...node.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')].filter(el=>!el.closest('details:not([open])'));const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}};window.addEventListener('keydown',close);return()=>{window.removeEventListener('keydown',close);previous?.focus()}},[editorOpen,busy,!!chosen]);

 return <>{chosen&&<PlanDashboard key={chosen.id+':'+focusOrder+':'+chosen.data.orders.length} candidate={chosen} focusOrderId={focusOrder} alternatives={candidates.length>1?candidates:undefined} onSelect={setSelected} onApply={onApply} canEdit={canEdit} onAddOrder={addFromDashboard} onRemoveOrder={removeFromDashboard} onAddClient={addDashboardClient} onAddClientRouting={addRoutingFromDashboard} onEdit={openEditor} onClose={onClose} onWorkbook={onWorkbook} onLogout={onLogout} onPersistMrp={onPersistMrp} onWorkingChange={simulationChanged} onExport={next=>{void exportPlan(next)}}/>}
 {error&&chosen&&!editorOpen&&<div className="pd-error" role="alert">{error}</div>}{(!chosen||editorOpen)&&<div className="auto-editor-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&chosen)closeEditor()}}><section ref={editorRef} className="auto-app auto-editor-window" role="dialog" aria-modal="true" aria-label="Commandes / Règles"><header className="auto-editor-header"><span><Settings2 size={17}/> Commandes / Règles</span>{chosen&&<button aria-label="Fermer Commandes / Règles" disabled={busy} onClick={closeEditor}><X size={20}/></button>}</header>{editor}</section></div>}</>;
}
function workingCandidate(data:Data):AutoCandidate{const computed=plan(data);return {id:'working',label:'Planning en cours',data,plan:computed,covered:computed.orders.filter(o=>o.feasible).length,uncovered:computed.orders.reduce((n,o)=>n+o.remaining,0),late:computed.orders.filter(o=>(o.late||0)>0).length,effort:Object.values(computed.workforce).reduce((n,w)=>n+w.used,0),score:[]}}
