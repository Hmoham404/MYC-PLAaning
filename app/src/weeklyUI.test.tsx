// @vitest-environment jsdom
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import WorkbookPlanning from './WorkbookPlanning';
afterEach(cleanup);
it('un clic sur S52 permet de modifier les équipes et la MOD puis annuler le scénario',()=>{
 localStorage.clear();const {container}=render(<WorkbookPlanning onBack={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Configurer la semaine S52'}));
 const dialog=screen.getByRole('dialog',{name:'Scénario semaine S52'});
 expect(within(dialog).getByText('Processus au travail')).toBeTruthy();
 fireEvent.click(within(dialog).getByRole('button',{name:'Détail par jour'}));
 fireEvent.change(within(dialog).getByLabelText('Équipes 22/12'),{target:{value:'3'}});
 expect(container.querySelector('[data-address="Q9"]')?.getAttribute('data-value')).toBe('14400');
 fireEvent.change(within(dialog).getByLabelText('MOD 22/12'),{target:{value:'4'}});
 expect(container.querySelector('[data-address="Q63"]')?.getAttribute('data-value')).toBe('12');
 expect(container.querySelector('[data-address="B57"]')).toBeNull();
 fireEvent.click(within(dialog).getByRole('button',{name:'Annuler cette simulation'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(container.querySelector('[data-address="Q9"]')?.getAttribute('data-value')).toBe('14400');
 expect(container.querySelector('[data-address="Q63"]')?.getAttribute('data-value')).toBe('9');
},20000);
