import {it,expect} from 'vitest';
import {params,plan,capacityPerShift} from './engine';
import {workRegimeRules} from './workRegime';
import type {Data} from './model';
const fixture=():Data=>({products:[{id:'p',name:'KIKO',reference:'p',customer:'KIKO',finished:'out'}],operations:[{id:'op',product:'p',name:'Injection',department:'Injection',output:'out',inputs:[],machines:['P'],capacity:100,operators:1,shifts:2,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0}],orders:[{id:'C',product:'p',quantity:10000,etd:'2027-01-15',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:14,available:10,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,weeklyStaffing:true,skillCapacity:{},dispatch:'earliest'},overrides:[{operation:'op',from:'2027-01-04',to:'2027-01-10',shifts:2,fixedShifts:true,quantityPerShift:100}],actuals:[],receipts:[]});
it('répartit exactement 48 h sur cinq ou six jours et adapte les volumes sans changer les postes fixes',()=>{
 for(const days of [5,6] as const){const data=fixture();data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',days));const op=data.operations[0],result=plan(data);
  const hours=48/days;expect(params(data,op,'2027-01-04').hours).toBe(hours);expect(hours*days).toBe(48);
  expect(params(data,op,'2027-01-09').workSaturday).toBe(days===6);expect(params(data,op,'2027-01-10').workSunday).toBe(false);
  expect(result.staffingIssues).toEqual([]);expect(result.dates.slice(0,7).reduce((n,date)=>n+result.cells['op|'+date].quantity,0)).toBe(1200);
  for(const date of result.dates.slice(0,days))expect(result.cells['op|'+date].assignedShifts).toBe(2);
  expect(params(data,op,'2027-01-11').hours).toBe(8);
 }
});
it('conserve les congés et empêche un réglage ultérieur de dépasser le régime de 48 h',()=>{
 const data=fixture();data.overrides.push({from:'2027-01-06',to:'2027-01-06',closed:true});data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',5));
 data.overrides.push({operation:'op',from:'2027-01-04',to:'2027-01-10',hours:12,workSaturday:true,workSunday:true,closed:false});
 expect(params(data,data.operations[0],'2027-01-06').closed).toBe(true);expect(params(data,data.operations[0],'2027-01-04').hours).toBe(9.6);expect(params(data,data.operations[0],'2027-01-10').workSunday).toBe(false);
 const result=plan(data);expect(result.cells['op|2027-01-06'].quantity).toBe(0);expect(result.cells['op|2027-01-09'].quantity).toBe(0);
});
it('signale trois postes de 9 h 36 sans les transformer en deux et accepte trois postes de 8 h',()=>{
 const data=fixture();data.overrides[0].shifts=3;data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',5));let result=plan(data);
 expect(result.staffingIssues!.some(issue=>issue.message.includes('24 h'))).toBe(true);expect(result.cells['op|2027-01-04']).toMatchObject({assignedShifts:3,planned:0,staffingBlocked:true});
 data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',6));result=plan(data);expect(result.staffingIssues).toEqual([]);expect(result.cells['op|2027-01-04'].assignedShifts).toBe(3);
});
it('ne cumule pas les arrondis entre régimes et accepte une nouvelle quantité par poste explicite',()=>{
 const data=fixture(),op=data.operations[0];data.overrides[0].quantityPerShift=127;
 for(const days of [5,6,5,6] as const)data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',days));
 expect(capacityPerShift(params(data,op,'2027-01-04'),op.hours)).toBe(127);
 data.overrides.push({operation:'op',from:'2027-01-04',to:'2027-01-10',quantityPerShift:250});expect(capacityPerShift(params(data,op,'2027-01-04'),op.hours)).toBe(250);
});
