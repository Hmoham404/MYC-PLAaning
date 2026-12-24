// Deno / Supabase Edge Function. No guessed QOS tables or endpoints.
import {createClient} from 'npm:@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 try{
  if(req.method!=='POST')return response({message:'POST requis'},405);
  const endpoint=Deno.env.get('QOS_READONLY_URL');
  if(!endpoint)return response({status:'waiting',message:'API QOS non configurée'},503);
  const url=new URL(endpoint);if(url.protocol!=='https:')throw Error('Une API HTTPS est requise');
  const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const auth=req.headers.get('Authorization')?.replace(/^Bearer /,'');
  let org:string|undefined;const cronSecret=Deno.env.get('QOS_CRON_SECRET');
  if(cronSecret&&auth===cronSecret){org=Deno.env.get('QOS_CRON_ORGANIZATION_ID')}
  else{const {data:{user},error}=await admin.auth.getUser(auth);
  if(error||!user)return response({message:'Authentification requise'},401);
  const {data:profile}=await admin.from('plany_profiles').select('organization_id,role').eq('id',user.id).single();
  if(!profile||!['it','direction','planification'].includes(profile.role))return response({message:'Accès refusé'},403);org=profile.organization_id;}
  if(!org)return response({message:'Organisation non configurée'},403);
  const res=await fetch(url,{method:'GET',headers:{Authorization:`Bearer ${Deno.env.get('QOS_READONLY_TOKEN')||''}`,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!res.ok)throw Error(`QOS indisponible (${res.status})`);
  const records=await res.json();
  if(!Array.isArray(records)||records.length>10000)throw Error('Liste de relevés normalisés attendue (10 000 maximum)');
  const {data:state}=await admin.from('plany_planning_state').select('payload').eq('organization_id',org).single();
  const operationIds=new Set(state?.payload?.data?.operations?.map((o:any)=>o.id)||[]);
  const rows=records.map((r:any)=>{
   if(!r.id||!operationIds.has(r.operation)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isInteger(r.good)||r.good<0||!Number.isInteger(r.rejects)||r.rejects<0||![1,2,3].includes(r.shift)||!r.machine)throw Error('Relevé invalide ou correspondance manquante');
   return {id:String(r.id),operation:r.operation,date:r.date,machine:r.machine,shift:r.shift,good:r.good,rejects:r.rejects,source:'QOS API'};
  });
  const {data:count,error:err}=await admin.rpc('plany_ingest_qos',{p_org:org,p_rows:rows});if(err)throw err;
  return response({status:rows.length?'synchronized':'waiting',count,at:new Date().toISOString(),message:rows.length?undefined:'Aucune donnée reçue'});
 }catch(err){return response({status:'error',message:err instanceof Error?err.message:'Erreur de synchronisation'},502)}
});
