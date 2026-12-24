// @vitest-environment jsdom
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import OrderWorkspace from './OrderWorkspace';
import {ClosingStockPanel,ShiftProductionPanel} from './ProductionPanels';
import {plan} from './engine';
import type {Data,Order} from './model';
afterEach(cleanup);
const fixture=():Data=>({products:[{id:'p',name:'KIKO',reference:'K',customer:'KIKO',finished:'finished'}],operations:[{id:'a',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['ASS-1'],capacity:100,operators:1,shifts:3,yield:1,scrap:0,transfer:1,setupHours:0,hours:7.5,safety:0,initial:0}],orders:[{id:'C1',product:'p',quantity:100,etd:'2027-01-04',priority:3,margin:0,delivered:0},{id:'C2',product:'p',quantity:100,etd:'2027-01-05',priority:3,margin:0,delivered:0},{id:'C3',product:'p',quantity:100,etd:'2027-01-06',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:3,available:3,absence:0,absenceMethod:'present',support:0,saturday:true,sunday:true,skillCapacity:{}},actuals:[],receipts:[],overrides:[]});
it('affiche les trois commandes et ajoute un client puis une commande depuis le planning',async()=>{
 const data=fixture(),onAddClient=vi.fn(),onAddOrder=vi.fn(async(_data:Data,_order:Order)=>{});render(<OrderWorkspace data={data} result={plan(data)} productId="p" canEdit onSelect={()=>{}} onAddClient={onAddClient} onAddOrder={onAddOrder}/>);
 expect(screen.getByText('C1')).toBeTruthy();expect(screen.getByText('C2')).toBeTruthy();expect(screen.getByText('C3')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Ajouter un client'}));fireEvent.change(screen.getByLabelText('Nom du nouveau client'),{target:{value:'ACME'}});fireEvent.click(screen.getByRole('button',{name:'Ajouter le client'}));expect(onAddClient).toHaveBeenCalledWith('ACME');
 fireEvent.click(screen.getByRole('button',{name:'Nouvelle commande'}));fireEvent.change(screen.getByLabelText('Nouvelle référence commande'),{target:{value:'C4'}});fireEvent.change(screen.getByLabelText('Quantité nouvelle commande'),{target:{value:'200'}});fireEvent.click(screen.getByRole('button',{name:'Ajouter et recalculer le planning'}));
 await waitFor(()=>expect(onAddOrder).toHaveBeenCalledTimes(1));expect(onAddOrder.mock.calls[0][1]).toMatchObject({id:'C4',customer:'ACME',quantity:200});
});
it('présente les stocks après la date sélectionnée et les valeurs par équipe',()=>{
 const data=fixture(),result=plan(data);render(<><ClosingStockPanel data={data} result={result} product="p" date="2027-01-06" onDate={()=>{}}/><ShiftProductionPanel data={data} result={result} operation="a" date="2027-01-04" expanded/></>);
 expect(screen.getByRole('table',{name:'Stocks après le planning'})).toBeTruthy();expect(screen.getByRole('table',{name:'Quantités par équipe'})).toBeTruthy();expect(screen.getByText('Équipe 1')).toBeTruthy();
});

it('retire une commande choisie depuis sa ligne sans toucher aux autres',async()=>{
 const data=fixture(),onRemoveOrder=vi.fn(async(_data:Data,_id:string)=>{});render(<OrderWorkspace data={data} result={plan(data)} productId="p" canEdit onSelect={()=>{}} onRemoveOrder={onRemoveOrder}/>);
 fireEvent.click(screen.getByRole('button',{name:'Supprimer commande C2'}));await waitFor(()=>expect(onRemoveOrder).toHaveBeenCalledWith(data,'C2'));expect(data.orders).toHaveLength(3);
});
