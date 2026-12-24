import {it,expect} from 'vitest';
import {plan,key} from './engine';
import type {Data} from './model';
const fixture=():Data=>({products:[{id:'belotti',name:'BELOTTI',reference:'B',customer:'BELOTTI',finished:'finished'}],operations:[{id:'b-store',product:'belotti',name:'Stock magasin / réception',department:'Magasin',output:'raw',inputs:[],machines:['RECEPTION'],capacity:100,operators:0,shifts:0,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0},{id:'meta',product:'belotti',name:'Métallisation',department:'Métallisation',output:'finished',inputs:[{item:'raw',quantity:1}],machines:['META-1'],capacity:100,operators:1,shifts:3,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0}],orders:[{id:'B1',product:'belotti',quantity:300,etd:'2027-01-08',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:10,available:3,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{},dispatch:'earliest'},overrides:[],actuals:[],receipts:[]});
it('explique l’approvisionnement manquant et ne fabrique pas de pièces au magasin, même si ses équipes sont modifiées',()=>{
 const data=fixture();data.overrides=[{operation:'b-store',from:'2027-01-04',to:'2027-01-13',shifts:3}];const result=plan(data);
 expect(result.orders[0].remaining).toBe(300);expect(result.alerts.some(a=>a.operation==='b-store'&&a.message.includes('Réception magasin requise'))).toBe(true);
 expect(result.dates.every(date=>result.cells[key('b-store',date)].planned===0)).toBe(true);
});
it('démarre BELOTTI à la disponibilité de la réception et conserve les capacités et le stock saisis',()=>{
 const data=fixture();data.receipts=[{date:'2027-01-06',item:'raw',quantity:300}];const result=plan(data);
 expect(result.orders[0]).toMatchObject({remaining:0,finish:'2027-01-06',feasible:true});expect(result.cells[key('meta','2027-01-04')].planned).toBe(0);expect(result.cells[key('meta','2027-01-06')].planned).toBe(300);
 expect(data.operations[0].initial).toBe(0);expect(data.receipts[0].quantity).toBe(300);
});
it('ne couvre que la quantité effectivement réceptionnée',()=>{
 const data=fixture();data.receipts=[{date:'2027-01-04',item:'raw',quantity:200}];const result=plan(data);expect(result.orders[0].remaining).toBe(100);expect(result.stock.raw).toBe(0);expect(result.cells[key('b-store','2027-01-04')].planned).toBe(0);
});
