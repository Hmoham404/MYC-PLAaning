import {createClient} from '@supabase/supabase-js';
import {readFile} from 'node:fs/promises';
const {SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,MYC_AUTH_USER_ID,MYC_ORGANIZATION_ID,MYC_INITIAL_DATA_FILE}=process.env;
if(!SUPABASE_URL||!SUPABASE_SERVICE_ROLE_KEY||!MYC_AUTH_USER_ID)throw Error('Variables requises : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MYC_AUTH_USER_ID');
const admin=createClient(SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const seed=JSON.parse(await readFile(new URL('../src/seed.json',import.meta.url),'utf8'));
let data={products:[],operations:[],orders:[],actuals:[],receipts:[],overrides:[],settings:{...seed.settings,start:new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tunis',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}};
if(MYC_INITIAL_DATA_FILE)data=JSON.parse(await readFile(MYC_INITIAL_DATA_FILE,'utf8'));
let org=MYC_ORGANIZATION_ID;
if(!org){const {data:organization,error}=await admin.from('plany_organizations').insert({name:'MYC Beauty Innovation Tunisia'}).select('id').single();if(error)throw error;org=organization.id;}
const {error:profileError}=await admin.from('plany_profiles').upsert({id:MYC_AUTH_USER_ID,organization_id:org,role:'direction'});if(profileError)throw profileError;
const {error:stateError}=await admin.from('plany_planning_state').insert({organization_id:org,payload:{data,baseline:structuredClone(data),versions:[],scenarios:[]}});if(stateError)throw stateError;
console.log('Organisation initialisée : '+org+'. Aucun secret affiché.');
