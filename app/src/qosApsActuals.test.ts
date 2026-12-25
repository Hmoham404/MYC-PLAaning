// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {qosApsActuals,type QosSnapshot} from './qosActuals';
import {restore} from './AutoPlanner';
import {fresh} from './persistence';
import {plan} from './engine';

const record=(id:string,article:string,date:string,good:number,shift='Matin')=>({id,date,department:'injection',article_id:article,press_id:'p',shift,good_qty:good,startup_rejects:5,production_rejects:3,blocked_qty:0,updated_at:'2026-12-24T10:00:00Z'});
it('transforme le réalisé QOS en réalisés du planning et recalcule le plan',()=>{
 localStorage.clear();const data=restore(fresh(),true).data;
 const snapshot:QosSnapshot={at:'now',articles:[{id:'a1',code:'2.1.30171',name:'Cover injecté KIKO',department:'injection'},{id:'a2',code:'2.1.30172',name:'Base injectée KIKO',department:'injection'},{id:'x',code:'11600CO',name:'Belotti',department:'metallization'}],
  records:[record('r1','a1','2026-12-23',10000),record('r2','a1','2026-12-23',6655,'Nuit'),record('r2','a1','2026-12-23',6655,'Nuit'),record('r3','a2','2026-12-23',17901),record('r4','x','2026-12-23',999),record('r5','a1','2026-12-30',500)]};
 const list=qosApsActuals(snapshot,data.operations,data.settings.start,'2026-12-24');
 expect(list.map(a=>[a.operation,a.date,a.good,a.rejects,a.source])).toEqual([['k-base','2026-12-23',17901,8,'qos'],['k-cover','2026-12-23',16655,16,'qos']]);
 const next={...data,actuals:[...data.actuals,...list]};
 const p=plan(next);
 expect(p.cells['k-cover|2026-12-23'].actual).toBe(16655);
 expect(p.cells['k-base|2026-12-23'].actual).toBe(17901);
 expect(p.cells['k-cover|2026-12-24'].planned).toBeGreaterThanOrEqual(0);
});
