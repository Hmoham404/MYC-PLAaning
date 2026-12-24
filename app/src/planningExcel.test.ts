import {it,expect} from 'vitest';
import * as XLSX from 'xlsx';
import {writeFileSync,mkdirSync} from 'node:fs';
import {buildPlanningExcel,planningExcelBytes} from './planningExcel';
import {fresh} from './persistence';
import {key,plan} from './engine';

it('exports the calculated scenario with original calendar columns, colours and usable stock formulas',()=>{
 const data=fresh();data.settings.days=21;
 data.overrides.push({from:'2026-12-23',to:'2026-12-23',closed:true});
 data.actuals.push({id:'excel-check',operation:'k-assembly',date:'2026-12-22',machine:'',shift:1,good:1234,rejects:0,source:'test'});
 const result=plan(data),built=buildPlanningExcel(data,result),bytes=planningExcelBytes(data,result);
 const book=XLSX.read(bytes,{type:'array',cellStyles:true,cellDates:true}),sheet=book.Sheets.PLANNING_PRODUCTION;
 expect(book.SheetNames).toEqual(['PLANNING_PRODUCTION','Flux','Commandes','Paramètres']);
 expect(XLSX.SSF.parse_date_code(XLSX.read(bytes,{type:'array'}).Sheets.PLANNING_PRODUCTION.P3.v)).toMatchObject({y:2026,m:12,d:21});
 expect(Number.isInteger(XLSX.read(bytes,{type:'array'}).Sheets.PLANNING_PRODUCTION.P3.v)).toBe(true);
 expect(sheet.P1.v).toBe(52);expect(sheet.W1.v).toBe(53);
 expect(sheet['!cols']?.slice(2,10).every(c=>c.hidden)).toBe(true);
 expect(sheet['!merges']).toContainEqual({s:{r:0,c:15},e:{r:0,c:21}});
 for(const op of data.operations){
  const stockRow=Object.entries(sheet).find(([address,cell])=>/^K\d+$/.test(address)&&cell.v==='SIMULATION STOCK '+op.name.toUpperCase()&&sheet['B'+address.slice(1)]?.v===data.products.find(p=>p.id===op.product)?.name)![0].slice(1);
  const row=Number(stockRow)-1;
  expect(sheet['O'+stockRow].v).toBe(op.initial);
  result.dates.forEach((date,i)=>{
   const cell=sheet[XLSX.utils.encode_cell({r:row,c:15+i})];
   expect(cell.v).toBe(result.cells[key(op.id,date)].stock);
   expect(cell.f).toContain("-'Flux'!");
   const previous=i?result.cells[key(op.id,result.dates[i-1])].stock:op.initial;
   expect(previous+result.cells[key(op.id,date)].quantity-result.cells[key(op.id,date)].consumed).toBeCloseTo(cell.v);
  });
 }
 const archive=XLSX.CFB.read(bytes,{type:'array'});
 const xml=(path:string)=>new TextDecoder().decode(archive.FileIndex[archive.FullPaths.findIndex((p:string)=>p.endsWith('/'+path))].content as Uint8Array);
 const main=xml('xl/worksheets/sheet1.xml');
 expect(main).toContain('topLeftCell="P4"');expect(main).toContain('orientation="landscape"');
 expect((main.match(/<pageMargins /g)||[]).length).toBe(1);
 expect(xml('xl/styles.xml')).toContain('FFFFC000');expect(xml('xl/styles.xml')).toContain('FFCC66CC');
 expect(Object.values(sheet).some((c:any)=>c?.t==='e')).toBe(false);
 expect(Object.values(sheet).some((c:any)=>c?.v===1234)).toBe(true);
 // Optional standalone QA artifact, never substituted for the user's browser scenario.
 if(process.env.EXCEL_QA_OUTPUT){mkdirSync('../artifacts',{recursive:true});writeFileSync('../artifacts/planning-export-qa.xlsx',bytes)}
 expect(built.book.SheetNames.length).toBe(4);
});

it('exports a saved range with its opening balance and selected product only',()=>{
 const data=fresh();data.settings.days=14;const result=plan(data),dates=result.dates.slice(3,8);
 const {book}=buildPlanningExcel(data,result,{dates,product:'kiko'}),sheet=book.Sheets.PLANNING_PRODUCTION;
 expect(Object.values(sheet).some((c:any)=>c?.v==='AROMA')).toBe(false);
 const row=Object.entries(sheet).find(([a,c])=>/^K\d+$/.test(a)&&c.v==='SIMULATION STOCK '+data.operations.find(o=>o.id==='k-assembly')!.name.toUpperCase())![0].slice(1);
 expect(sheet['O'+row].v).toBe(result.cells[key('k-assembly',dates[0])].stockStart);
 expect(sheet['P'+row].f).toMatch(/^\$O/);
 expect(()=>buildPlanningExcel(data,result,{dates:[result.dates[0],result.dates[2]]})).toThrow();
});

it('keeps assigned weekly posts in Excel when a shift has no production left',()=>{
 const data=fresh();data.settings.days=5;data.settings.weeklyStaffing=true;delete data.settings.workforceTarget;
 data.orders=[];data.overrides=data.operations.filter(op=>op.id!=='b-store').map(op=>({operation:op.id,from:data.settings.start,to:data.settings.start.slice(0,8)+'25',shifts:op.id==='k-cover'?2:0,fixedShifts:true}));
 const result=plan(data),{book}=buildPlanningExcel(data,result),sheet=book.Sheets.PLANNING_PRODUCTION;
 const row=Object.entries(sheet).find(([address,cell])=>/^K\d+$/.test(address)&&cell.v==='ÉQUIPES '+data.operations.find(op=>op.id==='k-cover')!.name.toUpperCase())![0].slice(1);
 result.dates.forEach((date,i)=>{expect(result.cells[key('k-cover',date)].planned).toBe(0);expect(sheet[XLSX.utils.encode_cell({r:Number(row)-1,c:15+i})].v).toBe(2)});
});
