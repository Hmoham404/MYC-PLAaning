// @vitest-environment jsdom
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import AutoPlanner from './AutoPlanner';
import type {Data} from './model';
import {plan} from './engine';
import seed from './seed.json';
import {restore} from './AutoPlanner';
import {workbookOrderReset} from './workbookOrders';
import App from './App';
import {localKey} from './persistence';
import workbookSource from './workbook-source.json';
afterEach(()=>{cleanup();localStorage.clear();history.replaceState(null,'','/')});
const fixture=():Data=>({products:[{id:'p',name:'KIKO',customer:'KIKO',reference:'REF',finished:'finished'}],operations:[{id:'a',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['ASS-1'],capacity:100,operators:1,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0}],orders:[],settings:{start:'2027-01-04',days:10,available:3,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{}},overrides:[],actuals:[],receipts:[]});
it('inclut la commande saisie sans étape Ajouter, conserve les autres et ouvre le bon produit',async()=>{
 const data=fixture();data.orders=[{id:'ANCIENNE',product:'p',quantity:100,etd:'2027-01-08',priority:3,margin:0,delivered:0}];data.products.push({id:'q',name:'AROMA',customer:'AROMA',reference:'AR',finished:'q-finished'});data.operations.push({...data.operations[0],id:'q-op',product:'q',output:'q-finished',machines:['ASS-Q']});const onApply=vi.fn();
 render(<AutoPlanner data={data} canEdit onClose={()=>{}} onApply={onApply}/>);
 fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));
 fireEvent.change(screen.getByLabelText('Référence commande IA'),{target:{value:'NOUVELLE'}});fireEvent.change(screen.getByLabelText('Produit commande IA'),{target:{value:'q'}});fireEvent.change(screen.getByLabelText('Quantité commande IA'),{target:{value:'200'}});fireEvent.change(screen.getByLabelText('ETD commande IA'),{target:{value:'2027-01-08'}});
 fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));await waitFor(()=>expect(screen.getByLabelText('Commande affichée')).toBeTruthy());
 expect((screen.getByLabelText('Commande affichée') as HTMLSelectElement).value).toBe('NOUVELLE');expect(screen.getByText('Commande AROMA')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));const result=onApply.mock.calls[0][0] as Data;expect(result.orders.map(o=>o.id)).toEqual(['ANCIENNE','NOUVELLE']);expect(plan(result).assignments!.some(a=>a.order==='NOUVELLE')).toBe(true);
});
it('utilise le stock initial modifié dans le classeur pour couvrir une commande sans fabrication',async()=>{
 localStorage.setItem('myc-exact-workbook-'+workbookSource.id,JSON.stringify({overrides:{O7:25000}}));
 const data=fixture();data.products[0].id='kiko';data.products[0].finished='kiko-finished';data.operations[0]={...data.operations[0],id:'k-assembly',product:'kiko',output:'kiko-finished'};const onApply=vi.fn();
 render(<AutoPlanner data={data} canEdit onClose={()=>{}} onApply={onApply}/>);
 fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));
 expect((screen.getByLabelText('Stock initial k-assembly') as HTMLInputElement).value).toBe('25000');
 fireEvent.change(screen.getByLabelText('Référence commande IA'),{target:{value:'STOCK-ONLY'}});fireEvent.change(screen.getByLabelText('Quantité commande IA'),{target:{value:'20000'}});fireEvent.change(screen.getByLabelText('ETD commande IA'),{target:{value:'2027-01-08'}});
 fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(screen.getByLabelText('Calcul de la commande').textContent).toContain('20 000 pcs réservées');
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));const next=onApply.mock.calls[0][0] as Data;expect(next.operations[0].initial).toBe(25000);expect(plan(next).assignments).toHaveLength(0);expect(plan(next).orders[0].remaining).toBe(0);
});
it('saisit une commande, génère le travail, puis applique une proposition reproductible',async()=>{
 const onApply=vi.fn();render(<AutoPlanner data={fixture()} canEdit onClose={()=>{}} onApply={onApply}/>);
 fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));
 fireEvent.change(screen.getByLabelText('Référence commande IA'),{target:{value:'CLIENT-001'}});fireEvent.change(screen.getByLabelText('Quantité commande IA'),{target:{value:'300'}});fireEvent.change(screen.getByLabelText('ETD commande IA'),{target:{value:'2027-01-08'}});
 fireEvent.click(screen.getByRole('button',{name:'Ajouter à la demande'}));expect(screen.getByText('CLIENT-001')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));await waitFor(()=>expect(screen.getByText('Délai respecté')).toBeTruthy());
 expect(screen.getByRole('table',{name:'Planning mensuel par équipes'})).toBeTruthy();expect(screen.getByText('Effectif total')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));expect(onApply).toHaveBeenCalledTimes(1);expect(plan(onApply.mock.calls[0][0]).orders[0].remaining).toBe(0);
});
it('reprend les réceptions et fermetures saisies dans les règles',async()=>{
 const d=fixture();d.operations=[{...d.operations[0],id:'store',name:'Magasin',output:'raw',shifts:0,operators:0,machines:['STORE']},{...d.operations[0],inputs:[{item:'raw',quantity:1}]}];d.orders=[{id:'BC-1',product:'p',quantity:200,etd:'2027-01-08',priority:3,margin:0,delivered:0}];
 render(<AutoPlanner data={d} canEdit onClose={()=>{}} onApply={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));
 fireEvent.click(screen.getByRole('button',{name:'Règles métier'}));
 fireEvent.change(screen.getByLabelText('Quantité réception IA'),{target:{value:'200'}});fireEvent.click(screen.getByRole('button',{name:'Ajouter la réception'}));
 fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));await waitFor(()=>expect(screen.getByText('Délai respecté')).toBeTruthy());
 fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));fireEvent.click(screen.getByRole('button',{name:'Règles métier'}));fireEvent.change(screen.getByLabelText('Fermeture IA au'),{target:{value:'2027-01-13'}});fireEvent.click(screen.getByRole('button',{name:'Ajouter cette fermeture'}));
 fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));await waitFor(()=>expect(screen.getAllByText(/pcs non couvertes/).length).toBeGreaterThan(0));
});
it('ouvre la surface par son adresse, adopte et conserve le scénario sans remplacer la référence',async()=>{
 const d=fixture();d.orders=[{id:'BC-1',product:'p',quantity:200,etd:'2027-01-08',priority:3,margin:0,delivered:0}];localStorage.setItem(localKey,JSON.stringify({data:d,baseline:d,versions:[],scenarios:[]}));history.replaceState(null,'','/#plan-ia');
 render(<App/>);expect(screen.getByRole('table',{name:'Planning mensuel par équipes'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));
 fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Commandes / Règles'})).toBeNull());expect(screen.getByRole('button',{name:'Enregistrer le planning'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));
 await waitFor(()=>expect(JSON.parse(localStorage.getItem(localKey)!).scenarios).toHaveLength(1));
 const saved=JSON.parse(localStorage.getItem(localKey)!);expect(saved.baseline).toEqual(d);expect(plan(saved.data).orders[0].remaining).toBe(0);expect(window.location.hash).toBe('');
});
it('isole les modifications de la fenêtre et réserve l’enregistrement aux rôles autorisés',async()=>{
 const d=fixture();d.orders=[{id:'BC-1',product:'p',quantity:200,etd:'2027-01-08',priority:3,margin:0,delivered:0}];
 render(<AutoPlanner data={d} canEdit={false} onClose={()=>{}} onApply={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));
 fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Commandes / Règles'})).toBeNull());expect(screen.getByRole('button',{name:'Enregistrer le planning'})).toBeTruthy();
 expect((screen.getByRole('button',{name:'Enregistrer le planning'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Commandes / Règles'}));fireEvent.change(screen.getByLabelText('MOD Plan IA'),{target:{value:'0'}});expect(screen.getByRole('dialog',{name:'Commandes / Règles'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Fermer Commandes / Règles'}));expect((screen.getByRole('button',{name:'Enregistrer le planning'}) as HTMLButtonElement).disabled).toBe(true);
});

it('explique le blocage BELOTTI et ouvre directement sa réception dans les règles',async()=>{
 const data=fixture();data.products=[{id:'belotti',name:'BELOTTI',customer:'BELOTTI',reference:'B',finished:'finished'}];data.operations=[{...data.operations[0],id:'b-store',product:'belotti',name:'Magasin',department:'Magasin',output:'raw',shifts:0,operators:0,machines:['RECEPTION']},{...data.operations[0],id:'meta',product:'belotti',name:'Métallisation',department:'Métallisation',inputs:[{item:'raw',quantity:1}]}];data.orders=[{id:'B1',product:'belotti',quantity:200,etd:'2027-01-08',priority:3,margin:0,delivered:0}];
 render(<AutoPlanner data={data} canEdit onClose={()=>{}} onApply={()=>{}}/>);
 expect(screen.getByRole('region',{name:'Approvisionnements bloquants'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Renseigner une réception'}));
 expect((screen.getByLabelText('Composant réception IA') as HTMLSelectElement).value).toBe('raw');fireEvent.change(screen.getByLabelText('Quantité réception IA'),{target:{value:'200'}});fireEvent.click(screen.getByRole('button',{name:'Ajouter la réception'}));fireEvent.click(screen.getByRole('button',{name:'Générer le planning'}));
 await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(screen.queryByRole('region',{name:'Approvisionnements bloquants'})).toBeNull();expect(screen.getByText('Délai respecté')).toBeTruthy();
});

it('reprend les commandes du classeur dans le brouillon local au démarrage sans perdre les nouveaux ajouts ensuite',()=>{
 const data=structuredClone(seed) as Data;data.orders=[{id:'TEST-01',product:'kiko',quantity:100000,etd:'2027-01-20',priority:3,margin:7,delivered:0}];
 const first=restore(data,true);expect(first.data.orders).toHaveLength(19);expect(first.orderBackup.orders[0].id).toBe('TEST-01');expect(first.data.orderImportRevision).toBe(workbookOrderReset);
 const after={...first.data,orders:[...first.data.orders,{...data.orders[0],id:'NOUVELLE'}]};localStorage.setItem('myc-plan-ia-draft-v1',JSON.stringify({base:JSON.stringify(after),data:after,stockSignature:first.stockSignature}));expect(restore(after,true).data.orders).toHaveLength(20);expect(restore(data,false).data.orders[0].id).toBe('TEST-01');
});
