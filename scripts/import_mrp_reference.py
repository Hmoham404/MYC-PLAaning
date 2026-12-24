"""Read the MRP inputs; never use its cached summary as the stock ledger."""
import datetime, hashlib, json, pathlib, re
import openpyxl
root=pathlib.Path(__file__).resolve().parents[1]
path=root/'MRP11122026_with_BOM CHECK.xlsx'
book=openpyxl.load_workbook(path,read_only=True,data_only=True)
def clean(value): return str(value or '').strip()
def code(value): return clean(value).upper()
def number(value): return float(value) if isinstance(value,(int,float)) and not isinstance(value,bool) else None
def date(value):
    if isinstance(value,datetime.datetime): return value.date().isoformat()
    if isinstance(value,datetime.date): return value.isoformat()
    if isinstance(value,str) and re.fullmatch(r'\d\d/\d\d/\d{4}',value.strip()): return datetime.datetime.strptime(value.strip(),'%d/%m/%Y').date().isoformat()
    return None
materials=[]
for row,values in enumerate(book['RM Stock & Transit'].iter_rows(values_only=True),1):
    if row<4 or not values[0]: continue
    receipts=[]
    for i in range(3):
        quantity=number(values[4+i*2])
        if quantity and quantity>0: receipts.append({'id':f'transit-{row}-{i+1}','quantity':quantity,'date':date(values[5+i*2]),'status':'planned'})
    materials.append({'code':code(values[0]),'name':clean(values[1]) or clean(values[0]),'unit':code(values[2]),'onHand':number(values[3]),'receipts':receipts,'sourceRow':row})
bom=[]
for row,values in enumerate(book['Production Demand'].iter_rows(values_only=True),1):
    if row<4 or not values[4]: continue
    bom.append({'id':f'bom-{row}','project':clean(values[0]),'department':clean(values[1]),'component':clean(values[2]),'material':code(values[4]),'unit':code(values[6]),'usage':number(values[7]),'sourceQuantity':number(values[3]),'name':clean(values[5]),'alternative':clean(values[9]),'sourceRow':row,'enabled':True,'basis':'shipment' if code(values[1])=='PACKAGING' else 'production'})
for line in bom:
    found=next((m for m in materials if m['code']==line['material']),None)
    if found is None: materials.append({'code':line['material'],'name':line['name'] or line['material'],'unit':line['unit'],'onHand':None,'receipts':[],'sourceRow':None})
    elif found['name']==found['code'] and line['name']: found['name']=line['name']
issues=[]
for row,values in enumerate(book['MRP Summary'].iter_rows(values_only=True),1):
    if row<4 or not values[1]: continue
    material=next((m for m in materials if m['code']==code(values[1])),None)
    if not material: continue
    for i,col in enumerate([7,10,13]):
        original=number(values[col]) or 0
        ledger=material['receipts'][i]['quantity'] if i<len(material['receipts']) else 0
        if original!=ledger: issues.append({'kind':'transit-conflict','material':material['code'],'source':f'MRP Summary!{openpyxl.utils.get_column_letter(col+1)}{row}','summary':original,'stockSheet':ledger})
errors=[f'{sheet.title}!{cell.coordinate}' for sheet in book for row in sheet.iter_rows() for cell in row if cell.data_type=='e']
payload={'name':path.name,'id':hashlib.sha256(path.read_bytes()).hexdigest()[:16],'stockDate':'2026-12-11','stockDateOrigin':'filename','materials':materials,'bom':bom,'issues':issues,'sourceErrors':errors}
(root/'app/src/mrp-source.json').write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(len(materials),'materials;',len(bom),'BOM rows;',len(issues),'transit conflicts;',len(errors),'cached errors')
