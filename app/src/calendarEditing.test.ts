import {it,expect} from 'vitest';
import {params,plan,capacityPerShift} from './engine';
import {calendarDayStatus,calendarWorking,cellEditRules,dayStatusRules} from './calendarEditing';
import {workRegimeRules} from './workRegime';
import type {Data} from './model';
const fixture=():Data=>({products:[{id:'p',name:'KIKO',reference:'p',customer:'KIKO',finished:'out'}],operations:[{id:'op',product:'p',name:'Injection',department:'Injection',output:'out',inputs:[],machines:['P'],capacity:100,operators:1,shifts:2,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0}],orders:[{id:'C',product:'p',quantity:10000,etd:'2027-01-15',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:14,available:10,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,weeklyStaffing:true,skillCapacity:{},dispatch:'earliest'},overrides:[{operation:'op',from:'2027-01-04',to:'2027-01-10',shifts:2,fixedShifts:true,quantityPerShift:100}],actuals:[],receipts:[]});
it('rouvre un jour au milieu d’une fermeture sans rouvrir les autres jours',()=>{
 const data=fixture(),op=data.operations[0];data.overrides.push({from:'2027-01-04',to:'2027-01-10',closed:true});data.overrides.push(...dayStatusRules(data,'2027-01-06','work'));
 expect(calendarDayStatus(data,'2027-01-06')).toBe('work');expect(calendarWorking(data,op,'2027-01-05')).toBe(false);expect(calendarWorking(data,op,'2027-01-07')).toBe(false);expect(plan(data).cells['op|2027-01-06'].quantity).toBeGreaterThan(0);
 data.overrides.push(...dayStatusRules(data,'2027-01-06','rest'));expect(calendarDayStatus(data,'2027-01-06')).toBe('rest');expect(plan(data).cells['op|2027-01-06'].quantity).toBe(0);
 data.overrides.push(...dayStatusRules(data,'2027-01-06','leave'));expect(calendarDayStatus(data,'2027-01-06')).toBe('leave');
});
it('rééquilibre à 48 h lorsqu’un samedi devient travaillé puis restaure le régime cinq jours sur demande',()=>{
 const data=fixture(),op=data.operations[0];data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',5));data.overrides.push(...dayStatusRules(data,'2027-01-09','work'));
 for(const date of ['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09'])expect(params(data,op,date).hours).toBe(8);
 expect(plan(data).cells['op|2027-01-09'].quantity).toBe(200);expect(capacityPerShift(params(data,op,'2027-01-04'),8)).toBe(100);
 data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',5));expect(calendarWorking(data,op,'2027-01-09')).toBe(false);expect(params(data,op,'2027-01-04').hours).toBe(9.6);
});
it('change la quantité et la durée d’une seule case en conservant les deux postes de la semaine',()=>{
 const data=fixture();data.overrides.push(...cellEditRules(data,'op','2027-01-05','2027-01-05',250,7));const result=plan(data);
 expect(result.cells['op|2027-01-05']).toMatchObject({quantity:500,assignedShifts:2});expect(params(data,data.operations[0],'2027-01-05').hours).toBe(7);expect(result.cells['op|2027-01-04'].quantity).toBe(200);expect(result.cells['op|2027-01-08'].assignedShifts).toBe(2);
});
it('refuse un dépassement hebdomadaire, une durée impossible et une case fermée',()=>{
 const data=fixture();data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',6));
 expect(()=>cellEditRules(data,'op','2027-01-05','2027-01-05',100,9)).toThrow('48 h');expect(()=>cellEditRules(data,'op','2027-01-05','2027-01-05',100,13)).toThrow('12 h');
 expect(()=>cellEditRules(data,'op','2027-01-10','2027-01-10',100,8)).toThrow('fermé');expect(()=>cellEditRules(data,'op','2027-01-05','2027-01-05',0,8)).toThrow('entier positif');
});
it('applique les paramètres d’une période sans toucher aux jours fermés ni aux réalisés',()=>{
 const data=fixture();data.actuals=[{id:'A',operation:'op',date:'2027-01-04',machine:'P',shift:1,good:99,rejects:0,source:'manual'}];data.overrides.push(...cellEditRules(data,'op','2027-01-04','2027-01-10',110,7));
 expect(data.overrides.filter(rule=>rule.dailyHours!==undefined)).toHaveLength(5);expect(plan(data).cells['op|2027-01-09'].quantity).toBe(0);expect(plan(data).cells['op|2027-01-04'].actual).toBe(99);
});
