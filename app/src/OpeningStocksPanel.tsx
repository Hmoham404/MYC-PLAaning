import type {Data} from './model';
import {openingStockRows} from './openingStocks';
export default function OpeningStocksPanel({data,onChange}:{data:Data;onChange:(d:Data)=>void}){
 const rows=openingStockRows.flatMap(row=>{const op=data.operations.find(op=>op.id===row.operation);return op?[{...row,op}]:[]});if(!rows.length)return null;
 const assembled=rows.find(r=>r.operation==='k-assembly');
 return <details className="auto-opening-stocks"><summary>Stocks initiaux pris en compte {assembled&&<small>{assembled.op.initial.toLocaleString('fr-FR')} assemblés KIKO</small>}</summary><div>{rows.map(row=><label key={row.operation}>{row.label}<input aria-label={'Stock initial '+row.operation} type="number" min="0" step="1" value={row.op.initial} onChange={e=>{const value=+e.target.value;if(Number.isSafeInteger(value)&&value>=0)onChange({...data,operations:data.operations.map(op=>op.id===row.operation?{...op,initial:value}:op)})}}/></label>)}</div></details>
}
