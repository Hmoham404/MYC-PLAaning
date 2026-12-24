import type {Data,Operation,Product} from './model';
import {registerClient} from './autoPlanning';
import {topological,validate} from './engine';

export type ClientRoutingDraft={product:Product;operations:Operation[]};

export function emptyRoutingOperation(product:string,index:number):Operation{
 const id=product+'-step-'+index+'-'+crypto.randomUUID();
 return {id,product,name:'Processus '+index,department:'Assemblage',output:id+'-stock',inputs:[],machines:[],capacity:1,operators:1,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0};
}

export function draftClientRouting(data:Data,templateId?:string,id='client-'+crypto.randomUUID()):ClientRoutingDraft{
 const template=data.products.find(p=>p.id===templateId);
 const originals=template?data.operations.filter(op=>op.product===template.id):[];
 const outputs=new Map(originals.map((op,i)=>[op.output,id+'-stock-'+(i+1)]));
 const operations:Operation[]=originals.length?originals.map((op,i)=>({...structuredClone(op),id:id+'-step-'+(i+1),product:id,output:outputs.get(op.output)!,initial:0,inputs:op.inputs.map(input=>({...input,item:outputs.get(input.item)||input.item}))})):[emptyRoutingOperation(id,1)];
 return {product:{id,name:'',reference:'',customer:'',finished:outputs.get(template?.finished||'')||operations.at(-1)!.output},operations};
}

export function registerClientRouting(data:Data,draft:ClientRoutingDraft):{data:Data;product:Product}{
 const product={...draft.product,name:draft.product.name.trim(),customer:draft.product.customer.trim(),reference:draft.product.reference.trim()||draft.product.name.trim()};
 if(!product.name||product.name.length>120||!product.customer||product.customer.length>120||product.reference.length>120)throw Error('Renseignez le client et le nom du produit (120 caractères maximum).');
 if(data.products.some(p=>p.id===product.id))throw Error('Cette gamme existe déjà.');
 if(data.products.some(p=>p.customer.toLocaleLowerCase()===product.customer.toLocaleLowerCase()&&p.name.toLocaleLowerCase()===product.name.toLocaleLowerCase()))throw Error('Ce client possède déjà un produit de ce nom.');
 if(!draft.operations.length)throw Error('Ajoutez au moins un processus.');
 const existingMachines=new Map(data.operations.flatMap(op=>op.machines.map(machine=>[machine.toLocaleLowerCase(),machine] as const)));
 const operations=structuredClone(draft.operations).map(op=>({...op,product:product.id,name:op.name.trim(),department:op.department.trim(),machines:op.machines.map(machine=>existingMachines.get(machine.trim().toLocaleLowerCase())||machine.trim())}));
 const outputs=new Set(operations.map(op=>op.output));
 if(!outputs.has(product.finished))throw Error('Choisissez le processus qui fournit le produit fini.');
 for(const op of operations){
  if(!op.name||!op.department||!op.output)throw Error('Renseignez le nom et le département de chaque processus.');
  if(!op.machines.length||op.machines.some(m=>!m)||new Set(op.machines).size!==op.machines.length)throw Error('Renseignez les machines du processus « '+op.name+' ».');
  if(![op.capacity,op.operators,op.shifts,op.yield,op.scrap,op.transfer,op.setupHours,op.hours,op.safety,op.initial].every(Number.isFinite)||!Number.isInteger(op.shifts)||!Number.isInteger(op.operators)||!Number.isSafeInteger(op.initial)||!Number.isSafeInteger(op.safety)||op.transfer<1||op.setupHours<0||op.setupHours>=op.hours||op.hours>12||op.safety<0)throw Error('Vérifiez les paramètres du processus « '+op.name+' ».');
  if(op.capacityMode==='cycle'&&(!Number.isFinite(op.cycleSeconds)||op.cycleSeconds!<=0||!Number.isSafeInteger(op.piecesPerCycle)||op.piecesPerCycle!<1||!Number.isFinite(op.pauseHours??0)||(op.pauseHours??0)<0||(op.pauseHours??0)>=op.hours-op.setupHours))throw Error('Vérifiez le cycle et les pauses de « '+op.name+' ».');
  if(op.inputs.some(input=>!outputs.has(input.item)||!Number.isFinite(input.quantity)||input.quantity<=0)||new Set(op.inputs.map(input=>input.item)).size!==op.inputs.length)throw Error('Vérifiez les étapes consommées par « '+op.name+' ».');
 }
 topological(operations);
 const used=new Set<string>();
 function visit(output:string){if(used.has(output))return;used.add(output);operations.find(op=>op.output===output)?.inputs.forEach(input=>visit(input.item))}
 visit(product.finished);
 if(operations.some(op=>!used.has(op.output)))throw Error('Reliez tous les processus au produit fini, ou retirez les étapes inutilisées.');
 const registered=registerClient(data,product.customer);
 product.customer=registered.clients!.find(c=>c.toLocaleLowerCase()===product.customer.toLocaleLowerCase())!;
 const next={...registered,products:[...registered.products,product],operations:[...registered.operations,...operations]};
 validate(next);
 return {data:next,product};
}
