// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SimulationNumber from './SimulationNumber';
afterEach(cleanup);
it('permet de remplacer une quantité sans recalculer chaque chiffre et valide une seule fois avec Entrée',async()=>{
 const onCommit=vi.fn(),user=userEvent.setup();
 const {rerender}=render(<SimulationNumber label="Quantité" value={4800} min={1} placeholder="Variable" disabled={false} onCommit={onCommit}/>);
 const input=screen.getByLabelText('Quantité') as HTMLInputElement;
 await user.clear(input);await user.type(input,'12500');
 expect(input.value).toBe('12500');expect(onCommit).not.toHaveBeenCalled();
 await user.keyboard('{Enter}');expect(onCommit.mock.calls).toEqual([[12500]]);
 rerender(<SimulationNumber label="Quantité" value={12500} min={1} placeholder="Variable" disabled={false} onCommit={onCommit}/>);
 await user.click(input);await user.tab();expect(onCommit).toHaveBeenCalledTimes(1);
});
it('valide à la sortie du champ et annule une valeur invalide ou effacée',()=>{
 const onCommit=vi.fn();render(<SimulationNumber label="Effectif" value={2} min={0} placeholder="Variable" disabled={false} onCommit={onCommit}/>);
 const input=screen.getByLabelText('Effectif') as HTMLInputElement;
 for(const value of ['','-1','1.5']){fireEvent.change(input,{target:{value}});fireEvent.blur(input);expect(input.value).toBe('2')}
 expect(onCommit).not.toHaveBeenCalled();
 fireEvent.change(input,{target:{value:'3'}});fireEvent.keyDown(input,{key:'Escape'});fireEvent.blur(input);expect(onCommit).not.toHaveBeenCalled();
 fireEvent.change(input,{target:{value:'0'}});fireEvent.blur(input);expect(onCommit.mock.calls).toEqual([[0]]);
});
