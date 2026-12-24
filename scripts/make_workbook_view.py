import json,pathlib,hashlib
root=pathlib.Path(__file__).resolve().parents[1]
raw=json.loads((root/'docs/source-workbook.json').read_text(encoding='utf8'))[0]
def col(n):
 s=''
 while n:n,r=divmod(n-1,26);s=chr(65+r)+s
 return s
cells={};rows=[];product='KIKO'
for row in raw['rows']:
 entries={c['column']:c for c in row['cells']}
 for c in row['cells']:
  for offset in range(c['repeat']):
   v=c['value']
   if v is not None:
    try:v=float(v);v=int(v) if v.is_integer() else v
    except ValueError:pass
   else:v=c['text'] or None
   cell={'v':v}
   if c['formula']:cell['f']=c['formula']
   cells[f"{col(c['column']+offset)}{row['row']}"]=cell
 n=row['row']
 if n<4:continue
 if n==26:product='AROMA'
 if n==49:product='BELOTTI'
 if n>=56:product='USINE'
 label=' '.join(c['text'] for c in row['cells'] if 10<c['column']<15 and c['text'])
 if not label:label=entries.get(1,{}).get('text') or entries.get(2,{}).get('text') or 'Formule du classeur'
 kind='delivery' if n in [4,26,49] else 'error' if n==18 else 'stock' if 'SIMULATION' in label else 'total' if 'TOT MOD' in label else 'input'
 rows.append({'n':n,'department':entries.get(1,{}).get('text',''),'product':product,'label':label,'kind':kind})
payload={'name':'PLANIFICATION DEC 26_V1_SL.ods','sheet':'PLANNING_PRODUCTION','id':hashlib.sha256((root/'PLANIFICATION DEC 26_V1_SL.ods').read_bytes()).hexdigest()[:16],'from':'2026-12-21','to':'2027-05-16','cells':cells,'rows':rows}
(root/'app/src/workbook-source.json').write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(len(cells),'cellules,',len(rows),'lignes,',sum('f' in c for c in cells.values()),'formules')
