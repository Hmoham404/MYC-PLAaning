import sourceData from './workbook-source.json';
import seed from './seed.json';
import {columnIndex,type WorkbookSource} from './workbookEngine';
import type {Data,Order} from './model';
const source=sourceData as WorkbookSource;
export const workbookOrderReset='workbook-orders-'+source.id;
export function originalWorkbookOrders(data:Data):Order[]{
 const rows=[{name:'KIKO',row:4},{name:'AROMA',row:26},{name:'BELOTTI',row:49}];
 const orders:Order[]=[];
 for(const row of rows){
  const product=data.products.find(p=>p.name.toUpperCase()===row.name);
  if(!product)throw Error('Produit absent du modèle : '+row.name);
  for(const [address,cell] of Object.entries(source.cells)){
   const match=/^([A-Z]+)(\d+)$/.exec(address);
   if(!match||+match[2]!==row.row||columnIndex(match[1])<16||typeof cell.v!=='number'||cell.v<=0)continue;
   const date=source.cells[match[1]+'3']?.v;
   if(typeof date!=='string'||!/^\d{4}-\d\d-\d\dT/.test(date)||!Number.isSafeInteger(cell.v))throw Error('Commande du classeur invalide : '+address);
   const id=row.name+'-'+columnIndex(match[1]),defaults=seed.orders.find(o=>o.id===id);
   orders.push({id,product:product.id,quantity:cell.v,etd:date.slice(0,10),priority:defaults?.priority||3,margin:defaults?.margin??7,delivered:0,sourceCell:address});
  }
 }
 return orders.sort((a,b)=>a.etd.localeCompare(b.etd)||a.id.localeCompare(b.id));
}
export function restoreOriginalOrders(data:Data):Data{
 if(data.orderImportRevision===workbookOrderReset)return data;
 const imported=originalWorkbookOrders(data),ids=new Set(imported.map(o=>o.id));
 const added=data.orderImportRevision?data.orders.filter(o=>!o.sourceCell&&!seed.orders.some(old=>old.id===o.id)&&!ids.has(o.id)):[];
 return {...data,orders:[...imported,...added],orderImportRevision:workbookOrderReset};
}
export function removeClientOrder(data:Data,id:string):Data{
 if(!data.orders.some(o=>o.id===id))throw Error('Cette commande n’existe plus.');
 return {...data,orders:data.orders.filter(o=>o.id!==id)};
}
