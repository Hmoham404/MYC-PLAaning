// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import PlanDashboard from './PlanDashboard';
import {generateAutoPlan} from './autoPlanning';
import {plan} from './engine';
import type {Data} from './model';
afterEach(cleanup);
const fixture=():Data=>({products:[{id:'p',name:'KIKO',customer:'KIKO',reference:'REF',finished:'finished'}],operations:[{id:'a',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['ASS-1'],capacity:100,operators:1,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0}],orders:[{id:'BC-1',product:'p',quantity:300,etd:'2027-01-08',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:5,available:3,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{}},overrides:[],actuals:[],receipts:[]});
function show(){const candidate=generateAutoPlan(fixture(),{maxShifts:1,allowSaturday:false})[0];const onApply=vi.fn(),onExport=vi.fn();render(<PlanDashboard candidate={candidate} onApply={onApply} onExport={onExport} onEdit={()=>{}} onClose={()=>{}} canEdit/>);return {candidate,onApply,onExport}}
it('modifie le stock initial du tableau et recalcule les besoins sans accepter un stock invalide',()=>{
 const {candidate,onExport,onApply}=show();
 const input=screen.getByLabelText('Stock initial tableau KIKO · Assemblage') as HTMLInputElement;
 fireEvent.change(input,{target:{value:'300'}});
 fireEvent.blur(input);
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));
 const updated=onExport.mock.calls[0][0] as Data;
 expect(updated.operations[0].initial).toBe(300);expect(candidate.data.operations[0].initial).toBe(0);
 expect(plan(updated).assignments).toHaveLength(0);expect(plan(updated).orders[0].remaining).toBe(0);
 fireEvent.change(input,{target:{value:'-1'}});expect(input.getAttribute('aria-invalid')).toBe('true');
 fireEvent.blur(input);expect(input.value).toBe('300');
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));expect(onApply.mock.calls[0][0].operations[0].initial).toBe(300);
});
it('masque et rouvre la simulation sans perdre les paramètres choisis',()=>{
 const {onExport}=show();
 fireEvent.change(screen.getByLabelText('Équipes semaine · Assemblage'),{target:{value:'0'}});
 fireEvent.click(screen.getByRole('button',{name:'Masquer la simulation'}));
 expect(document.getElementById('planning-simulation')?.hidden).toBe(true);
 expect(document.querySelector('.pd-layout-wide')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));
 expect(plan(onExport.mock.calls[0][0]).orders[0].remaining).toBe(300);
 fireEvent.click(screen.getByRole('button',{name:'Afficher la simulation'}));
 expect(document.getElementById('planning-simulation')?.hidden).toBe(false);
 expect((screen.getByLabelText('Équipes semaine · Assemblage') as HTMLSelectElement).value).toBe('0');
});
it('ouvre les commandes dans un espace séparé et revient au planning sélectionné',()=>{
 show();expect(screen.queryByRole('heading',{name:/Commandes clients/})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:/Commandes clients/}));
 expect(screen.getByRole('heading',{level:1,name:'Commandes clients'})).toBeTruthy();
 expect(screen.queryByRole('table',{name:'Planning mensuel par équipes'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Voir commande BC-1'}));
 expect(screen.getByRole('table',{name:'Planning mensuel par équipes'})).toBeTruthy();
 expect(screen.getByLabelText('Commande affichée').getAttribute('value')|| (screen.getByLabelText('Commande affichée') as HTMLSelectElement).value).toBe('BC-1');
});
it('présente les équipes par mois et ne fabrique pas un réalisé manquant',()=>{
 show();expect(screen.getByRole('table',{name:'Planning mensuel par équipes'})).toBeTruthy();expect(screen.getByText('Bilan J−1 par atelier')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Date du bilan J−1'),{target:{value:'2027-01-04'}});
 const bilan=screen.getByRole('table',{name:'Bilan par atelier'});expect(bilan.textContent).toContain('—');expect(bilan.textContent).not.toContain('+0');
});
it('recalcule les postes du département sans afficher l’ancien réglage ciblé ni modifier le candidat',()=>{
 const {candidate,onApply}=show();const original=JSON.stringify(candidate.data);
 expect(screen.queryByText('Réglage ciblé · atelier / dates')).toBeNull();expect(screen.queryByText('Impact estimé')).toBeNull();expect(screen.queryByRole('button',{name:'Réinitialiser la simulation'})).toBeNull();
 fireEvent.change(screen.getByLabelText('Équipes semaine · Assemblage'),{target:{value:'0'}});
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));expect(plan(onApply.mock.calls[0][0]).orders[0].remaining).toBe(300);
 fireEvent.change(screen.getByLabelText('Équipes semaine · Assemblage'),{target:{value:'1'}});
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));expect(plan(onApply.mock.calls[1][0]).orders[0].remaining).toBe(0);expect(JSON.stringify(candidate.data)).toBe(original);
});
it('exporte les effectifs et fermetures de la simulation affichée',()=>{
 const {onExport}=show();fireEvent.change(screen.getByLabelText('Équipes semaine · Assemblage'),{target:{value:'0'}});
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));expect(onExport.mock.calls[0][0].settings.available).toBe(3);expect(plan(onExport.mock.calls[0][0]).orders[0].remaining).toBe(300);
 fireEvent.click(screen.getByText('Jours fériés / Congés'));fireEvent.change(screen.getByLabelText('Fermeture simulation au'),{target:{value:'2027-01-08'}});fireEvent.click(screen.getByRole('button',{name:'Ajouter la fermeture'}));
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));expect(onExport.mock.calls[1][0].overrides.at(-1)).toMatchObject({closed:true,from:'2027-01-04',to:'2027-01-08'});
});

it('affiche plusieurs produits ensemble, conserve la sélection entre les périodes et exporte le même scénario',()=>{
 const data=fixture();data.products.push({id:'q',name:'AROMA',customer:'AROMA',reference:'A',finished:'aroma'});
 data.operations.push({...data.operations[0],id:'b',product:'q',name:'Peinture AROMA',department:'Peinture',output:'aroma',machines:['AR-1']});
 data.orders.push({...data.orders[0],id:'BC-2',product:'q',quantity:100});
 const candidate=generateAutoPlan(data,{maxShifts:1,allowSaturday:false})[0],onExport=vi.fn();
 render(<PlanDashboard candidate={candidate} onApply={()=>{}} onExport={onExport} onEdit={()=>{}} onClose={()=>{}} canEdit/>);
 const products=screen.getByRole('group',{name:'Produits affichés'});
 const kiko=within(products).getByRole('button',{name:'KIKO'}),aroma=within(products).getByRole('button',{name:'AROMA'});
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));const before=JSON.stringify(onExport.mock.calls[0][0]);
 fireEvent.click(aroma);expect(kiko.getAttribute('aria-pressed')).toBe('true');expect(aroma.getAttribute('aria-pressed')).toBe('true');
 let grid=screen.getByRole('table',{name:'Planning mensuel par équipes'});expect(grid.textContent).toContain('AROMA');expect(grid.textContent).toContain('KIKO');
 fireEvent.click(screen.getByRole('button',{name:'Trimestre'}));expect(screen.getByRole('table',{name:'Planning trimestriel par équipes'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Année'}));grid=screen.getByRole('table',{name:'Planning annuel par équipes'});expect(grid.textContent).toContain('AROMA');
 fireEvent.click(screen.getByRole('button',{name:'Période suivante'}));expect(screen.getByText('2028',{exact:true})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));expect(JSON.stringify(onExport.mock.calls[1][0])).toBe(before);
 fireEvent.click(kiko);expect(kiko.getAttribute('aria-pressed')).toBe('false');expect(aroma.getAttribute('aria-pressed')).toBe('true');
 expect(screen.getByRole('table',{name:'Planning annuel par équipes'}).textContent).not.toContain('KIKO');
 fireEvent.click(aroma);expect(aroma.getAttribute('aria-pressed')).toBe('true');
});


it('sélectionne une semaine au calendrier et règle chaque département indépendamment',()=>{
 const data=fixture();data.settings.days=14;
 data.operations.push({...data.operations[0],id:'inj',name:'Cover injecté',department:'Injection',output:'cover',machines:['INJ-1']},{...data.operations[0],id:'meta',name:'Cover métallisé',department:'Métallisation',output:'meta',machines:['META-1']});
 const candidate=generateAutoPlan(data,{maxShifts:1,allowSaturday:false})[0],onExport=vi.fn();
 render(<PlanDashboard candidate={candidate} onApply={()=>{}} onExport={onExport} onEdit={()=>{}} onClose={()=>{}} canEdit/>);
 fireEvent.click(screen.getByRole('button',{name:'Simuler la semaine S01 du 2027-01-04'}));
 fireEvent.change(screen.getByLabelText('Équipes semaine · Injection'),{target:{value:'3'}});
 fireEvent.change(screen.getByLabelText('Équipes semaine · Métallisation'),{target:{value:'1'}});
 fireEvent.change(screen.getByLabelText('Équipes semaine · Assemblage'),{target:{value:'1'}});
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));const exported=onExport.mock.calls[0][0] as Data;
 expect(exported.overrides.slice(-3)).toEqual([{operation:'inj',from:'2027-01-04',to:'2027-01-10',shifts:3,fixedShifts:true},{operation:'meta',from:'2027-01-04',to:'2027-01-10',shifts:1,fixedShifts:true},{operation:'a',from:'2027-01-04',to:'2027-01-10',shifts:1,fixedShifts:true}]);
 fireEvent.click(screen.getByRole('button',{name:'Mettre ces produits au repos cette semaine'}));
 expect((screen.getByLabelText('Équipes semaine · Injection') as HTMLSelectElement).value).toBe('0');
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));const rest=plan(onExport.mock.calls[1][0]);expect(rest.cells['a|2027-01-04'].planned).toBe(0);
 fireEvent.change(screen.getByLabelText('Semaine à simuler'),{target:{value:'2027-01-11'}});
 expect((screen.getByLabelText('Équipes semaine · Injection') as HTMLSelectElement).value).toBe('auto');
});

it('configure un congé depuis la date du calendrier puis le retire',()=>{
 const {onExport}=show();fireEvent.click(screen.getByRole('button',{name:'Configurer le jour 2027-01-05'}));
 expect(screen.getByRole('dialog',{name:'Configurer le jour'})).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Statut du jour'),{target:{value:'leave'}});fireEvent.click(screen.getByRole('button',{name:'Appliquer le jour'}));fireEvent.click(screen.getByRole('button',{name:'Exporter'}));
 const closed=onExport.mock.calls[0][0] as Data;expect(closed.overrides.at(-1)).toMatchObject({from:'2027-01-05',to:'2027-01-05',closed:true,calendarLabel:'Congé'});expect(plan(closed).cells['a|2027-01-05'].planned).toBe(0);
 fireEvent.click(screen.getByRole('button',{name:'Retirer Congé du 2027-01-05'}));fireEvent.click(screen.getByRole('button',{name:'Exporter'}));expect((onExport.mock.calls[1][0] as Data).overrides.some(v=>v.closed)).toBe(false);
});

it('applique la cible journalière au scénario exporté sans remplacer les effectifs calculés',()=>{
 const {onExport}=show();fireEvent.change(screen.getByLabelText('Effectif minimum cible'),{target:{value:'2'}});fireEvent.change(screen.getByLabelText('Effectif maximum cible'),{target:{value:'3'}});fireEvent.click(screen.getByRole('button',{name:'Recalculer le planning'}));
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));const data=onExport.mock.calls[0][0] as Data;expect(data.settings.workforceTarget).toEqual({min:2,max:3});expect(Object.values(plan(data).workforce).every(w=>w.used<=3)).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Désactiver la cible'}));fireEvent.click(screen.getByRole('button',{name:'Exporter'}));expect((onExport.mock.calls[1][0] as Data).settings.workforceTarget).toBeUndefined();
});
