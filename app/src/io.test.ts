import {it,expect} from 'vitest';
import {readFile} from 'node:fs/promises';
import {importFile,exportExcel} from './io';
import {plan} from './engine';
import {fresh} from './persistence';
it('prévisualise le vrai classeur ODS et exclut la formule cassée',async()=>{const bytes=await readFile(new URL('../../PLANIFICATION DEC 26_V1_SL.ods',import.meta.url));const file={name:'planning.ods',arrayBuffer:async()=>bytes} as unknown as File;const data=fresh(),before=JSON.stringify(data);const result=await importFile(file,data);expect(result.kind).toBe('workbook');expect(result.warnings.some(w=>w.includes('Q18'))).toBe(true);expect(result.rows.length).toBe(25);expect(result.count).toBeGreaterThan(0);expect(JSON.stringify(data)).toBe(before)});
it('charge le modèle de démonstration sans mélanger composants et produits finis',()=>{const d=fresh();expect(d.operations.find(o=>o.id==='k-cover')?.initial).toBe(88000);expect(d.operations.find(o=>o.id==='k-assembly')?.initial).toBe(60000);expect(d.actuals).toEqual([])});
it('exporte des quantités Excel numériques et filtre les commandes',()=>{const d=fresh(),p=plan(d),wb=exportExcel(d,p,['2026-12-21','2026-12-22'],'kiko','Stocks','Simulation - V1',false);expect(wb.SheetNames).toEqual(['PLANNING_PRODUCTION','Commandes','Alertes']);expect(wb.Sheets.PLANNING_PRODUCTION.C4.t).toBe('n');expect(wb.Sheets.PLANNING_PRODUCTION.B2.v).toBe('Simulation - V1');expect(Object.values(wb.Sheets.Commandes).some((c:any)=>c?.v==='aroma')).toBe(false)});
