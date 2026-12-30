// Analisi e disposizione girano qui, così l'interfaccia non si blocca mai.
import {analyze,VERSION} from './analyzer.js';
import {buildGraph} from './graph.js';
import {layout} from './layout.js';
const memory=new Map();let cancelled=false,chain=Promise.resolve();
// Cache su IndexedDB, una voce per progetto. Se non è disponibile si lavora solo in memoria.
const db=()=>new Promise((ok,no)=>{const q=indexedDB.open('lime-arch',1);q.onupgradeneeded=()=>q.result.createObjectStore('cache');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
async function store(mode,fn){try{const d=await db();return await new Promise((ok,no)=>{const t=d.transaction('cache',mode),r=fn(t.objectStore('cache'));t.oncomplete=()=>{d.close();ok(r.result)};t.onerror=()=>no(t.error)})}catch{return undefined}}
async function run({project,files,exclude,force}){cancelled=false;
let cache=force?{}:memory.get(project);
if(!cache){const saved=await store('readonly',s=>s.get(project));cache=saved?.version===VERSION?saved.files:{}}
const r=await analyze(files,{exclude,cache,cancelled:()=>cancelled,onProgress:(done,total,path)=>postMessage({t:'progress',project,done,total,path})});
memory.set(project,r.cache);
if(r.parsed)await store('readwrite',s=>s.put({version:VERSION,files:r.cache},project));
if(r.cancelled)return{cancelled:true};
return{graph:buildGraph(r.analyses,{excluded:r.excluded,locks:r.locks}),parsed:r.parsed,reused:r.reused,at:Date.now()}}
// Analisi di una vecchia copia dei file (confronto): non tocca la cache del progetto.
async function once({files,exclude}){const r=await analyze(files,{exclude});return buildGraph(r.analyses,{excluded:r.excluded,locks:r.locks})}
onmessage=({data:m})=>{
if(m.t==='cancel'){cancelled=true;return}
if(m.t==='forget'){memory.delete(m.project);store('readwrite',s=>s.delete(m.project));return}
chain=chain.then(async()=>{try{const result=m.t==='layout'?layout(m.nodes,m.edges,m):m.t==='once'?await once(m):await run(m);postMessage({t:'done',id:m.id,result})}catch(e){postMessage({t:'done',id:m.id,error:e.message||String(e)})}})};
