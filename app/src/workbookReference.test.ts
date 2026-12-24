// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {applyWorkbookReference,resetToWorkbookSchedule,workbookReferenceRevision} from './workbookReference';
import {restore} from './AutoPlanner';
import {params,plan} from './engine';
import {restoreOriginalOrders} from './workbookOrders';
import {fresh} from './persistence';

it('reprend la V2 dans le planning courant une seule fois, avec postes et cadences datés',()=>{
 localStorage.clear();const before=fresh(),data=restore(before,true).data;
 const operation=(id:string)=>data.operations.find((o:any)=>o.id===id)!;
 expect(data.workbookImportRevision).toBe(workbookReferenceRevision);
 expect(operation('k-cover').initial).toBe(88000);
 expect(operation('k-weld').initial).toBe(120000);
 expect(operation('k-print').initial).toBe(10000);
 expect(operation('k-meta-cover').initial).toBe(50000);
 expect(data.orders.find((o:any)=>o.sourceCell==='AE4')).toMatchObject({quantity:75000,etd:'2027-01-05'});
 expect(params(data,operation('k-cover'),'2026-12-22')).toMatchObject({shifts:3,quantityPerShift:4800});
 expect(params(data,operation('k-meta-cover'),'2026-12-22')).toMatchObject({shifts:1,quantityPerShift:38000,operators:26});
 expect(params(data,operation('k-cover'),'2026-12-26').workSaturday).toBe(true);
 expect(params(data,operation('k-meta-cover'),'2027-01-23')).toMatchObject({shifts:1,hours:3.75,quantityPerShift:19000});
 expect(params(data,operation('k-assembly'),'2026-12-28').closed).toBe(true);
 expect(plan(data).workforce['2026-12-28'].used).toBe(0);
 expect(applyWorkbookReference(data)).toBe(data);
 expect(before.overrides).toHaveLength(0);
});

it('conserve les commandes manuelles et les réalisés lors du passage V1 vers V2',()=>{
 const data=fresh();data.orderImportRevision='workbook-orders-2026-12-19';
 data.orders.push({id:'CLIENT-AJOUTE',product:'kiko',quantity:7000,etd:'2027-04-20',priority:3,margin:7,delivered:0});
 data.actuals.push({id:'real',operation:'k-assembly',date:'2026-12-22',machine:'ASS-K',shift:1,good:9000,rejects:0,source:'manual'});
 const next=applyWorkbookReference(restoreOriginalOrders(data));
 expect(next.orders.find(o=>o.id==='CLIENT-AJOUTE')).toBeTruthy();
 expect(next.actuals).toBe(data.actuals);
 expect(next.orders.filter(o=>o.sourceCell)).toHaveLength(19);
 expect(next.orders.filter(o=>o.sourceCell).reduce((n,o)=>n+o.quantity,0)).toBe(1940000);
});

it('reprend exactement les équipes du fichier après des réglages manuels (postes fixes, cible)',()=>{
 localStorage.clear();const data=restore(fresh(),true).data;
 data.overrides.push({operation:'k-print',from:'2026-12-22',to:'2026-12-26',shifts:3,fixedShifts:true},{operation:'k-assembly',from:'2026-12-22',to:'2026-12-26',shifts:3,fixedShifts:true});
 data.settings.workforceTarget={min:50,max:90};data.settings.weeklyStaffing=true;
 expect(params(data,data.operations.find((o:any)=>o.id==='k-print')!,'2026-12-23').shifts).toBe(3);
 const next=resetToWorkbookSchedule(data);
 for(const [id,shifts] of [['k-print',1],['k-assembly',1],['k-cover',3],['k-meta-cover',1]] as const)expect(params(next,next.operations.find((o:any)=>o.id===id)!,'2026-12-23').shifts).toBe(shifts);
 expect(next.settings.workforceTarget).toBeUndefined();expect(next.orders).toBe(data.orders);expect(next.actuals).toBe(data.actuals);
 expect(resetToWorkbookSchedule(next).overrides).toEqual(next.overrides);
 const p=plan(next);expect(p.cells['k-print|2026-12-23'].shifts).toBe(1);expect(p.cells['k-assembly|2026-12-23'].shifts).toBe(1);
});
