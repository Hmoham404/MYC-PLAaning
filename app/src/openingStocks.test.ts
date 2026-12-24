import {it,expect} from 'vitest';
import {workbookOpeningStocks,applyOpeningStocks} from './openingStocks';
import seed from './seed.json';
import type {Data} from './model';
it('reprend les stocks du classeur par étape, sans confondre les coefficients MOD',()=>{
 const snapshot=workbookOpeningStocks({O7:25000,Q7:999999,B81:999});const input=structuredClone(seed) as Data;const before=JSON.stringify(input);const data=applyOpeningStocks(input,snapshot);
 const stock=(id:string)=>data.operations.find(o=>o.id===id)!.initial;
 expect(stock('k-assembly')).toBe(25000);expect(stock('k-cover')).toBe(88000);expect(stock('k-weld')).toBe(120000);expect(stock('k-meta-cover')).toBe(50000);expect(stock('k-meta-base')).toBe(30000);expect(stock('k-print')).toBe(10000);
 expect(data.operations.find(o=>o.id==='k-meta-cover')!.operators).toBe(26);expect(JSON.stringify(input)).toBe(before);
});
it('retrouve les cinq quantités initiales montrées et refuse un stock négatif',()=>{
 const snapshot=workbookOpeningStocks();expect(snapshot.stocks.filter(s=>s.quantity>0).map(s=>s.quantity)).toEqual([60000,88000,120000,10000,50000,30000]);expect(()=>workbookOpeningStocks({O7:-1})).toThrow('O7');
});
