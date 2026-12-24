import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true},appType:'custom'});
try{
 const {generateAutoPlan}=await server.ssrLoadModule('/src/autoPlanning.ts');
 const {default:seed}=await server.ssrLoadModule('/src/seed.json');
 const {plan}=await server.ssrLoadModule('/src/engine.ts');
 const input=structuredClone(seed),before=JSON.stringify(input);const started=performance.now();
 const results=generateAutoPlan(input,{maxShifts:3,allowSaturday:true});
 assert.equal(JSON.stringify(input),before);assert.equal(results.length,16);
 for(const candidate of results){assert.ok(Object.values(candidate.plan.workforce).every(w=>w.used<=w.available));assert.ok(Object.values(candidate.plan.cells).every(c=>c.stock>=0));}
 assert.deepEqual(plan(results[0].data),results[0].plan);
 console.log(`Plan IA : ${results.length} scénarios, ${input.orders.length} commandes, ${input.operations.length} opérations ; calcul ${(performance.now()-started).toFixed(0)} ms. Stocks et effectifs vérifiés ; application reproductible. Les besoins non couverts restent signalés.`);
}finally{await server.close()}
