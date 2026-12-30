// Impatto di una modifica, percorsi tra due elementi e profondità delle chiamate.
const IMPACT=/^(import|reexport|asset|call|use|render|extends|implements)$/;
function index(graph){const byId=new Map(graph.nodes.map(n=>[n.id,n])),to=new Map(),from=new Map();
const add=(m,k,v)=>(m.get(k)||m.set(k,[]).get(k)).push(v);
for(const e of graph.edges)if(IMPACT.test(e.type)){add(from,e.from,e);add(to,e.to,e)}return{byId,to,from}}
// Ricerca in ampiezza; restituisce per ogni nodo distanza, precedente e se la catena è tutta certa.
function walk(starts,map,side){const seen=new Map(starts.map(s=>[s,{distance:0,via:null,sure:true}]));
for(const sureOnly of[true,false]){const queue=[...seen.keys()];for(let i=0;i<queue.length;i++){const id=queue[i],here=seen.get(id);
for(const e of map.get(id)||[]){if(sureOnly&&e.certainty!=='verified')continue;const next=e[side];if(seen.has(next))continue;
seen.set(next,{distance:here.distance+1,via:id,sure:here.sure&&e.certainty==='verified'});queue.push(next)}}}
return seen}
// Partire da un file significa partire anche da ciò che definisce; da una cartella, dai suoi file.
function starts(graph,id){const n=graph.nodes.find(x=>x.id===id);if(!n)return[];
if(n.type==='file')return[id,...graph.nodes.filter(x=>x.path===n.path&&x.type!=='folder'&&x.id!==id).map(x=>x.id)];
if(n.type==='folder')return graph.nodes.filter(x=>x.path===n.path||x.path?.startsWith(n.path+'/')).map(x=>x.id);
if(n.type==='class')return[id,...graph.nodes.filter(x=>x.owner===id).map(x=>x.id)];return[id]}
export function impact(graph,id){const{byId,to,from}=index(graph),s=starts(graph,id),own=new Set(s);
const pick=(map,side)=>[...walk(s,map,side)].filter(([k])=>!own.has(k)).map(([k,v])=>({id:k,...v})).sort((a,b)=>b.sure-a.sure||a.distance-b.distance);
const up=walk(s,to,'from');
const path=k=>{const p=[];for(let x=k;x;x=up.get(x)?.via)p.push(x);return p};
const dependents=pick(to,'from').map(d=>({...d,path:path(d.id)}));
const files=new Set();for(const d of dependents){const n=byId.get(d.id);if(n?.path&&n.path!==byId.get(id)?.path)files.add('file:'+n.path)}
return{dependents,dependencies:pick(from,'to'),files:[...files]}}
// Percorso più breve da a verso b; se non c'è si prova al contrario, poi ignorando il verso.
export function route(graph,a,b){const{to,from}=index(graph);
const attempt=(x,y,map,side)=>{const seen=walk(starts(graph,x),map,side),hit=starts(graph,y).filter(g=>seen.has(g)).sort((p,q)=>seen.get(p).distance-seen.get(q).distance)[0];
if(!hit)return null;const path=[];for(let k=hit;k;k=seen.get(k).via)path.unshift(k);return{path,sure:seen.get(hit).sure}};
const direct=attempt(a,b,from,'to');if(direct)return{...direct,directed:true};
const reverse=attempt(b,a,from,'to');if(reverse)return{...reverse,directed:true,reversed:true};
const both=new Map();for(const[m,side]of[[from,'to'],[to,'from']])for(const[k,v]of m)(both.get(k)||both.set(k,[]).get(k)).push(...v.map(e=>({...e,next:e[side]})));
const loose=attempt(a,b,both,'next');return loose&&{...loose,directed:false}}
// Catena di chiamate più lunga che parte da una funzione (i cicli non si ripercorrono).
export function callDepth(graph,id){const next=new Map();for(const e of graph.edges)if(e.type==='call'||e.type==='render')(next.get(e.from)||next.set(e.from,[]).get(e.from)).push(e.to);
const memo=new Map(),active=new Set();let steps=0;
const go=v=>{if(memo.has(v))return memo.get(v);if(active.has(v)||steps++>20000)return[];active.add(v);let best=[];for(const w of next.get(v)||[]){if(active.has(w))continue;const p=go(w);if(p.length+1>best.length)best=[w,...p]}active.delete(v);memo.set(v,best);return best};
return go(id)}
// Da un punto di ingresso: cosa si carica subito e cosa solo dopo, più la catena di import più lunga.
export function startup(graph,id){const next=new Map();for(const e of graph.edges)if(/^(import|reexport|asset)$/.test(e.type)&&!e.typeOnly)(next.get(e.from)||next.set(e.from,[]).get(e.from)).push(e);
const run=eager=>{const seen=new Map([[id,null]]),queue=[id];for(let i=0;i<queue.length;i++)for(const e of next.get(queue[i])||[]){if(eager&&(e.lazy||e.certainty!=='verified'))continue;if(!seen.has(e.to)){seen.set(e.to,queue[i]);queue.push(e.to)}}return{seen,queue}};
const eager=run(true),all=run(false);let path=[];for(let x=eager.queue.at(-1);x;x=eager.seen.get(x))path.unshift(x);
return{eager:eager.queue.slice(1),later:all.queue.filter(x=>!eager.seen.has(x)),path}}
