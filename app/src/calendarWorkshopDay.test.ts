// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {departmentDays,departmentDayRules,calendarWorking} from './calendarEditing';
import {restore as restoreWorking} from './AutoPlanner';
import {fresh as freshData} from './persistence';
import {plan as planOf} from './engine';
it('arrête un atelier un jour donné puis le remet en marche',()=>{
 localStorage.clear();const data=restoreWorking(freshData(),true).data,date='2026-12-23';
 const meta=departmentDays(data,date).find(g=>g.department==='Métallisation')!;
 expect(meta.working).toBe(true);
 const off=departmentDayRules(data,date,{'Métallisation':false});
 expect(off.length).toBe(meta.operations.length);
 const stopped={...data,overrides:[...data.overrides,...off]};
 const p=planOf(stopped);
 for(const op of meta.operations){expect(calendarWorking(stopped,op,date)).toBe(false);expect(p.cells[op.id+'|'+date]?.planned||0).toBe(0)}
 expect(departmentDays(stopped,date).find(g=>g.department==='Injection')!.working).toBe(true);
 const on=departmentDayRules(stopped,date,{'Métallisation':true});
 const resumed={...stopped,overrides:[...stopped.overrides,...on]};
 for(const op of meta.operations)expect(calendarWorking(resumed,op,date)).toBe(true);
 expect(departmentDayRules(data,date,{'Métallisation':true})).toEqual([]);
});

it('un jour à l’arrêt ne remet pas le reste de la semaine à zéro et ne change pas le mode de calcul',()=>{
 localStorage.clear();const data=restoreWorking(freshData(),true).data,date='2026-12-23';
 const before=planOf(data),rules=departmentDayRules(data,date,{'Métallisation':false}),after=planOf({...data,overrides:[...data.overrides,...rules]});
 expect(rules.every(r=>r.from===date&&r.to===date)).toBe(true);
 for(const day of ['2026-12-22','2026-12-24','2026-12-25','2026-12-26'])for(const op of ['k-cover','k-print','k-assembly'])expect(after.cells[op+'|'+day]?.planned||0).toBe(before.cells[op+'|'+day]?.planned||0);
 expect(data.settings.weeklyStaffing).toBeFalsy();
});

import {cellEditRules} from './calendarEditing';
import {params as paramsOf} from './engine';
it('permet de choisir 2 ou 3 postes pour une case, sans toucher aux autres jours',()=>{
 localStorage.clear();const data=restoreWorking(freshData(),true).data,op=data.operations.find((o:{id:string})=>o.id==='k-cover')!,date='2026-12-23',other='2026-12-24';
 const p=paramsOf(data,op,date),quantity=p.quantityPerShift!;
 expect(p.shifts).toBe(3);
 const two={...data,overrides:[...data.overrides,...cellEditRules(data,op.id,date,date,quantity,p.hours,2)]};
 expect(paramsOf(two,op,date).shifts).toBe(2);expect(paramsOf(two,op,other).shifts).toBe(3);
 expect(planOf(two).cells[op.id+'|'+date].shifts).toBeLessThanOrEqual(2);
 const three={...two,overrides:[...two.overrides,...cellEditRules(two,op.id,date,date,quantity,p.hours,3)]};
 expect(paramsOf(three,op,date).shifts).toBe(3);
 expect(()=>cellEditRules(data,op.id,date,date,quantity,p.hours,4)).toThrow(/0, 1, 2 ou 3/);
});
