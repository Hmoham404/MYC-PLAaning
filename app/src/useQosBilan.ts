import {useEffect,useState} from 'react';
import {fetchQosSnapshot,qosConfigured,qosDepartments,type QosSnapshot} from './qosActuals';
// Conforming quantity (good_qty) declared in QOS, summed per workshop and day.
// This is the whole workshop total, all products included: it is not split by product.
export type QosDaily={good:Record<string,number>;snapshot:QosSnapshot|null;at:string|null;error:string;loading:boolean};
// Never hit the network from automated tests.
const enabled=qosConfigured&&import.meta.env.MODE!=='test';
export function useQosBilan():QosDaily{
 const [state,setState]=useState<QosDaily>({good:{},snapshot:null,at:null,error:'',loading:enabled});
 useEffect(()=>{
  if(!enabled)return;
  let stop=false,running=false;
  async function load(){
   if(running||document.visibilityState==='hidden')return;running=true;
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),45000);
   try{
    const snapshot=await fetchQosSnapshot(abort.signal);if(stop)return;
    const unique=new Map<string,typeof snapshot.records[number]>();
    for(const r of snapshot.records){const p=unique.get(r.id);if(!p||r.updated_at>=p.updated_at)unique.set(r.id,r)}
    const good:Record<string,number>={};
    for(const r of unique.values()){const workshop=qosDepartments[r.department];if(!workshop)continue;const k=workshop+'|'+r.date;good[k]=(good[k]||0)+r.good_qty}
    setState({good,snapshot,at:snapshot.at,error:'',loading:false});
   }catch(e){if(!stop)setState(s=>({...s,loading:false,error:abort.signal.aborted?'Lecture QOS trop longue.':e instanceof Error?e.message:String(e)}))}
   finally{clearTimeout(timer);running=false}
  }
  void load();const interval=setInterval(()=>void load(),60000);
  return()=>{stop=true;clearInterval(interval)};
 },[]);
 return state;
}
