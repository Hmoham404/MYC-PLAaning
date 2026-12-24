import zipfile, xml.etree.ElementTree as E, json, pathlib, fitz
root=pathlib.Path(__file__).resolve().parents[1]
ns={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','x':'urn:oasis:names:tc:opendocument:xmlns:text:1.0','o':'urn:oasis:names:tc:opendocument:xmlns:office:1.0'}
with zipfile.ZipFile(root/'PLANIFICATION DEC 26_V1_SL.ods') as z:
 tree=E.fromstring(z.read('content.xml'))
 sheets=[]
 for table in tree.findall('.//t:table',ns):
  rows=[]
  ri=0
  for row in table.findall('t:table-row',ns):
   ri+=1
   cells=[]; col=0
   for c in row:
    rep=int(c.get('{'+ns['t']+'}number-columns-repeated','1'))
    txt=' '.join(''.join(p.itertext()) for p in c.findall('x:p',ns))
    value=c.get('{'+ns['o']+'}value') or c.get('{'+ns['o']+'}date-value')
    formula=c.get('{'+ns['t']+'}formula')
    if txt or value or formula: cells.append({'column':col+1,'repeat':rep,'text':txt,'value':value,'formula':formula})
    col+=rep
   if cells: rows.append({'row':ri,'cells':cells})
   ri+=int(row.get('{'+ns['t']+'}number-rows-repeated','1'))-1
  sheets.append({'name':table.get('{'+ns['t']+'}name'),'rows':rows})
(root/'docs/source-workbook.json').write_text(json.dumps(sheets,ensure_ascii=False,indent=2),encoding='utf8')
for s in sheets:
 print('SHEET',s['name'],len(s['rows']))
 if s['name']=='PLANNING_PRODUCTION':
  for r in s['rows']:
   print(r['row'], ' | '.join(f"C{c['column']}: {c['text'] or c['value']}" for c in r['cells'][:8]))
doc=fitz.open(root/'BP-30C25_20261218_200702.pdf')
(root/'docs/source-pdf.txt').write_text('\n'.join(p.get_text() for p in doc),encoding='utf8')
print('PDF',len(doc),'pages', (root/'docs/source-pdf.txt').read_text(encoding='utf8')[:6500])
doc[0].get_pixmap(matrix=fitz.Matrix(1,1)).save(root/'docs/source-pdf-page1.png')
