import type {Operation} from './model';
// Warehouse receipts are supply events, never manufactured by adding teams.
export const isReceiptOperation=(op:Operation)=>op.supplyMode==='receipt'||op.id==='b-store'||op.department==='Magasin';
