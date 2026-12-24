import {it,expect} from 'vitest';
import {calendarPeriod,calendarColumns,aggregateCalendarCell} from './calendarPeriods';
import {key} from './engine';
import type {Plan,Cell} from './model';
it('construit les mois, trimestres et années civiles, y compris les années bissextiles',()=>{
 expect(calendarPeriod('2028-02-10','month').dates).toHaveLength(29);
 const quarter=calendarPeriod('2027-12-01','quarter');
 expect([quarter.start,quarter.end,quarter.label]).toEqual(['2027-10-01','2027-12-31','T4 · 2027']);
 expect(calendarPeriod('2028-12-01','year').dates).toHaveLength(366);
 expect(calendarColumns(calendarPeriod('2027-01-01','year').dates,'year')).toHaveLength(12);
 const weeks=calendarColumns(quarter.dates,'quarter');
 expect(weeks.flatMap(c=>c.dates)).toEqual(quarter.dates);
 expect(weeks.every(c=>c.dates.length<=7)).toBe(true);
});
it('cumule la production, conserve le dernier stock et prend le pic des équipes sur un horizon partiel',()=>{
 const dates=['2027-01-04','2027-01-05','2027-01-06'];
 const cells=Object.fromEntries(dates.slice(0,2).map((date,i)=>[key('a',date),{date,operation:'a',planned:i?200:100,stock:i?90:50,shifts:i?2:1} as Cell]));
 const result={cells} as Plan;
 expect(aggregateCalendarCell(result,'a',dates)).toEqual({covered:2,shifts:2,planned:300,stock:90,partial:true});
 expect(aggregateCalendarCell(result,'missing',dates)).toEqual({covered:0,shifts:0,planned:0,stock:undefined,partial:false});
});
