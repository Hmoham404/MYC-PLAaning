export type SheetCell={v:number|string|null;f?:string};
export type SheetRow={n:number;department:string;product:string;label:string;kind:string};
export type WorkbookSource={name:string;sheet:string;id:string;from:string;to:string;cells:Record<string,SheetCell>;rows:SheetRow[]};
export type SheetOverrides=Record<string,number|{formula:string}>;
export type SheetResult={values:Record<string,number|string|null>;changed:Set<string>;errors:Record<string,string>};
export function columnName(n:number){let out='';while(n>0){n--;out=String.fromCharCode(65+n%26)+out;n=Math.floor(n/26)}return out}
export function columnIndex(name:string){return [...name].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)}
const canonical=(s:string)=>s.replaceAll('$','').replace(/^\./,'');
export function dependencies(formula:string){return [...formula.matchAll(/\[([.$A-Z]+\$?\d+)\]/g)].map(m=>canonical(m[1]))}
// Restricted arithmetic parser. No eval, Function, macros, external references or network.
export function formulaValue(formula:string,read:(address:string)=>number):number{
 if(formula.includes('#REF!'))throw Error('Référence cassée dans le fichier source');
 const normalized=formula.replace(/^of:=/,'').replace(/^=/,'').replaceAll('COM.MICROSOFT.','').replace(/\[\.?(\$?[A-Z]+)\$?(\d+):\.?(\$?[A-Z]+)\$?(\d+)\]/g,(_match,start:string,r1:string,end:string,r2:string)=>{
  const first=columnIndex(start.replace('$','')),last=columnIndex(end.replace('$','')),top=+r1,bottom=+r2;
  if(last<first||bottom<top||(last-first+1)*(bottom-top+1)>1024)throw Error('Plage invalide');
  return Array.from({length:bottom-top+1},(_,r)=>Array.from({length:last-first+1},(_,c)=>`[${columnName(first+c)}${top+r}]`).join(';')).join(';');
 });
 const tokens:string[]=[];let at=0;
 while(at<normalized.length){const rest=normalized.slice(at);const m=/^(\s+|\[[.$A-Z]+\$?\d+\]|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[A-Z]+|[+\-*/();,])/.exec(rest);if(!m)throw Error('Expression non prise en charge : '+rest.slice(0,20));at+=m[0].length;if(m[0].trim())tokens.push(m[0])}
 let index=0;
 function primary():number{const t=tokens[index++];if(t==='+'||t==='-')return (t==='-'?-1:1)*primary();if(t==='('){const value=expression();if(tokens[index++]!==')')throw Error('Parenthèse manquante');return value}if(t?.startsWith('['))return read(canonical(t.slice(1,-1)));if(t&&/^\d/.test(t))return Number(t);if(t&&/^[A-Z]+$/.test(t)){if(tokens[index++]!=='(')throw Error('Fonction invalide');const args:number[]=[];if(tokens[index]!==')'){args.push(expression());while(tokens[index]===';'||tokens[index]===','){index++;args.push(expression())}}if(tokens[index++]!==')')throw Error('Fonction non terminée');if(t==='SUM')return args.reduce((sum,value)=>sum+value,0);if(t==='SWITCH'){for(let i=1;i+1<args.length;i+=2)if(args[0]===args[i])return args[i+1];if(args.length%2===0)return args.at(-1)!;throw Error('SWITCH sans correspondance')}if(t==='WEEKNUM'){const date=new Date((args[0]-25569)*86400000);const year=new Date(Date.UTC(date.getUTCFullYear(),0,1));const start=args[1]===2?1:0;return Math.floor(((date.getTime()-year.getTime())/86400000+(year.getUTCDay()-start+7)%7)/7)+1}throw Error('Fonction non prise en charge : '+t)}throw Error('Valeur attendue')}
 function multiply(){let value=primary();while(tokens[index]==='*'||tokens[index]==='/'){const op=tokens[index++],rhs=primary();if(op==='/'&&rhs===0)throw Error('Division par zéro');value=op==='*'?value*rhs:value/rhs}return value}
 function expression(){let value=multiply();while(tokens[index]==='+'||tokens[index]==='-'){const op=tokens[index++],rhs=multiply();value=op==='+'?value+rhs:value-rhs}return value}
 const value=expression();if(index!==tokens.length||!Number.isFinite(value))throw Error('Résultat invalide');return value;
}
export function calculateWorkbook(source:WorkbookSource,overrides:SheetOverrides={},recalculateAll=false):SheetResult{
 const result:SheetResult={values:{},changed:new Set(),errors:{}};const visiting=new Set<string>(),dirtyMemo=new Map<string,boolean>();
 function dirty(address:string,path=new Set<string>()):boolean{if(Object.hasOwn(overrides,address))return true;if(dirtyMemo.has(address))return dirtyMemo.get(address)!;if(path.has(address))return false;path.add(address);const f=source.cells[address]?.f;const value=!!f&&dependencies(f).some(a=>dirty(a,new Set(path)));dirtyMemo.set(address,value);return value}
 function read(address:string):number|string|null{
  if(Object.hasOwn(result.values,address))return result.values[address];
  if(visiting.has(address)){result.errors[address]='Référence circulaire';return '#CYCLE!'}
  const override=overrides[address];
  if(typeof override==='number'){result.values[address]=override;if(override!==source.cells[address]?.v)result.changed.add(address);return override}
  const cell=override&&typeof override==='object'?{v:source.cells[address]?.v??null,f:override.formula}:source.cells[address];if(!cell){result.values[address]=null;return null}
  let value=cell.v;
  if(cell.f?.includes('#REF!')){value='#REF!';result.errors[address]='Référence cassée dans le classeur d’origine'}
  else if(cell.f&&(recalculateAll||dirty(address))){visiting.add(address);try{value=formulaValue(cell.f,a=>{const input=read(a);if(typeof input==='number')return input;if(input===null||input==='')return 0;if(/^\d{4}-\d\d-\d\dT/.test(String(input)))return Date.parse(String(input).slice(0,10)+'T00:00:00Z')/86400000+25569;throw Error(`${a} : valeur non numérique (${input})`)})}catch(e){value='#ERREUR!';result.errors[address]=e instanceof Error?e.message:String(e)}visiting.delete(address)}
  result.values[address]=value;if(typeof value==='number'&&typeof cell.v==='number'?Math.abs(value-cell.v)>1e-7:value!==cell.v)result.changed.add(address);return value;
 }
 for(const address of new Set([...Object.keys(source.cells),...Object.keys(overrides)]))read(address);
 return result;
}
