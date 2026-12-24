import source from './mrp-source.json';
import type {Data,Operation} from './model';
import type {BomLine,MrpState} from './mrpModel';
import {isReceiptOperation} from './productionRules';
export const mrpRevision=source.id+'-parts-v1';
export const belottiVariants=['11600-CO','11600-FD','10000-CO','10000-FD'];
export function applyMrpReference(input:Data):Data{
 if(input.mrp)return input;
 const data=structuredClone(input);
 // Preserve the user's data and history. Old BELOTTI orders remain unclassified
 // until their model and component are explicitly selected in the MRP space.
 const belotti=data.products.find(p=>p.id==='belotti');
 if(belotti){belotti.routingConfirmed=false;for(const variant of belottiVariants){
  const id='belotti-'+variant.toLowerCase();if(data.products.some(p=>p.id===id))continue;
  const store=data.operations.find(op=>op.id==='b-store'),meta=data.operations.find(op=>op.id==='b-meta');if(!store||!meta)continue;
  const raw=id+'-raw',finished=id+'-finished';
  data.products.push({id,name:'BELOTTI '+variant.replace('-',' '),reference:variant,customer:belotti.customer,finished,routingConfirmed:true,materialProfile:variant});
  data.operations.push({...structuredClone(store),id:id+'-store',product:id,name:'Réception '+variant,output:raw,inputs:[],initial:0,supplyMode:'receipt'},
   {...structuredClone(meta),id:id+'-meta',product:id,name:'Métallisation '+variant,output:finished,inputs:[{item:raw,quantity:1}],initial:0});
 }}
 const aroma=data.products.find(p=>p.id==='aroma'),injection=data.operations.find(op=>op.id==='a-inj');
 if(aroma&&injection){
  injection.name='Cover injecté';injection.operators=1;aroma.routingConfirmed=false;
  for(const part of ['base','insert']){const id='a-'+part+'-inj';if(!data.operations.some(op=>op.id===id)){
   data.operations.push({...structuredClone(injection),id,output:id,initial:0,name:part==='base'?'Base injectée':'Insert injecté'});
   // The same physical press remains shared; no new machine is invented.
   data.overrides.push(...data.overrides.filter(rule=>rule.operation==='a-inj').map(rule=>({...rule,operation:id,operators:1})));
  }}
  data.overrides=data.overrides.map(rule=>rule.operation==='a-inj'?{...rule,operators:1}:rule);
 }
 const bom=(structuredClone(source.bom) as BomLine[]).map(line=>associateBomLine(line,data));
 const mrp:MrpState={revision:mrpRevision,sourceName:source.name,stockDate:source.stockDate,materials:structuredClone(source.materials) as MrpState['materials'],bom,
  noMaterialOperations:data.operations.filter(op=>isReceiptOperation(op)||op.department==='Soudure').map(op=>op.id)};
 return {...data,mrp};
}
export function routingIssues(data:Data,product:string):string[]{
 const p=data.products.find(p=>p.id===product),ops=data.operations.filter(op=>op.product===product),used=new Set<string>();
 function visit(output:string,path=new Set<string>()):boolean{if(path.has(output))return false;const op=ops.find(o=>o.output===output);if(!op)return false;used.add(output);return op.inputs.every(input=>visit(input.item,new Set(path).add(output)))}
 if(!p||!visit(p.finished))return ['Liaisons circulaires ou composants sans processus.'];
 return ops.filter(op=>!used.has(op.output)).map(op=>'Relier « '+op.name+' » au produit fini.');
}
export function confirmRouting(data:Data,product:string):Data{
 const issues=routingIssues(data,product);if(issues.length)throw Error(issues.join(' '));
 return {...data,products:data.products.map(p=>p.id===product?{...p,routingConfirmed:true}:p)};
}

export function associateBomLine(line:BomLine,data:Data):BomLine{
  const project=line.project.toUpperCase(),component=line.component.toUpperCase();let operation:string|undefined;
  if(project.startsWith('KIKO')){
   if(line.department.toUpperCase()==='INJECTION')operation=component.includes('30171')?'k-cover':component.includes('30172')?'k-base':component.includes('30173')?'k-insert':undefined;
   else if(line.department.toUpperCase()==='PRINTING')operation='k-print';
   else if(['ASSEMBLING','PACKAGING'].includes(line.department.toUpperCase()))operation='k-assembly';
   else if(line.department.toUpperCase()==='METALLIZATION')operation=component==='COVER'?'k-meta-cover':component==='BASE'?'k-meta-base':undefined;
  }else if(project==='AROMA ZONE YZA067A02'){
   if(line.department.toUpperCase()==='INJECTION')operation=component.startsWith('COVER')?'a-inj':component.startsWith('BASE')?'a-base-inj':component.startsWith('INSERT')?'a-insert-inj':undefined;
   else if(line.department.toUpperCase()==='SPRAYING')operation='a-paint';
   else if(line.department.toUpperCase()==='PACKAGING')operation='a-assembly';
  }else if(project.startsWith('BELOTTI ')){
   const variant=belottiVariants.find(v=>component.replaceAll(' ','')===v.replace('-',''));
   if(variant)operation='belotti-'+variant.toLowerCase()+'-meta';
  }
  return {...line,...(operation&&data.operations.some(op=>op.id===operation)?{operation}:{})};
}
