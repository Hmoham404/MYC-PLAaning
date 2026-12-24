// @vitest-environment jsdom
import {it,expect,afterEach,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import PlanDashboard from './PlanDashboard';
import {plan,params} from './engine';
import {workRegimeRules} from './workRegime';
import type {Data} from './model';
import type {AutoCandidate} from './autoPlanning';
afterEach(cleanup);
const fixture=():Data=>({products:[{id:'p',name:'KIKO',reference:'p',customer:'KIKO',finished:'out'}],operations:[{id:'op',product:'p',name:'Injection',department:'Injection',output:'out',inputs:[],machines:['P'],capacity:100,operators:1,shifts:2,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0}],orders:[{id:'C',product:'p',quantity:10000,etd:'2027-01-15',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:14,available:10,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,weeklyStaffing:true,skillCapacity:{},dispatch:'earliest'},overrides:[{operation:'op',from:'2027-01-04',to:'2027-01-10',shifts:2,fixedShifts:true,quantityPerShift:100}],actuals:[],receipts:[]});
function show(data:Data){const onApply=vi.fn(),onExport=vi.fn();render(<PlanDashboard candidate={{id:'test',data,plan:plan(data)} as AutoCandidate} onApply={onApply} onExport={onExport} onEdit={()=>{}} onClose={()=>{}} canEdit/>);return {onApply,onExport}}
it('ouvre les deux fenêtres, remet un jour fermé au travail puis modifie la quantité et la durée de sa case',()=>{
 const data=fixture();data.overrides.push({from:'2027-01-04',to:'2027-01-08',closed:true});const {onApply,onExport}=show(data);
 fireEvent.click(screen.getByRole('button',{name:'Configurer le jour 2027-01-05'}));expect(screen.getByRole('dialog',{name:'Configurer le jour'})).toBeTruthy();expect((screen.getByLabelText('Statut du jour') as HTMLSelectElement).value).toBe('leave');
 fireEvent.change(screen.getByLabelText('Statut du jour'),{target:{value:'work'}});fireEvent.click(screen.getByRole('button',{name:'Appliquer le jour'}));expect(screen.queryByRole('dialog')).toBeNull();
 let button=screen.getByRole('button',{name:'KIKO · Injection 2027-01-05 : 2 équipes'});expect(button.title).toContain('200 pcs');
 fireEvent.click(button);expect(screen.getByRole('dialog',{name:'Modifier la case du planning'})).toBeTruthy();expect((screen.getByLabelText('Postes affectés à la case') as HTMLInputElement).value).toBe('2');
 fireEvent.change(screen.getByLabelText('Quantité par poste de la case'),{target:{value:'250'}});fireEvent.change(screen.getByLabelText('Durée par poste de la case'),{target:{value:'07:00'}});expect(onApply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Mettre à jour la case'}));expect(screen.queryByRole('dialog')).toBeNull();button=screen.getByRole('button',{name:'KIKO · Injection 2027-01-05 : 2 équipes'});expect(button.title).toContain('500 pcs');
 fireEvent.click(screen.getByRole('button',{name:'Configurer le jour 2027-01-06'}));fireEvent.change(screen.getByLabelText('Statut du jour'),{target:{value:'rest'}});fireEvent.click(screen.getByRole('button',{name:'Appliquer le jour'}));
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));const saved=onExport.mock.calls[0][0] as Data;expect(params(saved,saved.operations[0],'2027-01-05').hours).toBe(7);expect(plan(saved).cells['op|2027-01-06'].quantity).toBe(0);expect(plan(saved).cells['op|2027-01-07'].quantity).toBe(0);
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));expect(onApply).toHaveBeenCalledTimes(1);
});
it('reste dans la fenêtre si les 48 h sont dépassées et annule sans modifier le planning',()=>{
 const data=fixture();data.overrides.push(...workRegimeRules(data,'2027-01-04','2027-01-10',6));const {onExport}=show(data);
 fireEvent.click(screen.getByRole('button',{name:'KIKO · Injection 2027-01-05 : 2 équipes'}));fireEvent.change(screen.getByLabelText('Durée par poste de la case'),{target:{value:'09:00'}});fireEvent.click(screen.getByRole('button',{name:'Mettre à jour la case'}));
 expect(screen.getByRole('dialog')).toBeTruthy();expect(screen.getByRole('alert').textContent).toContain('48 h');fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));expect(params(onExport.mock.calls[0][0],data.operations[0],'2027-01-05').hours).toBe(8);
});
