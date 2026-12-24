import {it,expect} from 'vitest';
import {plan,key} from './engine';
import {applyRequestedWorkforceTarget} from './workforceTarget';
import type {Data,Operation} from './model';
const operation=(id='a',operators=88):Operation=>({id,product:id,name:id,department:id,output:id,inputs:[],machines:[id],capacity:100,operators,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0});
const fixture=():Data=>({products:[{id:'a',name:'a',customer:'a',reference:'a',finished:'a'}],operations:[operation()],orders:[{id:'C1',product:'a',quantity:100,etd:'2027-01-08',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:7,available:100,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{},workforceTarget:{min:87,max:92}},overrides:[],actuals:[],receipts:[]});
it('avance un besoin futur pour mobiliser 88 personnes et conserve des zéros après la fin de la commande',()=>{
 const data=fixture(),result=plan(data);expect(result.workforce['2027-01-04']).toMatchObject({used:88,available:92,open:true,targetGap:0});expect(result.orders[0]).toMatchObject({finish:'2027-01-04',remaining:0});
 expect(result.cells[key('a','2027-01-05')].planned).toBe(0);expect(result.workforce['2027-01-05']).toMatchObject({used:0,open:true,targetGap:87});expect(result.workforce['2027-01-09']).toMatchObject({used:0,open:false,targetGap:0});
 expect(Object.values(result.cells).reduce((n,c)=>n+c.planned,0)).toBe(100);
 const original=plan({...data,settings:{...data.settings,workforceTarget:undefined}});expect(original.orders[0].finish).toBe('2027-01-08');
});
it('plafonne à 92 avec support et absence inclus',()=>{
 const data=fixture();data.operations=[{...operation('a',26),shifts:3}];data.orders[0].quantity=300;data.settings.support=5;data.settings.absence=.1;data.settings.absenceMethod='excel';
 const result=plan(data);expect(result.workforce['2027-01-04'].used).toBe(92);expect(result.cells[key('a','2027-01-04')].shifts).toBe(3);expect(Object.values(result.workforce).every(w=>w.used<=92)).toBe(true);
});
it('combine les processus qui tiennent dans le plafond sans dépasser les machines et les effectifs',()=>{
 const data=fixture();data.operations=[operation('a',60),operation('b',40),operation('c',27)];data.products=data.operations.map(op=>({id:op.id,name:op.id,customer:op.id,reference:op.id,finished:op.id}));data.orders=data.operations.map((op,i)=>({id:op.id,product:op.id,quantity:100,etd:'2027-01-04',priority:5-i,margin:0,delivered:0}));
 const result=plan(data);expect(result.workforce['2027-01-04'].used).toBe(87);expect(result.cells[key('b','2027-01-04')].planned).toBe(0);expect(result.orders.every(o=>o.remaining===0)).toBe(true);
});
it('signale le manque et conserve les fermetures quand la disponibilité réelle est inférieure au minimum',()=>{
 const data=fixture();data.settings.available=86;data.operations[0].operators=86;data.overrides=[{from:'2027-01-05',to:'2027-01-05',closed:true}];
 const result=plan(data);expect(result.workforce['2027-01-04']).toMatchObject({used:86,available:86,targetGap:1});expect(result.workforce['2027-01-05']).toMatchObject({open:false,targetGap:0,used:0});expect(result.alerts.some(a=>a.message.includes('Cible d’effectif 87–92'))).toBe(true);
});
it('ne contourne pas les transferts ni le stock disponible pour atteindre le minimum',()=>{
 const data=fixture();data.operations=[{...operation('raw',1),product:'a',output:'raw'},{...operation(),inputs:[{item:'raw',quantity:1}]}];
 const result=plan(data);expect(result.cells[key('a','2027-01-04')].planned).toBe(0);expect(result.cells[key('a','2027-01-05')].planned).toBe(100);expect(Object.values(result.cells).every(c=>c.stock>=0)).toBe(true);
});
it('active la demande une seule fois et conserve sa désactivation ultérieure',()=>{
 const data=fixture();delete data.settings.workforceTarget;const first=applyRequestedWorkforceTarget(data);expect(first.settings.workforceTarget).toEqual({min:87,max:92});expect(first.settings.available).toBe(100);
 const disabled={...first,settings:{...first.settings,workforceTarget:undefined}};expect(applyRequestedWorkforceTarget(disabled)).toBe(disabled);expect(()=>plan({...first,settings:{...first.settings,workforceTarget:{min:93,max:92}}})).toThrow();
});
