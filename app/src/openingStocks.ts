import sourceData from './workbook-source.json';
import {calculateWorkbook,type WorkbookSource,type SheetOverrides} from './workbookEngine';
import type {Data} from './model';
const source=sourceData as WorkbookSource;
export const openingStockRows=[{operation:'k-assembly',row:7,label:'KIKO · Assemblés'},{operation:'k-cover',row:12,label:'KIKO · Couvercles injectés'},{operation:'k-weld',row:13,label:'KIKO · Bases soudées'},{operation:'k-print',row:17,label:'KIKO · Bases sérigraphiées'},{operation:'k-meta-cover',row:23,label:'KIKO · Couvercles métallisés'},{operation:'k-meta-base',row:24,label:'KIKO · Bases métallisées'},{operation:'a-assembly',row:30,label:'AROMA · Assemblés'},{operation:'a-print',row:40,label:'AROMA · Sérigraphiés'},{operation:'b-meta',row:53,label:'BELOTTI · Métallisés'}];
export function workbookOpeningStocks(overrides:SheetOverrides={}){
 const result=calculateWorkbook(source,overrides);
 const stocks=openingStockRows.map(row=>{const address='O'+row.row;const value=result.values[address];if(value!==null&&value!==undefined&&(typeof value!=='number'||!Number.isFinite(value)||value<0))throw Error('Stock initial invalide dans le classeur : '+address);return {...row,address,quantity:typeof value==='number'?value:0}});
 return {stocks,signature:JSON.stringify(stocks.map(s=>[s.operation,s.quantity])),date:source.from};
}
export function loadWorkbookOpeningStocks(){let overrides:SheetOverrides={};try{overrides=JSON.parse(localStorage.getItem('myc-exact-workbook-'+source.id)||'{}').overrides||{}}catch{}return workbookOpeningStocks(overrides)}
export function applyOpeningStocks(data:Data,stock:ReturnType<typeof workbookOpeningStocks>):Data{return {...data,operations:data.operations.map(op=>{const found=stock.stocks.find(s=>s.operation===op.id);return found?{...op,initial:found.quantity}:op})}}
