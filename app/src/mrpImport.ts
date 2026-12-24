import * as XLSX from 'xlsx';
import type {Data} from './model';
import type {BomLine,Material,MrpState} from './mrpModel';
import {associateBomLine} from './mrpReference';
import {validateMrp} from './materialCoverage';
const code=(value:unknown)=>String(value??'').trim().toUpperCase();
const text=(value:unknown)=>String(value??'').trim();
export function mrpDate(value:unknown):string|null{
 if(typeof value==='number'&&value>365&&value<100000){const d=XLSX.SSF.parse_date_code(value);return d?`${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`:null}
 const s=text(value),match=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);const date=match?`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`:/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(s)?s.slice(0,10):null;
 return date&&Number.isFinite(Date.parse(date+'T12:00Z'))&&new Date(date+'T12:00Z').toISOString().slice(0,10)===date?date:null;
}
const lineKey=(line:BomLine)=>[line.project.toUpperCase(),line.department.toUpperCase(),line.component.toUpperCase(),line.material].join('|');
export function parseMrpFile(bytes:ArrayBuffer,name:string,data:Data):{state:MrpState;warnings:string[]}{
 const book=XLSX.read(new Uint8Array(bytes),{type:'array',cellDates:false}),stock=book.Sheets['RM Stock & Transit'],demand=book.Sheets['Production Demand'];
 if(!stock||!demand)throw Error('Onglets requis : RM Stock & Transit et Production Demand.');
 const get=(sheet:XLSX.WorkSheet,row:number,col:number)=>{const cell=sheet[XLSX.utils.encode_cell({r:row-1,c:col-1})];return cell?.t==='e'?undefined:cell?.v};
 const numeric=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?value:null;
 if(text(get(stock,3,1))!=='RM Code'||text(get(demand,3,5))!=='RM Code'||text(get(demand,3,8))!=='RM Usage per Component')throw Error('Colonnes du fichier MRP non reconnues.');
 const materials:Material[]=[],bom:BomLine[]=[],warnings:string[]=[];
 // Read named transit columns, never an adjacent Total Transit column.
 // Some revisions display only two arrivals or reorder their columns.
 const stockColumns=XLSX.utils.decode_range(stock['!ref']||'A1').e.c+1;
 const headers=Array.from({length:stockColumns},(_,i)=>text(get(stock,3,i+1)).replace(/\s+/g,' ').toLowerCase());
 const transitColumns=headers.flatMap((header,index)=>{
  const match=/^transit (\d+) qty$/.exec(header),sequence=header==='in transit'?1:match?Number(match[1]):null;
  if(sequence===null)return [];
  const date=headers.indexOf('transit '+sequence+' delivery date');
  if(date===-1)throw Error('Colonne de date absente pour le transit '+sequence+'.');
  return [{sequence,quantity:index+1,date:date+1}];
 });
 if(!transitColumns.length)throw Error('Colonnes de transit non reconnues.');
 if(new Set(transitColumns.map(c=>c.sequence)).size!==transitColumns.length)throw Error('Colonnes de transit dupliquées.');
 const lastStock=XLSX.utils.decode_range(stock['!ref']||'A1').e.r+1,lastBom=XLSX.utils.decode_range(demand['!ref']||'A1').e.r+1;
 if(lastStock>10000||lastBom>20000)throw Error('Le fichier dépasse 10 000 matières ou 20 000 lignes de nomenclature.');
 for(let row=4;row<=lastStock;row++){
  const material=code(get(stock,row,1));if(!material)continue;
  if(materials.some(m=>m.code===material))throw Error('Code matière dupliqué : '+material);
  const receipts:Material['receipts']=[];
  for(const columns of transitColumns){const quantity=numeric(get(stock,row,columns.quantity));if(quantity!==null&&quantity!==0){const date=mrpDate(get(stock,row,columns.date));receipts.push({id:`transit-${row}-${columns.sequence}`,quantity,date,status:'planned'});if(!date)warnings.push(material+' : réception sans date.')}}
  materials.push({code:material,name:text(get(stock,row,2))||material,unit:code(get(stock,row,3)),onHand:numeric(get(stock,row,4)),receipts,sourceRow:row});
 }
 const previous=new Map((data.mrp?.bom||[]).map(line=>[lineKey(line),line]));
 for(let row=4;row<=lastBom;row++){
  const material=code(get(demand,row,5));if(!material)continue;
  const original:BomLine={id:'bom-'+row,project:text(get(demand,row,1)),department:text(get(demand,row,2)),component:text(get(demand,row,3)),material,name:text(get(demand,row,6)),unit:code(get(demand,row,7)),usage:numeric(get(demand,row,8)),sourceQuantity:numeric(get(demand,row,4)),alternative:text(get(demand,row,10)),sourceRow:row,enabled:true,basis:code(get(demand,row,2))==='PACKAGING'?'shipment':'production'};
  const old=previous.get(lineKey(original)),line=associateBomLine(original,data);
  bom.push(old?{...line,operation:old.operation,enabled:old.enabled,basis:old.basis}:line);
  const known=materials.find(m=>m.code===material);if(!known)materials.push({code:material,name:original.name||material,unit:original.unit,onHand:null,receipts:[],sourceRow:null});
  else if(known.unit!==original.unit)warnings.push(material+' : unités différentes entre stock et nomenclature.');
 }
 if(!materials.length||!bom.length)throw Error('Le fichier ne contient pas de stocks et de nomenclature exploitables.');
 const state:MrpState={revision:'import-'+Date.now(),sourceName:name,stockDate:data.mrp?.stockDate||data.settings.start,materials,bom,noMaterialOperations:data.mrp?.noMaterialOperations||[],updatedAt:new Date().toISOString()};
 validateMrp(state);return {state,warnings};
}
