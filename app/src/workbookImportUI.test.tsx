// @vitest-environment jsdom
import {afterEach,it,expect} from 'vitest';
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import App from './App';
import {fresh,localKey} from './persistence';
afterEach(()=>{cleanup();localStorage.clear();history.replaceState(null,'','/')});
it('charge la V2 sur le site et conserve la même version dans le planning enregistré',()=>{
 localStorage.clear();history.replaceState(null,'','/');const data=fresh();data.operations[0].initial=502;
 localStorage.setItem(localKey,JSON.stringify({data,baseline:structuredClone(data),versions:[],scenarios:[]}));
 render(<App/>);
 expect((screen.getByLabelText('Stock initial tableau KIKO · Cover injecté') as HTMLInputElement).value).toBe('88000');
 expect((screen.getByLabelText('Stock initial tableau KIKO · Assemblage') as HTMLInputElement).value).toBe('60000');
 expect(screen.getByRole('button',{name:'KIKO · Cover injecté 2026-12-22 : 3 équipes'}).title).toContain('14 400 pcs');
 expect(screen.queryByText('Cible 90–92')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:/Commandes clients/}));expect(screen.getByText('19')).toBeTruthy();
 fireEvent.click(screen.getAllByRole('button',{name:'Revenir au planning'})[0]);
 fireEvent.click(screen.getByRole('button',{name:'Planning enregistré'}));
 expect((screen.getByLabelText('Version du planning enregistré') as HTMLSelectElement).selectedOptions[0].textContent).toContain('PLANIFICATION DEC 26_V2_SL');
 expect(document.querySelector('[data-operation="k-cover"][data-date="2026-12-22"][data-kind="production"]')?.getAttribute('data-value')).toBe('14400');
 expect(document.querySelector('[data-operation="k-cover"][data-date="2026-12-22"][data-kind="stock"]')?.getAttribute('data-value')).toBe('64400');
});
