// @vitest-environment jsdom
import {afterEach,it,expect} from 'vitest';
import {fresh,loadLocal,localKey,saveLocal} from './persistence';
import {plan} from './engine';
import {applyMrpReference} from './mrpReference';
import {importRequestedWorkbook,isWorkbookSnapshot,requestedWorkbookRevision} from './workbookSnapshot';
import {restore} from './AutoPlanner';
import source from './workbook-source.json';

afterEach(()=>localStorage.clear());
it('importe les commandes, stocks, demi-postes et effectifs du fichier sans optimisation',()=>{
 const old=applyMrpReference(fresh());old.settings.weeklyStaffing=true;old.settings.workforceTarget={min:90,max:92};old.operations.find(op=>op.id==='k-cover')!.initial=502;
 old.orders.push({...old.orders[0],id:'TEST'});old.overrides.push({from:'2026-12-22',to:'2026-12-22',closed:true});
 old.mrp!.materials[0].onHand=123;old.actuals=[{id:'actual',operation:'k-cover',date:'2026-12-22',good:12,rejects:0,shift:1,machine:'P-COVER',source:'manual'}];
 const data=importRequestedWorkbook(old),result=plan(data);
 expect(data.orders).toHaveLength(19);expect(data.orders.reduce((n,o)=>n+o.quantity,0)).toBe(1940000);expect(data.orders.some(o=>o.id==='TEST')).toBe(false);
 expect(data.operations.find(op=>op.id==='k-cover')!.initial).toBe(88000);expect(data.operations.find(op=>op.id==='k-assembly')!.initial).toBe(60000);
 expect(data.settings.workforceTarget).toBeUndefined();expect(data.settings.weeklyStaffing).toBe(false);expect(result.dates.at(-1)).toBe('2027-05-16');
 expect(result.cells['k-cover|2026-12-22']).toMatchObject({shifts:3,quantity:14400,stock:64400});
 expect(result.cells['k-assembly|2026-12-21']).toMatchObject({quantity:0,stock:60000});
 expect(result.cells['k-meta-cover|2027-01-23']).toMatchObject({shifts:.5,quantity:19000});
 expect(result.workforce['2026-12-22'].used).toBe(71.5);
 expect(Object.values(result.cells).some(cell=>cell.stock<0)).toBe(true);
 expect(data.actuals).toEqual(old.actuals);expect(data.mrp!.materials[0].onHand).toBe(123);expect(old.operations.find(op=>op.id==='k-cover')!.initial).toBe(502);
 expect(data.operations.filter(op=>op.id.startsWith('a-file-meta-'))).toHaveLength(2);
 expect(data.products.find(p=>p.id==='aroma')!.routingConfirmed).toBe(false);
 expect(data.orders.filter(o=>o.product==='belotti')).toHaveLength(3);
 expect(importRequestedWorkbook(data)).toBe(data);
});
it('sauvegarde avant remplacement et ne réimporte plus au rechargement après une modification',()=>{
 const before=fresh();before.operations[0].initial=502;const previous={data:before,baseline:structuredClone(before),versions:[],scenarios:[]};localStorage.setItem(localKey,JSON.stringify(previous));
 const state=loadLocal();expect(state.data.requestedWorkbookRevision).toBe(requestedWorkbookRevision);expect(state.versions).toHaveLength(1);expect(isWorkbookSnapshot(state.data)).toBe(true);
 expect(JSON.parse(localStorage.getItem('myc-before-exact-workbook-'+requestedWorkbookRevision)!).data.operations[0].initial).toBe(502);
 expect(state.baseline).toEqual(previous.baseline);const imported=JSON.stringify(plan(state.versions[0].data));
 state.data.operations[0].initial=90000;expect(isWorkbookSnapshot(state.data)).toBe(false);saveLocal(state.data,state.baseline,state.versions,state.scenarios);
 const reloaded=loadLocal();expect(reloaded.data.operations[0].initial).toBe(90000);expect(reloaded.versions).toHaveLength(1);
 expect(restore(reloaded.data,true).data.operations[0].initial).toBe(90000);
 expect(JSON.stringify(plan(reloaded.versions[0].data))).toBe(imported);
 expect(state.versions[0].data.workbookSnapshot!.revision).toBe(source.id);
});
