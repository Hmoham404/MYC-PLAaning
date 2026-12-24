"""Extract the current ODS reference without changing its cached values or formulas."""
import argparse, hashlib, json, pathlib, zipfile
import xml.etree.ElementTree as ET
root = pathlib.Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--input', default='PLANIFICATION DEC 26_V2_SL.ods')
path = root / parser.parse_args().input
ns = {'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','o':'urn:oasis:names:tc:opendocument:xmlns:office:1.0','x':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
def col(n):
    name = ''
    while n:
        n, r = divmod(n-1, 26)
        name = chr(65+r)+name
    return name
with zipfile.ZipFile(path) as archive:
    tree = ET.fromstring(archive.read('content.xml'))
table = next(t for t in tree.findall('.//t:table',ns) if t.get('{'+ns['t']+'}name')=='PLANNING_PRODUCTION')
cells, rows, dates = {}, [], []
row_number, product = 0, 'KIKO'
for row in table.findall('t:table-row',ns):
    repeat_rows = int(row.get('{'+ns['t']+'}number-rows-repeated','1'))
    entries, column = {}, 1
    for cell in row:
        if cell.tag.split('}')[-1] not in ('table-cell','covered-table-cell'): continue
        repeat = int(cell.get('{'+ns['t']+'}number-columns-repeated','1'))
        text = ' '.join(''.join(p.itertext()) for p in cell.findall('x:p',ns))
        value = cell.get('{'+ns['o']+'}value') or cell.get('{'+ns['o']+'}date-value')
        formula = cell.get('{'+ns['t']+'}formula')
        if value is not None or text or formula:
            if value is not None:
                try:
                    value = float(value)
                    if value.is_integer(): value = int(value)
                except ValueError: pass
            else: value = text or None
            if repeat>1024 or repeat_rows>1024: raise ValueError('Unexpected populated repeated range')
            for offset in range(repeat): entries[column+offset]={'v':value,**({'f':formula} if formula else {})}
        column += repeat
    if entries:
        for offset in range(repeat_rows):
            n = row_number+offset+1
            for c, cell in entries.items(): cells[f'{col(c)}{n}']=cell
            if n==3: dates=[v['v'][:10] for c,v in entries.items() if c>=16 and isinstance(v['v'],str) and v['v'].startswith('202')]
            if n<4: continue
            department=str(entries.get(1,{}).get('v') or '')
            if department.startswith('ETD '): product=department[4:]
            if n>=56: product='USINE'
            label=' '.join(str(entries[c]['v']) for c in range(11,15) if c in entries and entries[c]['v'])
            label=label or department or str(entries.get(2,{}).get('v') or 'Formule du classeur')
            kind='delivery' if department.startswith('ETD ') else 'error' if any('#REF!' in str(c.get('f','')) for c in entries.values()) else 'stock' if 'SIMULATION' in label else 'total' if 'TOT MOD' in label else 'input'
            rows.append({'n':n,'department':department,'product':product,'label':label,'kind':kind})
    row_number+=repeat_rows
payload={'name':path.name,'sheet':'PLANNING_PRODUCTION','id':hashlib.sha256(path.read_bytes()).hexdigest()[:16],'from':min(dates),'to':max(dates),'cells':cells,'rows':rows}
(root/'app/src/workbook-source.json').write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(path.name,len(cells),'cells;',len(rows),'rows;',min(dates),'to',max(dates))
