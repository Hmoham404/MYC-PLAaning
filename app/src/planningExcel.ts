import * as XLSX from 'xlsx';
import {getISOWeek} from 'date-fns';
import {key,params,capacityPerShift} from './engine';
import type {Data,Operation,Plan} from './model';
import {isReceiptOperation} from './productionRules';
type Style={fill?:string;color?:string;bold?:boolean;size?:number;align?:'left'|'center'|'right';date?:boolean;separator?:boolean};
type StyledSheet={sheet:XLSX.WorkSheet;styles:Record<string,number>;freeze?:{x:number;y:number};print?:boolean};
export type PlanningExcelOptions={dates?:string[];product?:string;label?:string};
const color=(value:string)=>'FF'+value.replace('#','');
const productColor=(name:string)=>name.toUpperCase()==='KIKO'?'FFC000':name.toUpperCase()==='AROMA'?'CC66CC':'9BC2E6';
const departmentOrder=(name:string)=>{const s=name.toLowerCase();return s.includes('assembl')?0:s.includes('injection')?1:s.includes('soudure')?2:s.includes('sérigraph')?3:s.includes('métall')?4:s.includes('magasin')?0:5};
class StyleBank{
 styles:Style[]=[{}];
 add(style:Style){const key=JSON.stringify(style),index=this.styles.findIndex(s=>JSON.stringify(s)===key);if(index>=0)return index;this.styles.push(style);return this.styles.length-1}
 xml(){const fonts:string[]=[],fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'];
 const intern=(values:string[],value:string)=>{const i=values.indexOf(value);if(i>=0)return i;values.push(value);return values.length-1};
 const xfs=this.styles.map(s=>{const font=intern(fonts,`<font><sz val="${s.size||10}"/><color rgb="${color(s.color||'000000')}"/><name val="Arial"/>${s.bold?'<b/>':''}</font>`),fill=s.fill?intern(fills,`<fill><patternFill patternType="solid"><fgColor rgb="${color(s.fill)}"/><bgColor indexed="64"/></patternFill></fill>`):0;return `<xf numFmtId="${s.date?164:1}" fontId="${font}" fillId="${fill}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="${s.align||'right'}" vertical="center"/></xf>`});
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd-mmm"/></numFmts><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>`;
 }
}
export function buildPlanningExcel(data:Data,result:Plan,options:PlanningExcelOptions={}){
 const dates=options.dates||result.dates;if(!dates.length||dates.some((d,i)=>!result.dates.includes(d)||(i>0&&result.dates.indexOf(d)!==result.dates.indexOf(dates[i-1])+1)))throw Error('Choisissez des dates dans le planning calculé.');
 const products=data.products.filter(p=>!p.archived&&(!options.product||options.product==='all'||p.id===options.product));
 const book=XLSX.utils.book_new(),bank=new StyleBank(),sheets:StyledSheet[]=[];
 // Write date-only serials explicitly: browser time zones must never shift a calendar day.
 function addSheet(name:string,rows:(string|number|Date)[][],freeze?:{x:number;y:number}){const sheet=XLSX.utils.aoa_to_sheet(rows.map(row=>row.map(value=>value instanceof Date?(value.getTime()-Date.UTC(1899,11,30))/86400000:value)));rows.forEach((row,r)=>row.forEach((value,c)=>{if(value instanceof Date)sheet[XLSX.utils.encode_cell({r,c})].z='dd-mmm'}));const styled:StyledSheet={sheet,styles:{},freeze};XLSX.utils.book_append_sheet(book,sheet,name);sheets.push(styled);return styled}
 function setStyle(target:StyledSheet,row:number,col:number,style:Style){target.styles[XLSX.utils.encode_cell({r:row,c:col})]=bank.add(style)}
 const columns=15+dates.length,rows:(string|number|Date)[][]=[],heights:number[]=[],rowStyles:{row:number;style:Style;product?:string;kind?:string;op?:Operation}[]=[],merges:XLSX.Range[]=[];
 const newRow=(height=20)=>{heights.push(height);rows.push(Array.from({length:columns},()=>''));return rows.length-1};
 const labelMerge=(row:number)=>merges.push({s:{r:row,c:10},e:{r:row,c:13}});
 const header=[newRow(20),newRow(22),newRow(22)];rows[0][1]='Week';rows[1][1]='Day';rows[2][0]='MYC';rows[2][1]='DATE';rows[0][14]='STOCK';merges.push({s:{r:0,c:14},e:{r:2,c:14}});
 const dayNames=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 dates.forEach((date,i)=>{rows[1][15+i]=dayNames[new Date(date+'T12:00Z').getUTCDay()];rows[2][15+i]=new Date(date+'T00:00Z')});
 for(let i=0;i<dates.length;){const week=getISOWeek(new Date(dates[i]+'T12:00Z'));let end=i+1;while(end<dates.length&&getISOWeek(new Date(dates[end]+'T12:00Z'))===week)end++;rows[0][15+i]=week;if(end-i>1)merges.push({s:{r:0,c:15+i},e:{r:0,c:14+end}});i=end}
 const flowRows:(string|number|Date)[][]=[['MOUVEMENTS NETS DU SCÉNARIO',...Array(13).fill(''),options.label||'Planning calculé'],['Atelier','Produit','','','','','','','','','Processus','','','','',...dates.map(d=>new Date(d+'T00:00Z'))]];
 const flowIndex:Record<string,number>={};
 const stockFormulas:{row:number;production:number;op:Operation}[]=[];
 function separator(){const row=newRow(6);rowStyles.push({row,style:{fill:'000000',color:'000000'},kind:'separator'})}
 for(const product of products){
  if(rows.length>3)separator();const etd=newRow(28);rows[etd][0]='ETD '+product.name;merges.push({s:{r:etd,c:0},e:{r:etd,c:1}});rowStyles.push({row:etd,style:{fill:productColor(product.name),bold:true,size:12},product:product.name,kind:'etd'});
  dates.forEach((d,i)=>{const quantity=data.orders.filter(o=>o.product===product.id&&o.etd===d).reduce((n,o)=>n+Math.max(0,o.quantity-o.delivered),0);if(quantity)rows[etd][15+i]=quantity});
  const ops=data.operations.filter(op=>op.product===product.id).sort((a,b)=>departmentOrder(a.department)-departmentOrder(b.department));let previousDepartment='';
  for(const op of ops){if(previousDepartment&&previousDepartment!==op.department)separator();previousDepartment=op.department;
   const production=newRow();rows[production][10]='PRODUCTION '+op.name.toUpperCase();
   const teams=newRow();rows[teams][10]='ÉQUIPES '+op.name.toUpperCase();
   const objective=newRow();rows[objective][10]=isReceiptOperation(op)?'RÉCEPTIONS MAGASIN':'QUANTITÉ BRUTE PAR POSTE';
   const stock=newRow(24);rows[stock][10]='SIMULATION STOCK '+op.name.toUpperCase();rows[stock][14]=result.cells[key(op.id,dates[0])]?.stockStart??op.initial;
   const flow=flowRows.length;flowIndex[op.id]=flow;flowRows.push([op.department,product.name,'','','','','','','','',op.name,'','','','',...dates.map(d=>result.cells[key(op.id,d)].consumed)]);
   for(const [row,kind] of [[production,'production'],[teams,'teams'],[objective,'objective'],[stock,'stock']] as const){rows[row][0]=op.department.toUpperCase();rows[row][1]=product.name;labelMerge(row);rowStyles.push({row,style:{},product:product.name,kind,op})}
   dates.forEach((date,i)=>{const cell=result.cells[key(op.id,date)],p=params(data,op,date);rows[production][15+i]=cell.quantity;rows[teams][15+i]=cell.assignedShifts??cell.shifts;rows[objective][15+i]=isReceiptOperation(op)?data.receipts.filter(r=>r.item===op.output&&r.date===date).reduce((n,r)=>n+r.quantity,0):capacityPerShift(p,op.hours);rows[stock][15+i]=cell.stock});
   stockFormulas.push({row:stock,production,op});
  }
 }
 separator();const total=newRow(25);rows[total][0]='USINE';rows[total][10]='EFFECTIF TOTAL';labelMerge(total);dates.forEach((d,i)=>rows[total][15+i]=result.workforce[d].used);rowStyles.push({row:total,style:{bold:true,fill:'D9EAD3'},kind:'total'});
 const main=addSheet('PLANNING_PRODUCTION',rows,{x:15,y:3});main.print=true;
 main.sheet['!merges']=merges;main.sheet['!rows']=heights.map(hpt=>({hpt}));main.sheet['!cols']=[{wch:14},{wch:12},...Array.from({length:8},()=>({wch:10,hidden:true})),...Array.from({length:4},()=>({wch:12})),{wch:13},...dates.map(()=>({wch:12}))];
 for(const row of header)for(let col=0;col<columns;col++)setStyle(main,row,col,{bold:true,size:11,align:'center',date:row===2&&col>=15});
 const globalClosed=(d:string)=>{if(data.settings.weeklyStaffing)return !result.workforce[d]?.open;const ops=data.operations.filter(op=>!isReceiptOperation(op));return ops.length>0&&ops.every(op=>{const p=params(data,op,d),day=new Date(d+'T12:00Z').getUTCDay();return p.closed||day===6&&!p.workSaturday||day===0&&!p.workSunday||p.shifts===0})};
 for(const descriptor of rowStyles){const {row,kind,op,product}=descriptor;for(let col=0;col<columns;col++){
  let style:Style={...descriptor.style,size:10};
  if(kind==='separator')style={fill:'000000',color:'000000'};
  else if(kind==='etd'){style=col<2?{...style,fill:productColor(product!),bold:true,size:12,align:'center'}:{size:10};if(col>=15&&globalClosed(dates[col-15]))style.fill='BFBFBF';if(col>=15&&rows[row][col]!=='')style={fill:productColor(product!),bold:true,size:11}}
  else if(op){const magenta=/base|soud/i.test(op.name),font=kind==='stock'?(magenta?'FF00FF':'3399FF'):'000000';style={color:font,size:10,bold:kind==='teams',align:col===0?'left':'right'};
   if(col===1)style={fill:productColor(product!),align:'left',size:10};
   else if(col>=10&&col<=13&&kind==='stock')style.fill='D9D9D9';
   else if(col>=10&&col<=13&&kind==='production'&&op.department==='Assemblage')style.fill='C6EFCE';
   if(col===14&&kind==='stock')style={color:'000000',bold:true,size:12};
   if(col>=15){const date=dates[col-15],p=params(data,op,date),day=new Date(date+'T12:00Z').getUTCDay(),closed=p.closed||day===6&&!p.workSaturday||day===0&&!p.workSunday||!isReceiptOperation(op)&&!data.settings.weeklyStaffing&&p.shifts===0;if(closed)style.fill=day===0?'A6A6A6':'BFBFBF';if(kind==='stock'&&Number(rows[row][col])<0)style={...style,color:'C00000',fill:'FFC7CE'}}
  }else if(kind==='total'&&col>=15&&data.settings.workforceTarget){const w=result.workforce[dates[col-15]];style={...style,fill:!w.open?'D9D9D9':w.targetGap?'FFE0A3':'C6EFCE'}}
  setStyle(main,row,col,style);
 }}
 const flux=addSheet('Flux',flowRows,{x:15,y:2});flux.sheet['!cols']=main.sheet['!cols'];flux.sheet['!merges']=[{s:{r:0,c:0},e:{r:0,c:13}},...flowRows.slice(1).map((_,i)=>({s:{r:i+1,c:10},e:{r:i+1,c:13}}))];
 stockFormulas.forEach(({row,production,op})=>dates.forEach((date,i)=>{const address=XLSX.utils.encode_cell({r:row,c:15+i}),previous=i?XLSX.utils.encode_cell({r:row,c:14+i}):'$O'+(row+1),quantity=XLSX.utils.encode_cell({r:production,c:15+i}),flow=XLSX.utils.encode_cell({r:flowIndex[op.id],c:15+i});main.sheet[address]={t:'n',v:result.cells[key(op.id,date)].stock,f:`${previous}+${quantity}-'Flux'!${flow}`}}));
 const commandRows:(string|number|Date)[][]=[['Commande','Client','Produit','Quantité commandée','Déjà livré','Reste à couvrir','ETD client','Fin prévue','Non couvert','Priorité','Marge (jours)']];
 for(const order of data.orders.filter(o=>products.some(p=>p.id===o.product))){const outcome=result.orders.find(r=>r.id===order.id);commandRows.push([order.id,order.customer||data.products.find(p=>p.id===order.product)?.customer||'',data.products.find(p=>p.id===order.product)?.name||order.product,order.quantity,order.delivered,Math.max(0,order.quantity-order.delivered),new Date(order.etd+'T00:00Z'),outcome?.finish?new Date(outcome.finish+'T00:00Z'):'Non couverte',outcome?.remaining??0,order.priority,order.margin])}
 const commands=addSheet('Commandes',commandRows,{x:3,y:1});commands.sheet['!cols']=[{wch:24},{wch:22},{wch:16},...Array.from({length:8},()=>({wch:22}))];commands.sheet['!autofilter']={ref:`A1:K${commandRows.length}`};
 const notes:(string|number|Date)[][]=[['MYC — Planning de production',options.label||'Planning calculé'],['Début exporté',new Date(dates[0]+'T00:00Z')],['Fin exportée',new Date(dates.at(-1)!+'T00:00Z')],['Date de l’inventaire',new Date(data.settings.start+'T00:00Z')],['Personnel disponible',data.settings.available],['Cible minimale',data.settings.workforceTarget?.min??'Non activée'],['Plafond cible',data.settings.workforceTarget?.max??'Non activé'],['Support',data.settings.support],['Taux d’absence',data.settings.absence],['Méthode d’absence',data.settings.absenceMethod],['Production','Quantités conformes calculées ; le réalisé remplace la prévision lorsqu’il existe.'],['Objectif par poste','Quantité brute par ressource, avant rendement et rebuts.'],['Stocks','Stock précédent + production − flux net sortant (consommations et expéditions, moins réceptions).'],['Calcul du planning','Les changements de commandes, postes ou ressources se simulent dans l’application, puis s’exportent.'],['Ressources partagées','Les processus distincts sont conservés ; leurs volumes ne sont pas fusionnés.'],['Flux','Mouvements nets calculés par le moteur pour chaque produit / processus / jour.'],['Fermetures','Les cellules grises correspondent aux jours fermés ou aux processus au repos.']];
 const noteSheet=addSheet('Paramètres',notes);noteSheet.sheet['!cols']=[{wch:30},{wch:125}];noteSheet.sheet['!rows']=notes.map(()=>({hpt:22}));
 for(const target of [flux,commands,noteSheet]){const range=XLSX.utils.decode_range(target.sheet['!ref']!);for(let r=0;r<=range.e.r;r++)for(let c=0;c<=range.e.c;c++){const cell=target.sheet[XLSX.utils.encode_cell({r,c})];if(!cell)continue;setStyle(target,r,c,{bold:r===0,fill:r===0?'C6E0B4':undefined,align:cell.t==='n'?'right':'left',date:cell.z!==undefined&&/yy|dd/.test(cell.z)})}}
 book.Workbook={Names:[{Name:'_xlnm.Print_Titles',Sheet:0,Ref:"'PLANNING_PRODUCTION'!$1:$3,'PLANNING_PRODUCTION'!$A:$O"}]};
 return {book,bank,sheets,dates};
}
export function planningExcelBytes(data:Data,result:Plan,options:PlanningExcelOptions={}){
 const {book,bank,sheets}=buildPlanningExcel(data,result,options),bytes=XLSX.write(book,{type:'array',bookType:'xlsx',cellStyles:true,compression:true}) as ArrayBuffer;
 const archive=XLSX.CFB.read(new Uint8Array(bytes),{type:'array'});
 function edit(path:string,transform:(value:string)=>string){const index=archive.FullPaths.findIndex((p:string)=>p.endsWith('/'+path));if(index<0)throw Error('Partie Excel manquante : '+path);const file=archive.FileIndex[index],content=new TextEncoder().encode(transform(new TextDecoder().decode(new Uint8Array(file.content as Uint8Array))));file.content=content;file.size=content.length}
 edit('xl/styles.xml',()=>bank.xml());
 sheets.forEach((target,i)=>edit(`xl/worksheets/sheet${i+1}.xml`,value=>{
  let next=value.replace(/<c\b([^>]*\br="([A-Z]+\d+)"[^>]*)>/g,(_all,attributes:string,address:string)=>`<c${attributes.replace(/\s+s="\d+"/g,'')} s="${target.styles[address]??0}">`);
  if(target.freeze){const {x,y}=target.freeze;next=next.replace(/<sheetViews>[\s\S]*?<\/sheetViews>/,`<sheetViews><sheetView workbookViewId="0" showGridLines="0" zoomScale="85"><pane xSplit="${x}" ySplit="${y}" topLeftCell="${XLSX.utils.encode_cell({r:y,c:x})}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>`)}
  if(target.print){const setup='<printOptions horizontalCentered="0"/><pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="8" orientation="landscape" scale="100"/>';next=next.replace(/<pageMargins\b[^>]*\/>/g,'').replace(/<pageSetup\b[^>]*\/>/g,'');next=next.includes('<ignoredErrors>')?next.replace('<ignoredErrors>',setup+'<ignoredErrors>'):next.replace('</worksheet>',setup+'</worksheet>')}
  return next;
 }));
 return new Uint8Array(XLSX.CFB.write(archive,{type:'array',fileType:'zip',compression:true}) as ArrayBuffer);
}
export function downloadPlanningExcel(data:Data,result:Plan,options:PlanningExcelOptions={}){
 const bytes=planningExcelBytes(data,result,options),url=URL.createObjectURL(new Blob([new Uint8Array(bytes).buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),link=document.createElement('a');link.href=url;link.download='MYC-planning-production-modele.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
