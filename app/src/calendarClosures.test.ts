import {it,expect} from 'vitest';
import {closureKey,closureRules} from './calendarClosures';
import {plan,key} from './engine';
import type {Data} from './model';
const fixture=():Data=>({products:[{id:'p',name:'KIKO',customer:'KIKO',reference:'REF',finished:'finished'}],operations:[{id:'a',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['ASS-1'],capacity:100,operators:1,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0}],orders:[{id:'BC-1',product:'p',quantity:500,etd:'2027-01-08',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:10,available:3,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{},dispatch:'earliest'},overrides:[],actuals:[],receipts:[]});
it('ferme une date et décale la fin sans perdre les quantités ni les règles des autres jours',()=>{
 const data=fixture();const rules=closureRules(data,'2027-01-05','2027-01-05','Jour férié','factory','holiday');
 const result=plan({...data,overrides:rules});expect(result.cells[key('a','2027-01-05')].planned).toBe(0);expect(result.cells[key('a','2027-01-06')].planned).toBe(100);expect(result.orders[0]).toMatchObject({finish:'2027-01-11',remaining:0});
 expect(closureKey(rules[0])).toBe('holiday');expect(plan(data).orders[0].finish).toBe('2027-01-08');expect(data.overrides).toHaveLength(0);
});
it('limite les congés au processus choisi et rejette des dates hors horizon',()=>{
 const data=fixture();data.operations.push({...data.operations[0],id:'b',output:'other',machines:['ASS-2']});
 const rules=closureRules(data,'2027-01-04','2027-01-06','Congé collectif','b','leave');expect(rules[0]).toMatchObject({operation:'b',closed:true,calendarLabel:'Congé collectif'});expect(plan({...data,overrides:rules}).cells[key('a','2027-01-04')].planned).toBe(100);
 expect(()=>closureRules(data,'2027-01-03','2027-01-04','Jour férié','factory','bad')).toThrow();expect(()=>closureRules(data,'2027-01-05','2027-01-04','Jour férié','factory','bad')).toThrow();
});
