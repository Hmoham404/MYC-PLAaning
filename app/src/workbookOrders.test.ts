import {it,expect} from 'vitest';
import {originalWorkbookOrders,restoreOriginalOrders,removeClientOrder,workbookOrderReset} from './workbookOrders';
import seed from './seed.json';
import type {Data} from './model';
it('reprend les 18 ETD dans leurs colonnes datées, sans importer le coefficient F4 comme une commande',()=>{
 const orders=originalWorkbookOrders(structuredClone(seed) as Data);
 expect(orders).toHaveLength(19);expect(orders.filter(o=>o.product==='kiko')).toHaveLength(14);expect(orders.filter(o=>o.product==='aroma')).toHaveLength(2);expect(orders.filter(o=>o.product==='belotti')).toHaveLength(3);
 expect(orders.find(o=>o.id==='KIKO-40')).toMatchObject({quantity:100000,etd:'2027-01-14',sourceCell:'AN4'});
 expect(orders.find(o=>o.id==='AROMA-104')).toMatchObject({quantity:100000,etd:'2027-03-19',sourceCell:'CZ26'});
 expect(orders.find(o=>o.id==='BELOTTI-62')).toMatchObject({quantity:80000,etd:'2027-02-05',sourceCell:'BJ49'});
 expect(orders.some(o=>o.sourceCell==='F4')).toBe(false);expect(orders.reduce((n,o)=>n+o.quantity,0)).toBe(1940000);
});
it('remplace les tests une seule fois, conserve les paramètres et ne réimporte pas après un nouvel ajout ou une suppression',()=>{
 const data=structuredClone(seed) as Data;data.orders=[{id:'TEST',product:'kiko',quantity:200000,etd:'2027-01-20',priority:3,margin:7,delivered:0}];
 const restored=restoreOriginalOrders(data);expect(restored.orders.some(o=>o.id==='TEST')).toBe(false);expect(restored.orderImportRevision).toBe(workbookOrderReset);expect(restored.settings).toBe(data.settings);expect(restored.operations).toBe(data.operations);expect(data.orders[0].id).toBe('TEST');
 const next={...restored,orders:[...restored.orders,{...data.orders[0],id:'NOUVELLE'}]};expect(restoreOriginalOrders(next)).toBe(next);
 const removed=removeClientOrder(next,'KIKO-40');expect(restoreOriginalOrders(removed)).toBe(removed);expect(removed.orders.some(o=>o.id==='KIKO-40')).toBe(false);expect(removed.orders.some(o=>o.id==='NOUVELLE')).toBe(true);
});
