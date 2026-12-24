// @vitest-environment jsdom
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import PlanDashboard from './PlanDashboard';
import {plan,params} from './engine';
import type {Data} from './model';
import type {AutoCandidate} from './autoPlanning';
afterEach(cleanup);
const fixture=():Data=>({products:[{id:'p',name:'KIKO',customer:'KIKO',reference:'p',finished:'out'}],operations:[{id:'op',product:'p',name:'Injection',department:'Injection',output:'out',inputs:[],machines:['P'],capacity:100,operators:1,shifts:2,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0}],orders:[{id:'C',product:'p',quantity:10000,etd:'2027-01-15',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:14,available:10,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{},dispatch:'earliest'},overrides:[{operation:'op',from:'2027-01-04',to:'2027-01-10',shifts:2,fixedShifts:true,quantityPerShift:100}],actuals:[],receipts:[]});
it('applique cinq jours de 9 h 36 à la semaine choisie et conserve le régime enregistré',()=>{
 const data=fixture(),onApply=vi.fn();render(<PlanDashboard candidate={{id:'test',data,plan:plan(data)} as AutoCandidate} onApply={onApply} onEdit={()=>{}} onExport={()=>{}} onClose={()=>{}} canEdit/>);
 fireEvent.change(screen.getByLabelText('Jours de travail de la semaine'),{target:{value:'5'}});
 expect((screen.getByLabelText('Durée quotidienne par équipe') as HTMLInputElement).value).toBe('9 h 36');expect(screen.getByLabelText('Durée hebdomadaire par équipe').textContent).toContain('48 h');
 fireEvent.click(screen.getByRole('button',{name:'Appliquer les horaires'}));
 expect(screen.getByRole('button',{name:'KIKO · Injection 2027-01-04 : 2 équipes'}).title).toContain('240 pcs');
 expect(screen.getByRole('button',{name:'KIKO · Injection 2027-01-09 : 0 équipes'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));const saved=onApply.mock.calls[0][0] as Data;
 expect(saved.settings.weeklyStaffing).toBe(true);expect(saved.overrides.find(rule=>rule.workRegime)).toMatchObject({from:'2027-01-04',to:'2027-01-10',workRegime:{days:5}});
 expect(params(saved,saved.operations[0],'2027-01-04').hours).toBe(9.6);expect(params(saved,saved.operations[0],'2027-01-11').hours).toBe(8);
});
it('applique six jours de huit heures à tout le planning sans ouvrir les dimanches',()=>{
 const data=fixture(),onExport=vi.fn();render(<PlanDashboard candidate={{id:'test',data,plan:plan(data)} as AutoCandidate} onApply={()=>{}} onEdit={()=>{}} onExport={onExport} onClose={()=>{}} canEdit/>);
 fireEvent.change(screen.getByLabelText('Période des paramètres département'),{target:{value:'horizon'}});
 expect((screen.getByLabelText('Durée quotidienne par équipe') as HTMLInputElement).value).toBe('8 h');fireEvent.click(screen.getByRole('button',{name:'Appliquer les horaires'}));
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));const saved=onExport.mock.calls[0][0] as Data;
 expect(saved.overrides.find(rule=>rule.workRegime)).toMatchObject({from:'2027-01-04',to:'2027-01-17',workRegime:{days:6}});
 expect(plan(saved).cells['op|2027-01-09'].quantity).toBe(200);expect(plan(saved).cells['op|2027-01-16'].quantity).toBeGreaterThan(0);expect(plan(saved).cells['op|2027-01-17'].quantity).toBe(0);
});
