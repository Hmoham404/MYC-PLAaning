// @vitest-environment jsdom
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import DepartmentParameters from './DepartmentParameters';
import seed from './seed.json';
import type {Data} from './model';
afterEach(cleanup);
it('règle Injection pour KIKO et AROMA ainsi que Métallisation pour les trois produits, sur la semaine ou tout l’horizon',()=>{
 const data=structuredClone(seed) as Data,onChange=vi.fn();render(<DepartmentParameters data={data} from="2026-12-21" to="2026-12-27" onChange={onChange}/>);
 fireEvent.change(screen.getByLabelText('Équipes semaine · Injection'),{target:{value:'3'}});expect(onChange.mock.calls[0][0].map((r:{operation:string})=>r.operation)).toEqual(['k-cover','k-base','k-insert','a-inj']);
 fireEvent.change(screen.getByLabelText('Équipes semaine · Métallisation'),{target:{value:'2'}});expect(onChange.mock.calls[1][0].map((r:{operation:string})=>r.operation)).toEqual(['k-meta-cover','k-meta-base','b-meta']);
 fireEvent.change(screen.getByLabelText('Période des paramètres département'),{target:{value:'horizon'}});
 fireEvent.change(screen.getByLabelText('Effectif par poste département · Injection'),{target:{value:'5'}});expect(onChange.mock.calls[2][0].every((r:{from:string;to:string;operators:number})=>r.from==='2026-12-21'&&r.to==='2027-12-20'&&r.operators===5)).toBe(true);
 fireEvent.change(screen.getByLabelText('Quantité par poste département · Injection'),{target:{value:'6000'}});expect(onChange.mock.calls[3][0].every((r:{quantityPerShift:number})=>r.quantityPerShift===6000)).toBe(true);
});
