import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {Worker} from 'node:worker_threads';

// Run the browser worker bundle in a separate thread with the Web Worker port
// adapted to Node. This verifies the built entry point and structured cloning.
const assets=new URL('../dist/assets/',import.meta.url);
const entry=(await readdir(assets)).find(name=>/^planning\.worker-.*\.js$/.test(name));
assert.ok(entry,'Build the app before checking the planning worker');
const data=JSON.parse(await readFile(new URL('../src/seed.json',import.meta.url),'utf8'));
data.settings.days=14;
data.settings.weeklyStaffing=true;
const lastDate=new Date(data.settings.start+'T12:00:00Z');lastDate.setUTCDate(lastDate.getUTCDate()+13);
data.overrides.push({from:data.settings.start,to:lastDate.toISOString().slice(0,10),workRegime:{days:6}});
const worker=new Worker(`
 const {parentPort}=require('node:worker_threads');
 globalThis.self={postMessage:data=>parentPort.postMessage(data)};
 parentPort.on('message',data=>self.onmessage({data}));
 import(${JSON.stringify(new URL(entry,assets).href)}).then(()=>parentPort.postMessage({ready:true}));
`,{eval:true});
try{
 const result=await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('Planning worker timed out')),20000);
  worker.on('error',error=>{clearTimeout(timeout);reject(error)});
  worker.on('message',message=>{if(message.ready)worker.postMessage(data);else{clearTimeout(timeout);resolve(message)}});
 });
 assert.equal(result.error,'');
 assert.equal(result.plan.dates.length,14);
 assert.equal(result.plan.dates[0],data.settings.start);
 for(const date of result.plan.dates)if(new Date(date+'T12:00:00Z').getUTCDay()===0)assert.equal(result.plan.workforce[date].open,false);
 assert.ok(result.coverage&&Array.isArray(result.coverage.materials));
 console.log('Worker de calcul : bundle exécuté dans un fil séparé, planning et couverture matières reçus.');
}finally{await worker.terminate()}
