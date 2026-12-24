// @vitest-environment jsdom
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import WorkbookPlanning from './WorkbookPlanning';
afterEach(cleanup);
it('ouvre le fichier réel et montre instantanément les stocks avant/après sans bouton de calcul',()=>{
 localStorage.clear();const {container}=render(<WorkbookPlanning onBack={()=>{}}/>);
 expect(screen.getByRole('table',{name:'Votre planning Excel original'})).toBeTruthy();
 const cell=(a:string)=>container.querySelector(`[data-address="${a}"]`) as HTMLElement;
 expect(cell('Q7').dataset.value).toBe('69000');
 expect(cell('Q23').dataset.value).toBe('79000');
 expect(cell('Q18').textContent?.trim()).toBe('');
 expect(cell('Q18').dataset.value).toBe('#REF!');
 fireEvent.change(screen.getByLabelText('Cellule Q6'),{target:{value:'3'}});
 expect(cell('Q7').dataset.value).toBe('87000');
 expect(cell('Q7').dataset.original).toBe('69000');
 expect(cell('Q23').dataset.value).toBe('61000');
 expect(cell('Q17').dataset.value).toBe('-4000');
 expect(cell('Q17').className).toContain('negative');
 expect(cell('Q7').className).toContain('changed');
 fireEvent.click(screen.getByRole('button',{name:'Options'}));
 fireEvent.click(screen.getByRole('button',{name:'Revenir exactement à l’original'}));
 expect(cell('Q7').dataset.value).toBe('69000');
 expect(cell('Q23').dataset.value).toBe('79000');
 expect(cell('Q7').className).not.toContain('changed');
},15000);
