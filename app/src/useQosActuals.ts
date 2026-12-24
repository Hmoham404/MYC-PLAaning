import {useCallback,useEffect,useRef,useState} from 'react';
import {fetchQosSnapshot,defaultQosMapping,type QosSnapshot,type QosMapping} from './qosActuals';
const storage='myc-qos-actuals-v1';
function load(){try{return JSON.parse(localStorage.getItem(storage)||'{}')}catch{return {}}}
export function useQosActuals(){
 const [initial]=useState(load);
 const [snapshot,setSnapshot]=useState<QosSnapshot|null>(initial.snapshot||null),[mapping,setMapping]=useState<QosMapping>(initial.mapping||{}),[enabled,setEnabled]=useState<boolean>(initial.enabled??false),[forecast,setForecast]=useState<boolean>(initial.forecast??false);
 const [closedThrough,setClosedThrough]=useState<string>(initial.closedThrough||new Date(Date.now()-86400000).toLocaleDateString('en-CA'));
 const [automaticClosing,setAutomaticClosing]=useState<boolean>(initial.automaticClosing??true);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const running=useRef(false),controller=useRef<AbortController|null>(null);
 const refresh=useCallback(async()=>{
  if(running.current)return;running.current=true;setBusy(true);const abort=new AbortController();controller.current=abort;const timeout=setTimeout(()=>abort.abort(),45000);
  try{const next=await fetchQosSnapshot(abort.signal);if(abort.signal.aborted)return;setSnapshot(next);setMapping(previous=>({...defaultQosMapping(next.articles),...previous}));setError('')}
  catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:String(e));else setError('Lecture QOS interrompue ou trop longue.')}
  finally{clearTimeout(timeout);running.current=false;setBusy(false)}
 },[]);
 useEffect(()=>{if(!enabled)return;void refresh();const interval=setInterval(()=>{if(document.visibilityState!=='hidden')void refresh()},60000);return()=>clearInterval(interval)},[enabled,refresh]);
 useEffect(()=>{if(!automaticClosing)return;const update=()=>setClosedThrough(new Date(Date.now()-86400000).toLocaleDateString('en-CA'));update();const interval=setInterval(update,60000);return()=>clearInterval(interval)},[automaticClosing]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 useEffect(()=>{try{localStorage.setItem(storage,JSON.stringify({snapshot,mapping,enabled,forecast,closedThrough,automaticClosing}))}catch{setError('Sauvegarde locale QOS impossible. Les données restent disponibles pendant cette session.')}},[snapshot,mapping,enabled,forecast,closedThrough,automaticClosing]);
 return {snapshot,mapping,onMapping:setMapping,enabled,onEnabled:setEnabled,forecast,onForecast:setForecast,closedThrough,onClosedThrough:setClosedThrough,automaticClosing,onAutomaticClosing:setAutomaticClosing,busy,error,onRefresh:refresh};
}
