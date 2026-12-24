import {expect,it} from 'vitest';
import {draftClientRouting,registerClientRouting,emptyRoutingOperation} from './clientRouting';
import {appendClientOrder} from './autoPlanning';
import {plan} from './engine';
import {fresh} from './persistence';
import type {Data} from './model';

it('copie une gamme à branches sans copier les stocks, commandes, réalisés ou capacités physiques',()=>{
 const data=fresh(),before=JSON.stringify(data),draft=draftClientRouting(data,'kiko','client-test');
 draft.product={...draft.product,customer:'ACME',name:'Boîtier',reference:'AC-01'};
 const assembly=draft.operations.find(op=>op.output===draft.product.finished)!;
 expect(assembly.inputs).toHaveLength(2);
 expect(draft.operations.every(op=>op.initial===0&&op.product==='client-test')).toBe(true);
 expect(draft.operations.every(op=>op.inputs.every(input=>draft.operations.some(parent=>parent.output===input.item)))).toBe(true);
 expect(draft.operations.find(op=>op.department==='Métallisation')?.machines).toEqual(['META-01']);
 const {data:next,product}=registerClientRouting(data,draft);
 expect(product.customer).toBe('ACME');expect(next.products).toHaveLength(data.products.length+1);
 expect(next.orders).toBe(data.orders);expect(next.actuals).toBe(data.actuals);expect(next.overrides).toBe(data.overrides);
 expect(next.receipts).toBe(data.receipts);expect(next.clients).toContain('ACME');expect(JSON.stringify(data)).toBe(before);
 expect(()=>registerClientRouting(next,draft)).toThrow('existe');
});

it('refuse les cycles, les étapes non reliées et les machines manquantes',()=>{
 const data=fresh(),draft=draftClientRouting(data,'kiko','invalid');draft.product.customer='ACME';draft.product.name='Boîtier';
 const cycle=structuredClone(draft);cycle.operations[0].inputs=[{item:cycle.product.finished,quantity:1}];
 expect(()=>registerClientRouting(data,cycle)).toThrow('Cycle');
 const orphan=structuredClone(draft),op=emptyRoutingOperation(orphan.product.id,9);op.machines=['EXISTING'];orphan.operations.push(op);
 expect(()=>registerClientRouting(data,orphan)).toThrow('Reliez');
 const missing=structuredClone(draft);missing.operations[0].machines=[];
 expect(()=>registerClientRouting(data,missing)).toThrow('machines');
 const raw=draftClientRouting(data);raw.product.name='Nouveau';raw.product.customer='ACME';
 expect(()=>registerClientRouting(data,raw)).toThrow('machines');
});

it('planifie une commande du nouveau client avec la même machine et sans double affectation',()=>{
 const seed=fresh(),source=seed.operations.find(op=>op.id==='k-assembly')!;
 const data:Data={...seed,products:[seed.products[0]],operations:[{...source,inputs:[],initial:0,capacity:100,operators:1,shifts:1}],orders:[{id:'EXISTANTE',product:'kiko',quantity:100,etd:'2027-01-06',priority:3,margin:0,delivered:0}],settings:{...seed.settings,start:'2027-01-04',days:5,available:10,support:0,absence:0},overrides:[],actuals:[],receipts:[]};
 const draft=draftClientRouting(data,'kiko','new');draft.product.customer='ACME';draft.product.name='Boîtier';
 draft.operations[0].machines=['ass-k'];
 const registered=registerClientRouting(data,draft);
 expect(registered.data.operations.at(-1)!.machines).toEqual(['ASS-K']);
 const next=appendClientOrder(registered.data,{id:'ACME-1',customer:'ACME',product:registered.product.id,quantity:100,etd:'2027-01-06',priority:3,margin:0,delivered:0}),result=plan(next);
 expect(result.orders.every(order=>order.remaining===0)).toBe(true);
 for(const date of result.dates)expect(Object.values(result.cells).filter(cell=>cell.date===date).reduce((n,cell)=>n+cell.quantity,0)).toBeLessThanOrEqual(100);
});
