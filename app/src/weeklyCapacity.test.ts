import {it,expect} from 'vitest';
import {plan,params,key} from './engine';
import {capacityWeek,capacityWeeks,weeklyCapacityRules,commonWeeklyParameter} from './weeklyCapacity';
import type {Data} from './model';
const fixture=():Data=>({products:[{id:'p',name:'KIKO',reference:'K',customer:'KIKO',finished:'finished'}],operations:[{id:'a',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['ASS-1'],capacity:100,operators:1,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0}],orders:[{id:'C1',product:'p',quantity:1000,etd:'2027-01-15',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:14,available:3,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{},dispatch:'earliest'},actuals:[],receipts:[],overrides:[]});
it('borne une semaine ISO à l’horizon même à cheval sur une année',()=>{
 const week=capacityWeek('2027-01-01','2026-12-30','2027-01-06');
 expect(week).toMatchObject({id:'2026-12-28',week:53,year:2026,from:'2026-12-30',to:'2027-01-03'});
 const weeks=capacityWeeks('2026-12-30','2027-01-06');expect(weeks.flatMap(w=>w.dates)).toHaveLength(8);expect(new Set(weeks.flatMap(w=>w.dates)).size).toBe(8);
});
it('recalcule le repos et trois équipes sans changer les capacités des autres semaines',()=>{
 const data=fixture(),week=capacityWeek('2027-01-06','2027-01-04','2027-01-17');
 const resting={...data,overrides:weeklyCapacityRules(data.operations,week,{shifts:0})};const rest=plan(resting);
 expect(week.dates.every(d=>rest.cells[key('a',d)].planned===0)).toBe(true);expect(rest.orders[0].remaining).toBe(500);
 const working={...resting,overrides:[...resting.overrides,...weeklyCapacityRules(data.operations,week,{shifts:3})]};const result=plan(working);
 expect(result.orders[0].remaining).toBe(0);expect(result.orders[0].finish).toBe('2027-01-07');
 expect(params(working,data.operations[0],'2027-01-04').shifts).toBe(3);expect(params(working,data.operations[0],'2027-01-11').shifts).toBe(1);expect(data.overrides).toEqual([]);
 expect(commonWeeklyParameter(working,data.operations,week.dates,'shifts')).toBe(3);
});
it('conserve les relevés réels et les fermetures lorsque les équipes sont modifiées',()=>{
 const data=fixture(),week=capacityWeek('2027-01-04','2027-01-04','2027-01-17');
 data.actuals=[{id:'actual',operation:'a',date:'2027-01-04',machine:'ASS-1',shift:1,good:80,rejects:0,source:'test'}];
 data.overrides=[{from:'2027-01-05',to:'2027-01-05',closed:true},...weeklyCapacityRules(data.operations,week,{shifts:0})];
 const result=plan(data);expect(result.cells[key('a','2027-01-04')]).toMatchObject({planned:0,actual:80,quantity:80});
 data.overrides.push(...weeklyCapacityRules(data.operations,week,{shifts:3}));expect(plan(data).cells[key('a','2027-01-05')].planned).toBe(0);
 expect(()=>weeklyCapacityRules(data.operations,week,{shifts:4})).toThrow();
});
