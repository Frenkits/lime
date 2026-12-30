// ArchitectureFilters: dal grafo completo alla vista di una modalità. Non rifà l'analisi.
export const MODES={overview:'Overview',files:'File Map',functions:'Function Map',deps:'Dependency Map',components:'Component Map',entries:'Entry Points'};
export const LIMIT=1500;
const dirOf=p=>p&&p.includes('/')?p.slice(0,p.lastIndexOf('/')):'';
export const emptyFilters=()=>({types:[],edges:[],langs:[],certainty:[],folder:'',scope:'all',cycles:false,focus:0,around:[]});
const FILEDEP=/^(import|reexport|asset)$/,SYMDEP=/^(call|use|render|extends|implements)$/;
// Cartelle aperte da sole: dall'alto verso il basso finché la mappa resta leggibile.
export function autoOpen(graph,budget){const kids=new Map();for(const e of graph.edges)if(e.type==='contains')(kids.get(e.from)||kids.set(e.from,[]).get(e.from)).push(e.to);
const inside=new Set([...kids.values()].flat()),queue=graph.nodes.filter(n=>(n.type==='folder'||n.type==='file')&&!inside.has(n.id)).map(n=>n.id),open=new Set();let shown=queue.length;
for(let i=0;i<queue.length;i++){const list=kids.get(queue[i]);if(!list)continue;if(shown+list.length>budget&&!(queue[i].startsWith('dir:')&&shown<=3&&list.length<=budget*2))continue;open.add(queue[i]);shown+=list.length;queue.push(...list)}
return open}
export function view(graph,mode,f=emptyFilters(),choices=new Map()){
const byId=new Map(graph.nodes.map(n=>[n.id,n]));let ids=new Set(),types,note='',kind='force',lift=id=>id,opened=null;
const add=test=>{for(const n of graph.nodes)if(test(n))ids.add(n.id)};
if(mode==='functions'){types=/^(call|use|render|extends|implements|defines)$/;add(n=>/^(function|method|class|interface|namespace)$/.test(n.type));
for(const e of graph.edges)if(SYMDEP.test(e.type)){if(byId.get(e.from)?.type==='file')ids.add(e.from);if(byId.get(e.to)?.type==='file')ids.add(e.to)}}
else if(mode==='deps'){types=/^(import|reexport|asset|declares)$/;kind='layers';for(const e of graph.edges)if(types.test(e.type)){ids.add(e.from);ids.add(e.to)}}
else if(mode==='components'){types=/^(render|extends|implements|call|use|import|reexport)$/;
// Componente = classe, componente JSX o elemento personalizzato; altrimenti il modulo (file) che esporta qualcosa.
const comps=new Set(graph.nodes.filter(n=>n.type==='class'||n.type==='interface'||n.component).map(n=>n.id));
const modules=new Set();for(const e of graph.edges)if(FILEDEP.test(e.type)&&byId.get(e.to)?.type==='file'){modules.add(e.from);modules.add(e.to)}
lift=id=>{let n=byId.get(id);while(n&&!comps.has(n.id)&&n.type!=='file'&&n.type!=='external')n=byId.get(n.owner);return n?.id};
ids=new Set([...comps,...[...modules].filter(id=>/JavaScript|TypeScript|HTML|Vue/.test(byId.get(id)?.lang||''))])}
else if(mode==='entries'){types=FILEDEP;kind='layers';const out=new Map();for(const e of graph.edges)if(FILEDEP.test(e.type))(out.get(e.from)||out.set(e.from,[]).get(e.from)).push(e.to);
const queue=graph.nodes.filter(n=>n.entry).map(n=>n.id);queue.forEach(i=>ids.add(i));
while(queue.length)for(const to of out.get(queue.pop())||[])if(!ids.has(to)){ids.add(to);queue.push(to)}
if(!ids.size)note='Nessun punto di ingresso riconosciuto.'}
else{types=mode==='overview'?/^(contains|import|reexport|asset)$/:/^(contains|import|reexport|asset)$/;
add(n=>n.type==='file'||n.type==='folder'||mode==='files'&&(n.type==='external'||n.type==='unresolved'));
// Progetti grandi: le cartelle restano chiuse finché non le apri.
const many=graph.stats.files>(mode==='overview'?90:600);
if(many){const open=autoOpen(graph,mode==='overview'?90:600);for(const[id,value]of choices)value?open.add(id):open.delete(id);
lift=id=>{const n=byId.get(id);if(!n||!n.path||n.type==='external'||n.type==='unresolved')return id;const parts=n.path.split('/');
for(let i=1;i<parts.length+(n.type==='folder'?1:0);i++){const dir='dir:'+parts.slice(0,i).join('/');if(byId.has(dir)&&!open.has(dir))return dir}return id};
ids=new Set([...ids].map(lift));note='Progetto grande: alcune cartelle sono chiuse. Doppio clic per aprire o chiudere una cartella.';opened=open}}
// Filtri scelti dall'utente.
const folder=f.folder,pass=n=>!f.types.includes(n.type)&&(!n.lang||!f.langs.includes(n.lang))&&(!folder||n.type==='external'||n.path===folder||n.path?.startsWith(folder+'/'));
let nodes=[...ids].map(i=>byId.get(i)).filter(n=>n&&pass(n));
if(f.scope==='internal')nodes=nodes.filter(n=>n.type!=='external');
// In File Map le cartelle aperte sono i riquadri: come nodi restano solo quelle chiuse.
if(mode==='files')nodes=nodes.filter(n=>n.type!=='folder'||opened&&!opened.has(n.id));
let shown=new Set(nodes.map(n=>n.id));
const merged=new Map();
for(const e of graph.edges){if(!types.test(e.type)||f.edges.includes(e.type))continue;
const from=lift(e.from),to=lift(e.to);if(f.certainty.includes(e.certainty))continue;
if(!from||!to||!shown.has(from)||!shown.has(to)||from===to&&from!==e.from)continue;
if(mode==='components'&&from===to)continue;
if(f.cycles&&!e.cycle)continue;
const k=from+'\n'+to+'\n'+e.type,old=merged.get(k);if(old){old.weight++;if(e.cycle)old.cycle=true;if(e.certainty==='verified')old.certainty='verified'}else merged.set(k,{...e,from,to,weight:1})}
let edges=[...merged.values()];
if(f.scope==='external'){const keep=new Set();edges=edges.filter(e=>byId.get(e.to)?.type==='external');edges.forEach(e=>{keep.add(e.from);keep.add(e.to)});nodes=nodes.filter(n=>keep.has(n.id))}
if(f.cycles){const keep=new Set();edges.forEach(e=>{keep.add(e.from);keep.add(e.to)});nodes=nodes.filter(n=>keep.has(n.id));if(!nodes.length)note='Nessuna dipendenza circolare in questa vista.'}
if(nodes.length>LIMIT){const degree=new Map();for(const e of edges){degree.set(e.from,(degree.get(e.from)||0)+1);degree.set(e.to,(degree.get(e.to)||0)+1)}
note='Mostrati '+LIMIT+' nodi su '+nodes.length+' (i più collegati). Filtra per cartella per vedere il resto.';
nodes=nodes.sort((a,b)=>(degree.get(b.id)||0)-(degree.get(a.id)||0)).slice(0,LIMIT);shown=new Set(nodes.map(n=>n.id));edges=edges.filter(e=>shown.has(e.from)&&shown.has(e.to))}
// Solo i dintorni della selezione, fino alla distanza scelta.
if(f.focus&&f.around.length){const keep=new Set(f.around.map(lift).filter(i=>nodes.some(n=>n.id===i)));if(keep.size){const next=new Map();for(const e of edges)if(e.type!=='contains'){(next.get(e.from)||next.set(e.from,[]).get(e.from)).push(e.to);(next.get(e.to)||next.set(e.to,[]).get(e.to)).push(e.from)}
let front=[...keep];for(let d=0;d<f.focus&&front.length;d++){const more=[];for(const v of front)for(const w of next.get(v)||[])if(!keep.has(w)){keep.add(w);more.push(w)}front=more}
nodes=nodes.filter(n=>keep.has(n.id));edges=edges.filter(e=>keep.has(e.from)&&keep.has(e.to));note='Isolati '+nodes.length+' elementi attorno alla selezione.'}}
// Una cartella riassume i file che contiene.
const count=new Map(),sum=new Map();for(const n of graph.nodes)if(n.type==='file'){const p=n.path.split('/');for(let i=1;i<p.length;i++){const d='dir:'+p.slice(0,i).join('/');count.set(d,(count.get(d)||0)+1);const s=sum.get(d)||{maxCx:0,in:0,out:0,external:0,lines:0};s.maxCx=Math.max(s.maxCx,n.maxCx||0);s.in+=n.in||0;s.out+=n.out||0;s.external+=n.external||0;s.lines+=n.lines;sum.set(d,s)}}
nodes=nodes.map(n=>({...n,...sum.get(n.id),open:!opened||opened.has(n.id),count:count.get(n.id),group:mode==='functions'?n.path:dirOf(n.type==='folder'?n.path+'/x':n.path||'')}));
if(!note&&!edges.some(e=>e.type!=='contains'&&e.type!=='defines'))note='Nessuna relazione individuata in questa vista.';
return{nodes,edges,note,kind,hulls:mode==='files'||mode==='functions'}}
