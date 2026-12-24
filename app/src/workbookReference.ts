import raw from './workbook-source.json';
import {columnIndex,type WorkbookSource} from './workbookEngine';
import {addDays} from './engine';
import type {Data,Override} from './model';
const source=raw as WorkbookSource;
export const workbookReferenceRevision=source.id;
// Only map processes whose meaning is shared by the workbook and the APS model.
// The combined injection line supplies the same number of posts to its branches.
const mappings=[
 {id:'k-cover',teams:10,quantity:11,people:1},
 {id:'k-base',teams:10,quantity:11,people:1},
 {id:'k-insert',teams:10,quantity:11,people:1},
 {id:'k-weld',teams:10,quantity:11,peopleCell:'B61'},
 {id:'k-meta-cover',teams:20,quantity:19,peopleCell:'B82'},
 {id:'k-meta-base',teams:22,quantity:21,peopleCell:'B82'},
 {id:'k-print',teams:16,quantity:15,peopleCell:'B71'},
 {id:'k-assembly',teams:6,quantity:5,peopleCell:'B96'},
 {id:'a-inj',teams:33,quantity:34,peopleCell:'B58'},
 {id:'a-base-inj',teams:33,quantity:34,people:1},
 {id:'a-print',teams:39,quantity:38,peopleCell:'B72'},
 {id:'a-file-meta-cover',teams:43,quantity:42,peopleCell:'B83'},
 {id:'a-file-meta-base',teams:45,quantity:44,peopleCell:'B83'},
 {id:'a-assembly',teams:29,quantity:28,peopleCell:'B97'},
 {id:'b-meta',teams:52,quantity:51,peopleCell:'B84'},
];
const numeric=(address:string)=>typeof source.cells[address]?.v==='number'?source.cells[address].v as number:undefined;
export function applyWorkbookReference(data:Data):Data{
 if(data.workbookImportRevision===workbookReferenceRevision)return data;
 const dates=Object.entries(source.cells).flatMap(([address,cell])=>{
  const match=/^([A-Z]+)3$/.exec(address);
  return match&&columnIndex(match[1])>=16&&typeof cell.v==='string'&&/^\d{4}-\d\d-\d\dT/.test(cell.v)?[{column:match[1],date:cell.v.slice(0,10)}]:[];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const rules:Override[]=[];
 for(const mapping of mappings){
  if(!data.operations.some(op=>op.id===mapping.id))continue;
  let previous:Override|undefined;
  for(const {column,date} of dates){
   const sourceShifts=numeric(column+mapping.teams)??0,shifts=Math.ceil(sourceShifts);
   if(sourceShifts<0||sourceShifts>3)throw Error('Nombre de postes invalide : '+column+mapping.teams);
   const quantity=numeric(column+mapping.quantity),people=mapping.people??numeric(mapping.peopleCell!);
   // A workbook half-post is one resource used for half the shift. Keep the
   // physical team count integral and reduce hours and output, not headcount.
   const fraction=shifts?sourceShifts/shifts:1;
   const rule:Override={operation:mapping.id,from:date,to:date,shifts,closed:false,workSaturday:true,workSunday:true,
    ...(quantity&&quantity>0?{quantityPerShift:Math.floor(quantity*fraction)}:{}),...(people!==undefined?{operators:people}:{}),hours:data.operations.find(op=>op.id===mapping.id)!.hours*fraction};
   const same=previous&&previous.to===addDays(date,-1)&&previous.shifts===rule.shifts&&previous.quantityPerShift===rule.quantityPerShift&&previous.operators===rule.operators&&previous.hours===rule.hours;
   if(same)previous!.to=date;else {rules.push(rule);previous=rule}
  }
 }
 // A zero factory total denotes a common shutdown, not invented production.
 let closure:Override|undefined;
 for(const {column,date} of dates){
  if(numeric(column+'116')!==0){closure=undefined;continue}
  if(closure&&closure.to===addDays(date,-1))closure.to=date;
  else {closure={from:date,to:date,closed:true,calendarId:'workbook-'+source.id+'-'+date,calendarLabel:source.name};rules.push(closure)}
 }
 return {...data,settings:{...data.settings,start:source.from},overrides:[...data.overrides,...rules],workbookImportRevision:workbookReferenceRevision};
}
// Explicit "back to the Excel schedule": drops every dated rule that targets a
// process driven by the workbook (fixed posts, weekly staffing, manual team
// changes) and the workbook closures, then re-applies the workbook as-is.
// Orders, stocks, actuals, receipts and saved versions are left untouched.
export function resetToWorkbookSchedule(data:Data):Data{
 const mapped=new Set(mappings.map(m=>m.id));
 const overrides=data.overrides.filter(rule=>!(rule.operation&&mapped.has(rule.operation))&&!rule.calendarId?.startsWith('workbook-'));
 const {workforceTarget:_target,weeklyStaffing:_weekly,...settings}=data.settings;
 const clean:Data={...data,overrides,settings:settings as Data['settings'],workbookImportRevision:undefined,workforceTargetRevision:'workbook-schedule-'+source.id};
 return applyWorkbookReference(clean);
}
