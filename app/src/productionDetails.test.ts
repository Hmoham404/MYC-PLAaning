import {it,expect} from 'vitest';
import {plan} from './engine';
import {appendClientOrder,knownClients,registerClient} from './autoPlanning';
import {shiftProduction,productionExportRows} from './productionDetails';
import type {Data} from './model';
const fixture=():Data=>({products:[{id:'p',name:'KIKO',reference:'K',customer:'KIKO',finished:'finished'}],operations:[{id:'a',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['ASS-1'],capacity:100,operators:1,shifts:3,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0}],orders:[{id:'C1',product:'p',quantity:250,etd:'2027-01-04',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:2,available:3,absence:0,absenceMethod:'present',support:0,saturday:true,sunday:true,skillCapacity:{}},actuals:[],receipts:[],overrides:[]});
it('conserve 100/100/50 pièces par équipe au lieu de diviser artificiellement le total',()=>{
 const data=fixture(),result=plan(data),rows=shiftProduction(data,result,'a','2027-01-04');expect(rows.map(row=>row.planned)).toEqual([100,100,50]);expect(rows.every(row=>row.actual===null)).toBe(true);expect(rows.reduce((n,r)=>n+r.planned,0)).toBe(result.cells['a|2027-01-04'].planned);expect(productionExportRows(data,result)).toHaveLength(3);
});
it('distingue le réalisé et préserve les équipes sans relevé',()=>{
 const data=fixture();data.actuals=[{id:'r1',operation:'a',date:'2027-01-04',machine:'ASS-1',shift:1,good:90,rejects:10,source:'test'}];const rows=shiftProduction(data,plan(data),'a','2027-01-04');expect(rows[0]).toMatchObject({planned:100,actual:90,rejects:10});expect(rows[1].actual).toBeNull();expect(productionExportRows(data,plan(data))[0].Ecart).toBe(-10);
});
it('ajoute un client sans inventer de gamme et garde les trois commandes',()=>{
 const data=fixture(),withClient=registerClient(data,'Nouveau client');expect(withClient.operations).toEqual(data.operations);expect(knownClients(withClient)).toContain('Nouveau client');
 const second=appendClientOrder(withClient,{...data.orders[0],id:'C2',quantity:100,customer:'nouveau client'});const third=appendClientOrder(second,{...data.orders[0],id:'C3',quantity:50,customer:'Nouveau client'});
 expect(third.orders).toHaveLength(3);expect(third.orders[1].customer).toBe('Nouveau client');expect(knownClients(third).filter(n=>n.toLowerCase()==='nouveau client')).toHaveLength(1);expect(data.orders).toHaveLength(1);
});
