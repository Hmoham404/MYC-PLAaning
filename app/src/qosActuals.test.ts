import {afterEach,expect,it,vi} from 'vitest';
import raw from './workbook-source.json';
import {calculateWorkbook,type WorkbookSource} from './workbookEngine';
import {actualForecast,aggregateActuals,defaultQosMapping,actualStatus,comparisonGoal,fetchQosSnapshot,type QosRecord} from './qosActuals';
const source=raw as WorkbookSource;
const row=(id:string,article='cover',good=5000):QosRecord=>({id,article_id:article,department:'injection',press_id:'machine',shift:'Matin',date:'2026-12-22',good_qty:good,startup_rejects:2,production_rejects:3,blocked_qty:4,updated_at:'2026-12-22T10:00:00Z'});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()});
it('associe les références exactes par atelier et laisse les bases/insert injectés hors périmètre',()=>{
 const mapping=defaultQosMapping([{id:'cover',code:'2.1.30171',name:'Cover',department:'injection'},{id:'base',code:'2.1.30172',name:'Base',department:'injection'},{id:'metal',code:'2.3.30156',name:'Cover',department:'metallization'},{id:'assembly',code:'2.3.30156',name:'Cover',department:'assembly'}]);
 expect(mapping).toEqual({cover:'ki',base:'',metal:'kmc',assembly:''});
});
it('additionne machines/postes sans compter les rebuts, bloque les doublons et reprend les corrections',()=>{
 const rows=[row('a'),row('b','cover',2000),row('a','cover',4000),{...row('a','cover',6000),updated_at:'2026-12-22T12:00:00Z'},row('base','base',99000)];
 const day=aggregateActuals(rows,{cover:'ki'}).get('ki:2026-12-22')!;
 expect(day).toMatchObject({good:8000,rejects:10,blocked:8,count:2});
 expect(aggregateActuals(rows,{cover:'ki'}).size).toBe(1);
});
it('actualise les entrées et consommations, conserve objectif et MOD, propage le stock aux jours suivants',()=>{
 const days=aggregateActuals([row('a'),row('b','assembly',8000)],{cover:'ki',assembly:'ka'});
 const overrides=actualForecast(source,{},days,'2026-12-22'),r=calculateWorkbook(source,overrides);
 expect(r.values.Q12).toBe(55000); // 132000 + 5000 conformes - 30000 métal
 expect(r.values.Q13).toBe(134400); // soudure distincte : inchangée
 expect(r.values.Q7).toBe(68000); // 60000 + 8000 assemblés
 expect(r.values.Q23).toBe(80000); // 30000 + 30000 métal - 8000 consommés
 expect(r.values.Q17).toBe(15000); // 10000 + 13000 sérigraphiés - 8000 consommés
 expect(r.values.R7).toBe(77000);expect(r.values.R12).toBe(31400);
 expect(r.values.Q6).toBe(1);expect(r.values.Q9).toBe(14400);expect(r.values.Q63).toBe(9);
 expect(comparisonGoal(source,calculateWorkbook(source),'ka','2026-12-22')).toBe(9000);
 expect(comparisonGoal(source,calculateWorkbook(source),'ka','2026-12-19')).toBeNull();
 expect(calculateWorkbook(source).values.Q7).toBe(69000);
});
it('ne remplace pas un jour non clôturé et ne transforme jamais absence de relevé en zéro',()=>{
 const days=aggregateActuals([row('a','cover',0)],{cover:'ki'});
 expect(actualForecast(source,{},days,'2026-12-21')).toEqual({});
 expect(calculateWorkbook(source,actualForecast(source,{},days,'2026-12-22')).values.Q12).toBe(50000);
 expect(actualStatus(9600,undefined,true)).toBe('Non renseigné');
 expect(actualStatus(9600,days.get('ki:2026-12-22'),false)).toBe('En cours');
 expect(actualStatus(9600,days.get('ki:2026-12-22'),true)).toBe('Sous objectif');
});
it('gère objectif atteint, surproduction et absence d’objectif sans division par zéro',()=>{
 const a=aggregateActuals([row('a','cover',10000)],{cover:'ki'}).get('ki:2026-12-22')!;
 expect(actualStatus(9600,a,true)).toBe('Atteint');expect(actualStatus(0,a,true)).toBe('Hors objectif');
 expect(()=>aggregateActuals([row('a','cover',-1)],{cover:'ki'})).toThrow();
});
it('lit en GET avec pagination, normalise les bloquées nulles et rejette une réponse partielle en erreur',async()=>{
 vi.stubEnv('VITE_QOS_URL','https://example.supabase.co');vi.stubEnv('VITE_QOS_PUBLIC_KEY','public-test');
 const fetch=vi.fn(async(url:string)=>new Response(JSON.stringify(url.includes('/articles')?[{id:'cover',code:'x',name:'x',department:'injection'}]:[{...row('a'),blocked_qty:null}])));
 vi.stubGlobal('fetch',fetch);const result=await fetchQosSnapshot();expect(result.records[0].blocked_qty).toBe(0);expect(fetch).toHaveBeenCalledTimes(2);
 for(const [,options] of fetch.mock.calls as unknown as [string,RequestInit][]){expect(options.method).toBeUndefined();expect(options.redirect).toBe('error')}
 vi.stubGlobal('fetch',vi.fn(async()=>new Response('',{status:403})));await expect(fetchQosSnapshot()).rejects.toThrow('HTTP 403');
});
it('charge les pages suivantes avant de publier le snapshot complet',async()=>{
 vi.stubEnv('VITE_QOS_URL','https://example.supabase.co');vi.stubEnv('VITE_QOS_PUBLIC_KEY','public-test');
 const fetch=vi.fn(async(url:string)=>new Response(JSON.stringify(url.includes('/articles')?[]:url.includes('id=gt.')?[row('last')]:Array.from({length:1000},(_,i)=>row(String(i).padStart(4,'0'))))));
 vi.stubGlobal('fetch',fetch);const result=await fetchQosSnapshot();expect(result.records).toHaveLength(1001);expect(fetch.mock.calls.some(([url])=>url.includes('id=gt.0999'))).toBe(true);
});
