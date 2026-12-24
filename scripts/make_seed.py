import json,pathlib,datetime
r=pathlib.Path(__file__).resolve().parents[1]
s=json.loads((r/'docs/source-workbook.json').read_text(encoding='utf8'))[0]
rows={x['row']:x['cells'] for x in s['rows']}
products=[dict(id=n.lower(),name=n,reference=n+'-REF',customer=n,finished=n.lower()+'-finished') for n in ['KIKO','AROMA','BELOTTI']]
ops=[]
def op(id,p,name,dep,out,inputs,cap,people,machines,initial=0,shifts=2):
 ops.append(dict(id=id,product=p,name=name,department=dep,output=out,inputs=[dict(item=i,quantity=q) for i,q in inputs],machines=machines,capacity=cap,operators=people,shifts=shifts,yield_=1,scrap=0,transfer=1,setupHours=0,hours=7.5,safety=0,initial=initial))
op('k-cover','kiko','Cover injecté','Injection','k-cover',[],4800,1,['P-COVER'],132000)
op('k-base','kiko','Base injectée','Injection','k-base',[],4800,1,['P-BASE'])
op('k-insert','kiko','Insert injecté','Injection','k-insert',[],4800,1,['P-INSERT'])
op('k-weld','kiko','Base soudée','Soudure','k-weld',[('k-base',1),('k-insert',1)],4800,2,['W-01'],138000)
op('k-meta-cover','kiko','Cover métallisé','Métallisation','k-meta-cover',[('k-cover',1)],30000,26,['META-01'],30000,1)
op('k-meta-base','kiko','Base métallisée','Métallisation','k-meta-base',[('k-weld',1)],30000,26,['META-01'],30000,1)
op('k-print','kiko','Base sérigraphiée','Sérigraphie','k-print',[('k-meta-base',1)],13000,5,['SER-01'],0,1)
op('k-assembly','kiko','Assemblage','Assemblage','kiko-finished',[('k-print',1),('k-meta-cover',1)],9000,13,['ASS-K'],60000,1)
op('a-inj','aroma','Composant injecté','Injection','a-inj',[],4500,1,['P-AROMA'],0,3)
op('a-print','aroma','Sérigraphie','Sérigraphie','a-print',[('a-inj',1)],13000,7,['SER-01'],0,2)
op('a-paint','aroma','Peinture','Peinture','a-paint',[('a-print',1)],13000,20,['PAINT-01'],0,1)
op('a-assembly','aroma','Assemblage','Assemblage','aroma-finished',[('a-paint',1)],13000,13,['ASS-A'],0,1)
op('b-store','belotti','Stock magasin / réception','Magasin','b-store',[],25000,0,['RECEPTION'],0,0)
op('b-meta','belotti','Métallisation','Métallisation','belotti-finished',[('b-store',1)],25000,26,['META-01'],0,1)
for o in ops:o['yield']=o.pop('yield_')
orders=[];past=[]
for row,p in [(4,'kiko'),(26,'aroma'),(49,'belotti')]:
 for c in rows[row]:
  if c['value'] and float(c['value'])>0:
   date=(datetime.date(2026,12,9)+datetime.timedelta(days=c['column']-3)).isoformat()
   order=dict(id=f"{p.upper()}-{c['column']}",product=p,quantity=int(float(c['value'])),etd=date,priority=3 if p=='kiko' else 2,margin=7,delivered=0)
   (orders if date>='2026-12-21' else past).append(order)
data=dict(products=products,operations=ops,orders=orders,settings=dict(start='2026-12-21',days=365,available=90,absence=.1,absenceMethod='excel',support=5,saturday=False,sunday=False,skillCapacity={}),overrides=[],actuals=[],receipts=[])
target=r/'app/src';target.mkdir(parents=True,exist_ok=True)
(target/'seed.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
(r/'docs/orders-before-anchor.json').write_text(json.dumps(past,ensure_ascii=False,indent=2),encoding='utf8')
print(len(orders),'orders',len(ops),'operations',len(past),'historical orders requiring reconciliation')
