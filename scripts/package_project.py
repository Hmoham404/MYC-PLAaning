from pathlib import Path
import zipfile
root=Path(__file__).resolve().parents[1]
target=root/'MYC-PRODUCTION-PLANNING.zip'
files=[root/'README.md',root/'PLANIFICATION DEC 26_V1_SL.ods',root/'BP-30C25_20261218_200702.pdf',root/'MYC beauty innovation TUNISIA @300x-100.jpg']
for folder in ['app','docs','scripts']:
 for p in (root/folder).rglob('*'):
  if p.is_file() and not set(p.relative_to(root).parts).intersection({'node_modules','.npm-cache','.git','__pycache__'}) and p.name not in {'.env','.env.local'} and not p.name.endswith('.log'):
   files.append(p)
with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
 for p in sorted(set(files)):
  z.write(p,p.relative_to(root))
print(f'{target.name} : {len(files)} fichiers, {target.stat().st_size:,} octets')
