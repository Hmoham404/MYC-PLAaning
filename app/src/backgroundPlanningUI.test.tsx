// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlanDashboard from './PlanDashboard';
import {plan} from './engine';
import {calculatePlanning,type PlanningCalculation} from './planningCalculation';
import type {Data} from './model';
import type {AutoCandidate} from './autoPlanning';

class TestWorker{
 static instances:TestWorker[]=[];
 input!:Data;terminated=false;
 onmessage:((event:MessageEvent<PlanningCalculation>)=>void)|null=null;
 onerror:((event:ErrorEvent)=>void)|null=null;
 postMessage(data:Data){this.input=structuredClone(data)}
 terminate(){this.terminated=true}
 constructor(){TestWorker.instances.push(this)}
 finish(){this.onmessage?.({data:calculatePlanning(this.input)} as MessageEvent<PlanningCalculation>)}
}
afterEach(()=>{cleanup();vi.unstubAllGlobals();TestWorker.instances=[]});
const fixture=():Data=>({products:[{id:'p',name:'KIKO',customer:'KIKO',reference:'R',finished:'finished'}],operations:[{id:'a',product:'p',name:'Assemblage',department:'Assemblage',output:'finished',inputs:[],machines:['A'],capacity:100,operators:1,shifts:1,yield:1,scrap:0,transfer:1,setupHours:0,hours:8,safety:0,initial:0}],orders:[{id:'C',product:'p',quantity:600,etd:'2027-01-08',priority:3,margin:0,delivered:0}],settings:{start:'2027-01-04',days:5,available:3,absence:0,absenceMethod:'present',support:0,saturday:false,sunday:false,skillCapacity:{}},overrides:[],actuals:[],receipts:[]});
function show(){
 vi.stubGlobal('Worker',TestWorker);const data=fixture(),onApply=vi.fn(),onExport=vi.fn();
 render(<PlanDashboard candidate={{id:'working',data,plan:plan(data)} as AutoCandidate} canEdit onApply={onApply} onExport={onExport} onEdit={()=>{}} onClose={()=>{}}/>);
 return {onApply,onExport};
}
it('garde la saisie locale et fluide pendant le calcul, affiche l’attente et écarte un résultat périmé',async()=>{
 const {onApply,onExport}=show(),user=userEvent.setup();
 expect(screen.getByRole('status',{name:'Calcul du planning'}).textContent).toContain('Mise à jour du planning');
 act(()=>TestWorker.instances[0].finish());expect(screen.queryByRole('status',{name:'Calcul du planning'})).toBeNull();
 const input=screen.getByLabelText('Stock initial tableau KIKO · Assemblage') as HTMLInputElement;
 await user.clear(input);await user.type(input,'502');
 expect(input.value).toBe('502');expect(TestWorker.instances).toHaveLength(1);
 await user.tab();expect(TestWorker.instances).toHaveLength(2);
 expect(TestWorker.instances[1].input.operations[0].initial).toBe(502);
 expect((screen.getByRole('button',{name:'Enregistrer le planning'}) as HTMLButtonElement).disabled).toBe(true);
 expect((screen.getByRole('button',{name:'Exporter'}) as HTMLButtonElement).disabled).toBe(true);
 await user.clear(input);await user.type(input,'550');await user.keyboard('{Enter}');
 expect(input.value).toBe('550');expect(TestWorker.instances).toHaveLength(3);expect(TestWorker.instances[1].terminated).toBe(true);
 act(()=>TestWorker.instances[1].finish());expect(screen.getByRole('status',{name:'Calcul du planning'})).toBeTruthy();
 act(()=>TestWorker.instances[2].finish());expect(screen.queryByRole('status',{name:'Calcul du planning'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Exporter'}));expect(onExport.mock.calls[0][0].operations[0].initial).toBe(550);
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le planning'}));expect(onApply.mock.calls[0][0].operations[0].initial).toBe(550);
});
it('signale un échec sans enregistrer un ancien résultat et relance sur la correction suivante',()=>{
 show();act(()=>TestWorker.instances[0].onerror?.({preventDefault(){}} as ErrorEvent));
 expect(screen.getByRole('alert').textContent).toContain('Le calcul a échoué');expect(screen.queryByRole('status',{name:'Calcul du planning'})).toBeNull();
 expect((screen.getByRole('button',{name:'Enregistrer le planning'}) as HTMLButtonElement).disabled).toBe(true);
 const input=screen.getByLabelText('Stock initial tableau KIKO · Assemblage');fireEvent.change(input,{target:{value:'100'}});fireEvent.blur(input);
 expect(screen.getByRole('status',{name:'Calcul du planning'})).toBeTruthy();act(()=>TestWorker.instances[1].finish());
 expect(screen.queryByRole('alert')).toBeNull();expect((screen.getByRole('button',{name:'Enregistrer le planning'}) as HTMLButtonElement).disabled).toBe(false);
});
