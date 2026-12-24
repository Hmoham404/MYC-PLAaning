// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import QosPanel from './QosProductionPanel';
import raw from './workbook-source.json';
import {calculateWorkbook,type WorkbookSource} from './workbookEngine';
import type {QosRecord} from './qosActuals';
import WorkbookPlanning from './WorkbookPlanning';
afterEach(()=>{cleanup();localStorage.clear()});
it('compare la même date au plan, distingue manquant de zéro et expose les associations et la clôture',()=>{
 const source=raw as WorkbookSource;
 const row:QosRecord={id:'1',article_id:'a',department:'injection',press_id:'1',shift:'Matin',date:'2026-12-22',good_qty:8000,startup_rejects:5,production_rejects:3,blocked_qty:4,updated_at:'2026-12-22T18:00Z'};
 const onForecast=vi.fn(),onMapping=vi.fn();
 render(<QosPanel source={source} plan={calculateWorkbook(source)} snapshot={{at:'2026-12-22T18:00Z',articles:[{id:'a',code:'2.1.30171',name:'Cover',department:'injection'}],records:[row]}} mapping={{a:'ki'}} onMapping={onMapping} onRefresh={()=>{}} busy={false} error="" enabled={false} onEnabled={()=>{}} closedThrough="2026-12-22" onClosedThrough={()=>{}} forecast={false} onForecast={onForecast} onClose={()=>{}}/>);
 expect(screen.getByText('Sous objectif')).toBeTruthy();expect(screen.getAllByText('Non renseigné').length).toBeGreaterThan(0);
 expect(screen.getByText('56 %')).toBeTruthy();
 fireEvent.click(screen.getByLabelText('Actualiser les stocks prévisionnels avec le réalisé'));expect(onForecast).toHaveBeenCalledWith(true);
 fireEvent.click(screen.getByRole('button',{name:'Correspondances des articles'}));
 fireEvent.change(screen.getByLabelText('Correspondance injection 2.1.30171'),{target:{value:''}});expect(onMapping).toHaveBeenCalledWith({a:''});
});
it('raccorde le réalisé au tableau et restaure les prévisions en conservant les objectifs',()=>{
 localStorage.clear();localStorage.setItem('myc-qos-actuals-v1',JSON.stringify({enabled:false,forecast:true,automaticClosing:false,closedThrough:'2026-12-22',mapping:{a:'ki'},snapshot:{at:'2026-12-22T18:00Z',articles:[],records:[{id:'1',article_id:'a',department:'injection',press_id:'1',shift:'Matin',date:'2026-12-22',good_qty:5000,startup_rejects:0,production_rejects:0,blocked_qty:0,updated_at:'2026-12-22T18:00Z'}]}}));
 const {container}=render(<WorkbookPlanning onBack={()=>{}}/>);
 const value=(address:string)=>(container.querySelector(`[data-address="${address}"]`) as HTMLElement).dataset.value;
 expect(value('Q12')).toBe('55000');expect(value('Q9')).toBe('14400');
 fireEvent.click(screen.getByRole('button',{name:/Réalisé QOS/}));
 fireEvent.click(screen.getByLabelText('Actualiser les stocks prévisionnels avec le réalisé'));
 expect(value('Q12')).toBe('64400');expect(value('Q9')).toBe('14400');
},15000);
