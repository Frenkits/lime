// ArchitectureLayout: posizioni dei nodi. "force" per le mappe, "layers" per i percorsi di dipendenza.
import {forceSimulation,forceLink,forceManyBody,forceCollide,forceX,forceY} from 'd3-force';
import {radius} from './style.js';
function seeded(){let s=42;return()=>(s=(s*16807)%2147483647)/2147483647}
export function layout(nodes,edges,{kind='force',prev={},center}={}){return kind==='layers'?layers(nodes,edges):kind==='radial'?radial(nodes,edges,center):kind==='grid'?grid(nodes):force(nodes,edges,prev)}
// Anelli attorno a un elemento: più è lontano, più passi servono per raggiungerlo.
function radial(nodes,edges,center){const ids=new Set(nodes.map(n=>n.id)),next=new Map(nodes.map(n=>[n.id,[]]));
for(const e of edges)if(ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to){next.get(e.from).push(e.to);next.get(e.to).push(e.from)}
const root=ids.has(center)?center:[...next].sort((a,b)=>b[1].length-a[1].length)[0]?.[0],depth=new Map([[root,0]]),queue=[root],rings=[[root]];
for(let i=0;i<queue.length;i++)for(const w of next.get(queue[i])||[])if(!depth.has(w)){const d=depth.get(queue[i])+1;depth.set(w,d);(rings[d]??=[]).push(w);queue.push(w)}
const lost=nodes.filter(n=>!depth.has(n.id)).map(n=>n.id);if(lost.length)rings.push(lost);
const pos={},angle=new Map();let radius=0;
rings.forEach((ring,d)=>{if(!d){pos[ring[0]]=[0,0];return}radius=Math.max(radius+170,ring.length*55/(2*Math.PI));
const mean=id=>{const a=next.get(id).filter(v=>angle.has(v)).map(v=>angle.get(v));return a.length?a.reduce((s,x)=>s+x,0)/a.length:9};ring.sort((a,b)=>mean(a)-mean(b));
ring.forEach((id,i)=>{const a=i/ring.length*2*Math.PI;angle.set(id,a);pos[id]=[Math.round(Math.cos(a)*radius),Math.round(Math.sin(a)*radius)]})});return pos}
// Griglia ordinata per cartella: un blocco per gruppo.
function grid(nodes){const groups=new Map();for(const n of nodes)(groups.get(n.group||'')||groups.set(n.group||'',[]).get(n.group||'')).push(n);
const pos={};let x=0,y=0,row=0;const wide=Math.max(900,Math.sqrt(nodes.length)*200);
for(const[,list]of[...groups].sort((a,b)=>a[0].localeCompare(b[0]))){const cols=Math.ceil(Math.sqrt(list.length)),w=cols*120,h=Math.ceil(list.length/cols)*80;if(x&&x+w>wide){x=0;y+=row+140;row=0}
list.forEach((n,i)=>pos[n.id]=[x+(i%cols)*120,y+Math.floor(i/cols)*80]);x+=w+110;row=Math.max(row,h)}return pos}
function force(nodes,edges,prev){const groups=[...new Set(nodes.map(n=>n.group||''))],ring=Math.max(260,Math.sqrt(nodes.length)*75);
const centre=new Map(groups.map((g,i)=>[g,groups.length<2?[0,0]:[Math.cos(i*2*Math.PI/groups.length)*ring*.8,Math.sin(i*2*Math.PI/groups.length)*ring*.8]]));
let known=0;const pts=nodes.map((n,i)=>{const p=prev[n.id];if(p){known++;return{id:n.id,x:p[0],y:p[1],r:radius(n),g:n.group||''}}
const[cx,cy]=centre.get(n.group||''),a=i*2.39996,d=18*Math.sqrt(i%200);return{id:n.id,x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d,r:radius(n),g:n.group||''}});
const ids=new Set(pts.map(p=>p.id));
const links=edges.filter(e=>ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to).map(e=>({source:e.from,target:e.to,type:e.type}));
const near=l=>l.type==='contains'||l.type==='defines';
const sim=forceSimulation(pts).randomSource(seeded()).force('link',forceLink(links).id(d=>d.id).distance(l=>near(l)?70:130).strength(l=>near(l)?.5:.08))
.force('charge',forceManyBody().strength(-260).distanceMax(700)).force('collide',forceCollide(d=>d.r+24))
.force('x',forceX(d=>centre.get(d.g)[0]).strength(groups.length>1?.09:.04)).force('y',forceY(d=>centre.get(d.g)[1]).strength(groups.length>1?.11:.06)).stop();
// Se quasi tutto era già disposto, basta un assestamento leggero.
const steady=nodes.length&&known/nodes.length>.8;if(steady)sim.alpha(.12);
for(let i=steady?60:nodes.length>900?110:260;i--;)sim.tick();
return Object.fromEntries(pts.map(p=>[p.id,[Math.round(p.x),Math.round(p.y)]]))}
function layers(nodes,edges){const ids=new Set(nodes.map(n=>n.id)),next=new Map(nodes.map(n=>[n.id,[]])),back=new Map(nodes.map(n=>[n.id,[]]));
for(const e of edges)if(e.type!=='contains'&&e.from!==e.to&&ids.has(e.from)&&ids.has(e.to))next.get(e.from).push(e.to);
// Si tolgono gli archi che chiudono i cicli, poi ogni nodo va una colonna dopo chi lo usa.
const state=new Map(),dag=new Map(nodes.map(n=>[n.id,[]]));
const roots=[...nodes].sort((a,b)=>(b.entry?1:0)-(a.entry?1:0));
for(const n of roots){if(state.has(n.id))continue;const work=[[n.id,0]];state.set(n.id,1);
while(work.length){const top=work.at(-1),[v,i]=top,list=next.get(v);
if(i<list.length){top[1]++;const w=list[i];if(state.get(w)===1)continue;dag.get(v).push(w);if(!state.has(w)){state.set(w,1);work.push([w,0])}}else{state.set(v,2);work.pop()}}}
const degree=new Map(nodes.map(n=>[n.id,0]));for(const l of dag.values())for(const w of l)degree.set(w,degree.get(w)+1);
const rank=new Map(),queue=nodes.filter(n=>!degree.get(n.id)).map(n=>n.id);queue.forEach(v=>rank.set(v,0));
for(let i=0;i<queue.length;i++){const v=queue[i];for(const w of dag.get(v)){rank.set(w,Math.max(rank.get(w)||0,rank.get(v)+1));back.get(w).push(v);degree.set(w,degree.get(w)-1);if(!degree.get(w))queue.push(w)}}
const columns=[];for(const n of nodes)(columns[rank.get(n.id)||0]??=[]).push(n.id);
const pos={},y=new Map();let x=0;
for(const col of columns){if(!col)continue;const mean=id=>{const p=back.get(id);return p.length?p.reduce((s,v)=>s+(y.get(v)||0),0)/p.length:0};
col.sort((a,b)=>mean(a)-mean(b)||a.localeCompare(b));
const per=Math.max(14,Math.ceil(Math.sqrt(col.length*4)));
col.forEach((id,i)=>{const sub=Math.floor(i/per),size=Math.min(per,col.length-sub*per),at=(i%per-(size-1)/2)*68;y.set(id,at);pos[id]=[x+sub*150,at]});
x+=Math.ceil(col.length/per)*150+110}
return pos}
