import {it,expect} from 'vitest';
import {generateAutoPlan,parseClientOrders,autoPlanRows,appendClientOrder,initialFinishedReservations} from './autoPlanning';
import {plan} from './engine';
import type {Data,Operation} from './model';
const op=(patch:Partial<Operation>={}):Operation=>({id:'assembly',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['ASS-1'],capacity:100,operators:2,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0,...patch});
const fixture=():Data=>({products:[{id:'p',name:'KIKO',customer:'KIKO',reference:'KIKO-REF',finished:'finished'}],operations:[op()],orders:[{id:'BC-1',product:'p',quantity:500,etd:'2027-01-06',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:14,available:4,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{}},overrides:[],actuals:[],receipts:[]});
it('ajoute une nouvelle commande et ne réserve le stock initial qu’une seule fois',()=>{
 const data=fixture();data.operations[0].initial=300;data.orders[0].quantity=200;
 const next=appendClientOrder(data,{id:'BC-2',product:'p',quantity:200,etd:'2027-01-07',priority:3,margin:0,delivered:0});
 expect(data.orders).toHaveLength(1);expect(initialFinishedReservations(next)).toEqual({'BC-1':200,'BC-2':100});
 const best=generateAutoPlan(next,{maxShifts:2,allowSaturday:false})[0];
 expect(best.plan.orders.every(o=>o.remaining===0)).toBe(true);expect(best.plan.assignments!.reduce((n,a)=>n+a.quantity,0)).toBe(100);expect(best.plan.assignments!.every(a=>a.order==='BC-2')).toBe(true);
 expect(()=>appendClientOrder(next,next.orders[1])).toThrow('unique');
});
it('génère des scénarios et récupère une échéance par une seconde équipe sans toucher à la source',()=>{
 const data=fixture(),before=JSON.stringify(data);const result=generateAutoPlan(data,{maxShifts:2,allowSaturday:false});
 expect(result).toHaveLength(6);expect(result[0].covered).toBe(1);expect(result[0].uncovered).toBe(0);expect(result[0].plan.orders[0].late).toBeLessThanOrEqual(0);expect(JSON.stringify(data)).toBe(before);
 expect(result.every(c=>Object.values(c.plan.workforce).every(w=>w.used<=w.available))).toBe(true);
 expect(plan(result[0].data)).toEqual(result[0].plan); // adoption reproduces chosen dispatch
});
it('garde un objectif impossible visible et ne crée ni MOD ni stocks',()=>{
 const d=fixture();d.settings.available=0;const candidates=generateAutoPlan(d,{maxShifts:3,allowSaturday:true});
 expect(candidates.every(c=>c.uncovered===500&&c.covered===0)).toBe(true);
 expect(candidates.every(c=>Object.values(c.plan.cells).every(cell=>cell.quantity===0))).toBe(true);
});
it('ne réouvre pas une fermeture et ne transforme pas un magasin sans réception en production',()=>{
 const d=fixture();d.operations=[op({id:'store',output:'raw',shifts:0,operators:0}),op({inputs:[{item:'raw',quantity:1}]})];
 d.overrides=[{from:'2027-01-04',to:'2027-01-17',closed:true}];
 const result=generateAutoPlan(d,{maxShifts:3,allowSaturday:true});expect(result.every(c=>c.uncovered===500)).toBe(true);
 expect(result.every(c=>c.data.overrides.every(v=>v.operation!=='store'))).toBe(true);
});
it('respecte les composants, le transfert et la ressource partagée entre produits',()=>{
 const d=fixture();d.operations=[op({id:'raw',output:'raw',operators:1,transfer:2}),op({inputs:[{item:'raw',quantity:1}],machines:['ASS-2'],operators:1})];d.orders[0].etd='2027-01-15';
 const best=generateAutoPlan(d,{maxShifts:2,allowSaturday:false})[0];expect(best.uncovered).toBe(0);
 const rawFirst=Object.values(best.plan.cells).filter(c=>c.operation==='raw'&&c.quantity>0).map(c=>c.date).sort()[0];
 const finalFirst=Object.values(best.plan.cells).filter(c=>c.operation==='assembly'&&c.quantity>0).map(c=>c.date).sort()[0];
 expect(Date.parse(finalFirst)-Date.parse(rawFirst)).toBeGreaterThanOrEqual(2*86400000);
 expect(autoPlanRows(best).some(r=>r.Ressources.includes('ASS-2'))).toBe(true);
});
it('colle les commandes connues, conserve la priorité et refuse les doublons ou données invalides',()=>{
 const d=fixture();const rows=parseClientOrders('BC-2;KIKO;200;2027-01-10;5;2\nBC-3;p;300;2027-01-12',d);
 expect(rows[0]).toMatchObject({id:'BC-2',quantity:200,priority:5,margin:2});expect(rows[1].margin).toBe(7);
 expect(()=>parseClientOrders('BC-1;KIKO;200;2027-01-10',d)).toThrow();expect(()=>parseClientOrders('BC-2;KIKO;200;2027-02-30',d)).toThrow();expect(()=>parseClientOrders('BC-2;INCONNU;200;2027-01-10',d)).toThrow();
 d.orders[0].quantity=Infinity;expect(()=>generateAutoPlan(d,{maxShifts:3,allowSaturday:false})).toThrow();
});
