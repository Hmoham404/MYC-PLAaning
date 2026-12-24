import {useEffect,useMemo,useState} from 'react';
import type {Data,Plan} from './model';
import {calculatePlanning,emptyCoverage,type PlanningCalculation} from './planningCalculation';

export function usePlanningCalculation(data:Data,fallback:Plan){
 const [background]=useState(()=>typeof Worker!=='undefined');
 const [completed,setCompleted]=useState<{input:Data|null;result:PlanningCalculation}>(()=>({input:null,result:{plan:fallback,coverage:emptyCoverage(),error:''}}));
 // Environments without browser workers retain the same deterministic calculation.
 const synchronous=useMemo(()=>background?null:calculatePlanning(data),[data,background]);
 useEffect(()=>{
  if(!background)return;
  let active=true,worker:Worker|undefined;
  const finish=(result:PlanningCalculation)=>{if(active){setCompleted({input:data,result});worker?.terminate()}};
  try{
   worker=new Worker(new URL('./planning.worker.ts',import.meta.url),{type:'module'});
   worker.onmessage=(event:MessageEvent<PlanningCalculation>)=>finish(event.data);
   worker.onerror=event=>{event.preventDefault();finish({plan:null,coverage:emptyCoverage(),error:'Le calcul a échoué. Modifiez une valeur pour réessayer ou rechargez la page.'})};
   worker.onmessageerror=()=>finish({plan:null,coverage:emptyCoverage(),error:'Le résultat du calcul n’a pas pu être chargé. Rechargez la page.'});
   worker.postMessage(data);
  }catch(error){finish({plan:null,coverage:emptyCoverage(),error:error instanceof Error?error.message:String(error)})}
  // Cancel outdated calculations rather than queueing work behind old edits.
  return ()=>{active=false;worker?.terminate()};
 },[data,background]);
 const pending=background&&completed.input!==data,result=synchronous||completed.result;
 return {...result,error:pending?'':result.error,pending};
}
