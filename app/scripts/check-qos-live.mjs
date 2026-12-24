import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true},appType:'custom'});
try{
 const {fetchQosSnapshot,defaultQosMapping,aggregateActuals}=await server.ssrLoadModule('/src/qosActuals.ts');
 const snapshot=await fetchQosSnapshot(AbortSignal.timeout(30000));
 const mapping=defaultQosMapping(snapshot.articles),days=aggregateActuals(snapshot.records,mapping);
 assert.ok(snapshot.articles.length>0);assert.ok(snapshot.records.length>0);
 console.log(`Lecture QOS réelle validée : ${snapshot.records.length} relevés, ${snapshot.articles.length} articles, ${Object.values(mapping).filter(Boolean).length} correspondances exactes, ${days.size} journées de processus. Aucun enregistrement QOS modifié.`);
}finally{await server.close()}
