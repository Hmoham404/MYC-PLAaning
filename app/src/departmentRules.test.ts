import {it,expect} from 'vitest';
import {departmentRules,commonDepartmentParameter} from './departmentRules';
import {plan,params,key,capacityPerShift} from './engine';
import type {Data} from './model';
const fixture=():Data=>({products:[{id:'k',name:'KIKO',reference:'K',customer:'K',finished:'k-finished'},{id:'a',name:'AROMA',reference:'A',customer:'A',finished:'a-finished'}],operations:[{id:'inj-k',product:'k',name:'Injection KIKO',department:'Injection',output:'k-finished',inputs:[],machines:['K'],capacity:100,operators:1,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0},{id:'inj-a',product:'a',name:'Injection AROMA',department:'Injection',output:'a-finished',inputs:[],machines:['A'],capacity:200,operators:2,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0},{id:'meta',product:'k',name:'Métallisation',department:'Métallisation',output:'meta',inputs:[],machines:['M'],capacity:300,operators:3,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0}],orders:[{id:'K1',product:'k',quantity:1000,etd:'2027-01-15',priority:3,margin:0,delivered:0},{id:'A1',product:'a',quantity:1000,etd:'2027-01-15',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:14,available:90,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{},dispatch:'earliest'},overrides:[],actuals:[],receipts:[]});
it('applique les trois paramètres à tout le département, conserve les autres départements et les autres semaines',()=>{
 const data=fixture(),rules=departmentRules(data,'Injection','2027-01-04','2027-01-10',{shifts:3,operators:4,quantityPerShift:250});
 expect(rules.map(r=>r.operation)).toEqual(['inj-k','inj-a']);const next={...data,overrides:rules},result=plan(next);
 for(const id of ['inj-k','inj-a']){expect(params(next,data.operations.find(op=>op.id===id)!,'2027-01-04')).toMatchObject({shifts:3,operators:4,quantityPerShift:250});expect(result.cells[key(id,'2027-01-04')]).toMatchObject({planned:750,operators:12});expect(params(next,data.operations.find(op=>op.id===id)!,'2027-01-11').shifts).toBe(1)}
 expect(params(next,data.operations[2],'2027-01-04').shifts).toBe(1);expect(data.overrides).toEqual([]);
});
it('conserve les valeurs variables et définit une quantité par poste indépendante de l’unité initiale de capacité',()=>{
 const data=fixture();data.operations[0].capacityMode='hour';data.operations[1].capacityMode='cycle';data.operations[1].cycleSeconds=60;data.operations[1].piecesPerCycle=2;
 expect(commonDepartmentParameter(data,'Injection','2027-01-04','2027-01-10','quantityPerShift')).toBeNull();
 const next={...data,overrides:departmentRules(data,'Injection','2027-01-04','2027-01-17',{quantityPerShift:500})};expect(commonDepartmentParameter(next,'Injection','2027-01-04','2027-01-17','quantityPerShift')).toBe(500);
 expect(capacityPerShift(params(next,data.operations[0],'2027-01-04'),8)).toBe(500);expect(capacityPerShift(params(next,data.operations[1],'2027-01-04'),8)).toBe(500);
});
it('respecte les fermetures et la disponibilité de personnel malgré les valeurs communes',()=>{
 const data=fixture();data.settings.available=4;data.overrides=[{from:'2027-01-05',to:'2027-01-05',closed:true},...departmentRules(data,'Injection','2027-01-04','2027-01-17',{shifts:3,operators:4,quantityPerShift:500})];const result=plan(data);
 expect(result.workforce['2027-01-04'].used).toBe(4);expect(result.workforce['2027-01-05'].used).toBe(0);expect(Object.values(result.workforce).every(w=>w.used<=4)).toBe(true);
 expect(()=>departmentRules(data,'Injection','2027-01-04','2027-01-17',{quantityPerShift:0})).toThrow();expect(()=>departmentRules(data,'Injection','2027-01-04','2027-01-17',{operators:-1})).toThrow();
});

it('applique rendement et rebut à l’objectif brut même sur une capacité historique remplacée',()=>{
 const data=fixture();data.operations[0].capacityMode='historical';data.operations[0].yield=.5;data.operations[0].scrap=.1;data.overrides=departmentRules(data,'Injection','2027-01-04','2027-01-17',{quantityPerShift:100});
 expect(plan(data).cells[key('inj-k','2027-01-04')].planned).toBe(45);
});
