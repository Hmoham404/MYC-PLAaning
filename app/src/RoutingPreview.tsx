import {useId} from 'react';
import type {Operation} from './model';
export default function RoutingPreview({operations,finished}:{operations:Operation[];finished:string}){
 const marker='route-arrow-'+useId().replaceAll(':','');
 const levels=new Map<string,number>();
 function depth(op:Operation,path=new Set<string>()):number{
  if(levels.has(op.output))return levels.get(op.output)!;
  if(path.has(op.output))return 0;
  const next=new Set(path).add(op.output),parents=op.inputs.flatMap(input=>operations.filter(parent=>parent.output===input.item));
  const value=parents.length?1+Math.max(...parents.map(parent=>depth(parent,next))):0;
  levels.set(op.output,value);return value;
 }
 operations.forEach(op=>depth(op));
 const counts=new Map<number,number>();
 const nodes=operations.map(op=>{const level=levels.get(op.output)||0,row=counts.get(level)||0;counts.set(level,row+1);return {op,x:20+level*260,y:20+row*125}});
 const width=Math.max(260,...nodes.map(n=>n.x+240)),height=Math.max(145,...nodes.map(n=>n.y+110));
 return <div className="pd-routing-preview"><svg role="img" aria-label="Enchaînement des processus de fabrication" viewBox={`0 0 ${width} ${height}`} style={{minWidth:Math.min(width,1100),height}}><defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10" fill="#4c927d"/></marker></defs>{nodes.flatMap(node=>node.op.inputs.map(input=>{const parent=nodes.find(p=>p.op.output===input.item);return parent?<path key={node.op.id+input.item} d={`M${parent.x+220} ${parent.y+45} C${parent.x+245} ${parent.y+45},${node.x-25} ${node.y+45},${node.x} ${node.y+45}`} fill="none" stroke="#4c927d" strokeWidth="2" markerEnd={`url(#${marker})`}/>:null}))}{nodes.map(({op,x,y})=><g key={op.id}><rect x={x} y={y} width="220" height="92" rx="8" fill={op.output===finished?'#d4f1e4':'#fff'} stroke={op.output===finished?'#00745b':'#b8d5c8'} strokeWidth="1.5"/><text x={x+12} y={y+24} fill="#064c3a" fontWeight="650"><title>{op.name}</title>{op.name.length>25?op.name.slice(0,23)+'…':op.name}</text><text x={x+12} y={y+49} fill="#5b776b">{op.shifts} poste(s) · {op.operators} pers./poste</text><text x={x+12} y={y+74} fill="#5b776b">{op.capacity.toLocaleString('fr-FR')} · {op.capacityMode==='hour'?'pcs/h':op.capacityMode==='cycle'?'mode cycle':op.capacityMode==='day'?'pcs/jour':'pcs/poste'}</text></g>)}</svg></div>;
}
