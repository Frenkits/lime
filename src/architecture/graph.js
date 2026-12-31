// ArchitectureGraph: dai dati dei file ai nodi e collegamenti. Nessuna grafica qui.
// certainty: 'verified' (certa, dimostrata dal codice), 'potential' (probabile), 'dynamic' (decisa in esecuzione), 'unknown' (non determinabile).
import {addMetrics} from './metrics.js';
export const RANK={verified:3,potential:2,dynamic:1,unknown:0};
import {extOf} from './parsers/index.js';
const TRY=['js','ts','jsx','tsx','mjs','cjs','json','mts','cts','vue','css'];
const BUILTIN=new Set('assert buffer child_process cluster crypto dgram dns events fs http http2 https net os path perf_hooks process querystring readline stream string_decoder timers tls tty url util v8 vm worker_threads zlib'.split(' '));
const dirOf=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'';
function join(dir,rel){const out=dir?dir.split('/'):[];for(const x of rel.split('/')){if(x==='..'){if(!out.length)return null;out.pop()}else if(x&&x!=='.')out.push(x)}return out.join('/')}
export function resolvePath(files,from,spec){const clean=spec.replace(/[?#].*$/,'');if(!clean)return null;
const base=clean.startsWith('/')?join('',clean):join(dirOf(from),clean);if(base===null)return null;
if(files.has(base))return base;
const ext=extOf(base);if(/^[mc]?jsx?$/.test(ext)){const stem=base.slice(0,-ext.length);for(const e of['ts','tsx','mts','cts'])if(files.has(stem+e))return stem+e}
for(const e of TRY)if(files.has(base+'.'+e))return base+'.'+e;
for(const e of TRY){const i=(base?base+'/':'')+'index.'+e;if(files.has(i))return i}
return null}
// Python: "a.b" è a/b.py oppure a/b/__init__.py; i punti iniziali partono dalla cartella del file.
export function resolvePython(files,from,spec){const dots=spec.match(/^\.*/)[0].length,path=spec.slice(dots).replace(/\./g,'/');
let bases=[dirOf(from),''];if(dots){const up=dirOf(from).split('/').filter(Boolean);if(dots-1>up.length)return null;bases=[up.slice(0,up.length-(dots-1)).join('/')]}
for(const b of bases){const base=[b,path].filter(Boolean).join('/');for(const c of path?[base+'.py',base+'/__init__.py']:[(base?base+'/':'')+'__init__.py'])if(files.has(c))return c}
return null}
const subModule=(spec,name)=>spec+(spec.endsWith('.')?'':'.')+name;
const STDLIB=new Set('abc argparse array ast asyncio base64 bisect builtins calendar collections contextlib copy csv dataclasses datetime decimal difflib enum fnmatch fractions functools gc getpass glob hashlib heapq hmac html http importlib inspect io itertools json logging math mimetypes numbers operator os pathlib pickle platform pprint queue random re secrets shlex shutil signal socket sqlite3 stat statistics string struct subprocess sys tempfile textwrap threading time timeit tkinter traceback types typing unicodedata unittest urllib uuid venv warnings weakref xml zipfile zlib zoneinfo __future__'.split(' '));
// Componenti fortemente connesse (Tarjan senza ricorsione): ogni gruppo è una dipendenza circolare.
export function cycles(ids,edges){const next=new Map(ids.map(i=>[i,[]]));for(const[a,b]of edges)next.get(a)?.push(b);
const index=new Map(),low=new Map(),on=new Set(),stack=[],groups=[];let n=0;
for(const start of ids){if(index.has(start))continue;const work=[[start,0]];
while(work.length){const top=work.at(-1),[v,i]=top;
if(i===0&&!index.has(v)){index.set(v,n);low.set(v,n++);stack.push(v);on.add(v)}
const list=next.get(v);if(i<list.length){top[1]++;const w=list[i];if(!index.has(w))work.push([w,0]);else if(on.has(w))low.set(v,Math.min(low.get(v),index.get(w)));continue}
work.pop();if(work.length){const p=work.at(-1)[0];low.set(p,Math.min(low.get(p),low.get(v)))}
if(low.get(v)===index.get(v)){const g=[];let w;do{w=stack.pop();on.delete(w);g.push(w)}while(w!==v);if(g.length>1||next.get(v).includes(v))groups.push(g)}}}
// Per ogni gruppo un percorso concreto che torna al punto di partenza.
return groups.map(g=>{const inside=new Set(g),first=[...g].sort()[0],prev=new Map(),queue=[first];
while(queue.length){const v=queue.shift();for(const w of next.get(v)){if(!inside.has(w))continue;if(w===first){const path=[v];while(path[0]!==first)path.unshift(prev.get(path[0]));return{files:g.sort(),path:[...path,first]}}if(!prev.has(w)){prev.set(w,v);queue.push(w)}}}
return{files:g,path:g}})}

export function buildGraph(analyses,{excluded=[],locks=[]}={}){
const data=new Map(analyses.map(a=>[a.path,a])),files=new Set([...data.keys(),...excluded]);
const nodes=new Map(),edges=new Map();
const node=n=>(nodes.has(n.id)||nodes.set(n.id,n),nodes.get(n.id));
const edge=(from,to,type,certainty='verified',line,name,flags={})=>{const k=from+'\n'+to+'\n'+type;let e=edges.get(k);
if(!e)edges.set(k,e={from,to,type,certainty,lines:[],names:[],...flags});else{if(RANK[certainty]>RANK[e.certainty])e.certainty=certainty;
// lazy, condizionale e solo-tipo valgono se lo sono tutte le occorrenze.
for(const f of['lazy','conditional','typeOnly'])if(e[f]&&!flags[f])delete e[f]}
if(line&&e.lines.length<20&&!e.lines.includes(line))e.lines.push(line);if(name&&!e.names.includes(name))e.names.push(name)};
const folder=path=>{if(!path)return null;const id='dir:'+path;if(!nodes.has(id)){node({id,type:'folder',name:path.split('/').pop(),path});const up=folder(dirOf(path));if(up)edge(up,id,'contains')}return id};
const symId=(path,s)=>'sym:'+path+'#'+s;
for(const a of data.values()){const id='file:'+a.path;
node({id,type:'file',name:a.path.split('/').pop(),path:a.path,lang:a.lang,size:a.size,lines:a.lines,skip:a.skip,errors:a.errors.length?a.errors:undefined,unknown:a.unknown.length?a.unknown:undefined,module:a.module,hash:a.hash,exports:a.exports.map(x=>x.from?x.name+' da '+x.from:x.name)});
const dir=folder(dirOf(a.path));if(dir)edge(dir,id,'contains');
for(const s of a.symbols){node({id:symId(a.path,s.id),type:s.kind,name:s.name,path:a.path,lang:a.lang,line:s.line,endLine:s.endLine,params:s.params,component:s.component,base:s.base,cx:s.cx,fp:s.fp,hook:s.hook,exported:a.exports.some(x=>x.local===s.id)||undefined,unknown:s.unknown.length?s.unknown:undefined,owner:s.parent?symId(a.path,s.parent):id});
edge(s.parent?symId(a.path,s.parent):id,symId(a.path,s.id),'defines','verified',s.line)}}
// Dipendenze dichiarate nei package.json.
const declared=new Map();
for(const a of data.values())for(const d of a.pkg?.deps||[]){declared.set(d.name,d);node({id:'ext:'+d.name,type:'external',name:d.name,kind:'pacchetto',version:d.version,dep:d.type});edge('file:'+a.path,'ext:'+d.name,'declares')}
const external=(name,kind)=>{const d=declared.get(name);return node({id:'ext:'+name,type:'external',name,kind,version:d?.version,dep:d?.type||(kind==='pacchetto'?'non dichiarata':undefined)}).id};
const missing=(spec,why)=>node({id:'missing:'+spec,type:'unresolved',name:spec,why}).id;
const targets=new Map(); // file|spec → destinazione
for(const a of data.values()){const id='file:'+a.path;
for(const im of a.imports){const spec=im.spec,flags={};if(im.lazy)flags.lazy=true;if(im.conditional)flags.conditional=true;if(im.kind==='type')flags.typeOnly=true;
if(a.lang==='Python'){const path=resolvePython(files,a.path,spec),mods=im.names.map(n=>({n,p:resolvePython(files,a.path,subModule(spec,n.imported))})),link=(to,certainty,name)=>edge(id,to,'import',certainty,im.line,name,flags);
for(const{n,p}of mods)if(p&&p!==a.path&&data.has(p))link('file:'+p,'verified',n.imported);
if(path){targets.set(a.path+'\n'+spec,'file:'+path);const rest=mods.filter(x=>!x.p);if(data.has(path)&&path!==a.path&&(rest.length||!im.names.length)){link('file:'+path,'verified');for(const{n}of rest)link('file:'+path,'verified',n.imported)}}
else if(!mods.some(x=>x.p)){const top=spec.split('.')[0];
if(!top||[...files].some(f=>f.startsWith(top+'/')))link(missing(spec,'file non presente nel progetto'),'unknown');
else link(external(top,STDLIB.has(top)?'modulo di Python':'pacchetto Python'),'verified')}
continue}
let to=null,certainty='verified',type=im.kind==='reexport'?'reexport':/^(asset|link|page|fetch)$/.test(im.kind)?'asset':'import';
if(spec===null){const[pre,post]=im.pattern||['',''];
// Si conosce solo una parte del percorso: i file che corrispondono sono candidati, non certezze.
if(/^\.{1,2}\//.test(pre)&&pre.length>2){const base=join(dirOf(a.path),pre.slice(0,pre.lastIndexOf('/')+1)),head=(base?base+'/':'')+pre.slice(pre.lastIndexOf('/')+1);
const hits=base===null?[]:[...data.keys()].filter(p=>p!==a.path&&p.startsWith(head)&&(post?p.endsWith(post):/\.([cm]?[jt]sx?|vue|json)$/.test(p))).slice(0,40);
if(hits.length){for(const p of hits)edge(id,'file:'+p,'import','dynamic',im.line,null,flags);continue}}
edge(id,missing('import dinamico in '+a.path,'il nome del modulo viene calcolato durante l’esecuzione'),type,'dynamic',im.line,null,flags);continue}
if(/^(https?:)?\/\//i.test(spec)){if(im.kind==='fetch'||im.kind==='page')continue;let host=spec;try{host=new URL(spec,'https://x').host}catch{}to=external(host,'indirizzo web')}
else{const local=im.html||/^(\.|\/)/.test(spec)||/css-import|asset|fetch/.test(im.kind);
let path=local?resolvePath(files,a.path,spec):null;if(!path&&!local&&files.has(spec))path=spec;
if(path){if(!data.has(path))continue;to='file:'+path;if(im.kind==='fetch')certainty='potential'}
else if(im.kind==='fetch')continue; // spesso è un indirizzo del server, non un file
else if(local){to=missing(spec,'file non presente nel progetto');certainty='unknown'}
else if(/^(@\/|~\/|#)/.test(spec)){to=missing(spec,'alias di percorso non risolvibile');certainty='unknown'}
else{const bare=spec.startsWith('node:')?spec.slice(5):spec,name=bare.split('/').slice(0,bare.startsWith('@')?2:1).join('/');to=external(name,spec.startsWith('node:')||BUILTIN.has(name)&&!declared.has(name)?'modulo di Node':'pacchetto')}}
targets.set(a.path+'\n'+spec,to);
if(!(im.kind==='page')||to!==id){edge(id,to,type,certainty,im.line,null,flags);for(const n of im.names)edge(id,to,type,certainty,0,n.imported,flags)}}
for(const x of a.exports)if(x.from){const to=targets.get(a.path+'\n'+x.from);if(to)edge(id,to,'reexport','verified',x.line,x.name)}}
// Trova il simbolo esportato, seguendo anche le riesportazioni.
function exported(path,name,seen=new Set()){const a=data.get(path),key=path+'\n'+name;if(!a||seen.has(key))return null;seen.add(key);
for(const x of a.exports){if(x.name!==name)continue;if(x.from){const to=targets.get(path+'\n'+x.from);return to?.startsWith('file:')?exported(to.slice(5),x.local,seen):null}
if(!x.local)return null;if(nodes.has(symId(path,x.local)))return symId(path,x.local);
const im=a.imports.find(i=>i.names.some(n=>n.local===x.local));if(im){const to=targets.get(path+'\n'+im.spec);return to?.startsWith('file:')?exported(to.slice(5),im.names.find(n=>n.local===x.local).imported,seen):null}return null}
for(const x of a.exports)if(x.name==='*'&&name!=='default'){const to=targets.get(path+'\n'+x.from);if(to?.startsWith('file:')){const r=exported(to.slice(5),name,seen);if(r)return r}}
// CommonJS senza exports espliciti: nessuna ipotesi.
return null}
// Script caricati dalla stessa pagina senza moduli: condividono i nomi globali.
const together=new Map();
for(const a of data.values())if(a.lang==='HTML'){const group=[a.path,...(a.scripts||[]).filter(s=>!s.module).map(s=>resolvePath(files,a.path,s.spec)).filter(p=>p&&data.has(p))];
for(const p of group){const s=together.get(p)||new Set();group.forEach(x=>s.add(x));together.set(p,s)}}
for(const a of data.values())for(const r of a.refs){const from=r.from?symId(a.path,r.from):'file:'+a.path;if(!nodes.has(from))continue;
let to=null,certainty='verified';
if(r.sym){to=symId(a.path,r.sym);if(!nodes.has(to)){if(r.soft){const n=nodes.get(from);(n.unknown??=[]).includes(r.soft)||n.unknown.push(r.soft)}continue}}
else if(r.imp!==undefined){let file=targets.get(a.path+'\n'+r.imp),want=r.name,member=r.member;
// In Python il nome importato può essere a sua volta un file: modulo.funzione().
if(a.lang==='Python'&&member){const p=resolvePython(files,a.path,subModule(r.imp,want));if(p){file='file:'+p;want=member;member=null}}
if(!file?.startsWith('file:'))continue;
let name=exported(file.slice(5),want);if(name&&member){const m=name+'.'+member;name=nodes.has(m)?m:null}to=name;if(!to)continue}
else if(r.global){const group=together.get(a.path);if(!group)continue;const defs=[...group].filter(p=>data.get(p).globals.includes(r.global));if(defs.length!==1)continue;to=symId(defs[0],r.global);certainty='potential'}
if(!to||to===from)continue;
const t=/^(extends|implements|render|use)$/.test(r.type)?r.type:'call';
edge(from,to,t,certainty,r.line)}
// Un "uso" è superfluo se c'è già una chiamata tra gli stessi nodi.
for(const[k,e]of edges)if(e.type==='use'&&['call','render','extends'].some(t=>edges.has(e.from+'\n'+e.to+'\n'+t)))edges.delete(k);

const list=[...edges.values()],fileNodes=[...nodes.values()].filter(n=>n.type==='file');
const links=list.filter(e=>(e.type==='import'||e.type==='reexport')&&e.certainty==='verified'&&!e.typeOnly&&e.to.startsWith('file:'));
const loops=cycles(fileNodes.map(n=>n.id),links.map(e=>[e.from,e.to]));
for(const c of loops){const set=new Set(c.files);for(const id of c.files)nodes.get(id).cycle=true;for(const e of links)if(set.has(e.from)&&set.has(e.to))e.cycle=true}
// Punti di ingresso.
const entry=(path,certainty,why)=>{const n=nodes.get('file:'+path);if(n&&(!n.entry||certainty==='verified')){n.entry=certainty;n.why=why}};
for(const a of data.values()){if(a.lang==='HTML'){const name=a.path.split('/').pop().toLowerCase();if(name==='index.html'||!a.path.includes('/')){entry(a.path,'verified','pagina HTML');for(const s of a.scripts||[]){const p=resolvePath(files,a.path,s.spec);if(p)entry(p,'verified','script caricato da '+a.path)}}}
for(const e of a.pkg?.entries||[]){const p=resolvePath(files,a.path,e.startsWith('.')?e:'./'+e);if(p)entry(p,'verified','indicato in package.json')}}
const imported=new Set(list.filter(e=>e.type!=='contains'&&e.type!=='defines'&&e.to.startsWith('file:')).map(e=>e.to));
for(const a of data.values())for(const s of a.builds||[]){const p=resolvePath(files,a.path,s.startsWith('.')?s:'./'+s)||(files.has(s)?s:null);if(p)entry(p,'probable','punto di ingresso di una build, indicato in '+a.path)}
for(const a of data.values())if(a.lang==='Python'&&a.main)entry(a.path,'verified','ha il blocco __main__');
for(const n of fileNodes)if(!n.entry&&!imported.has(n.id)&&/^((main|index|app|server)\.[cm]?[jt]sx?|(main|app|__main__)\.py)$/.test(n.name))entry(n.path,'probable','nome tipico e nessun file lo importa');
// File mai raggiunti dai punti di ingresso: solo "potenzialmente" inutilizzati.
const out=new Map();for(const e of list)if(/^(import|reexport|asset)$/.test(e.type))(out.get(e.from)||out.set(e.from,[]).get(e.from)).push(e.to);
const reach=new Set(fileNodes.filter(n=>n.entry).map(n=>n.id)),queue=[...reach];
// Le chiamate tra script di una stessa pagina non aggiungono file: lì i file arrivano da <script>.
while(queue.length)for(const to of out.get(queue.pop())||[])if(!reach.has(to)){reach.add(to);queue.push(to)}
const unused=reach.size?fileNodes.filter(n=>!reach.has(n.id)&&/^(JavaScript|TypeScript|CSS|Vue|Python)$/.test(n.lang)&&!/(^|\/)(__init__|__main__|conftest|setup|test_[^/]*)\.py$/.test(n.path)&&!/(^|\/)(tests?|__tests__)\/|\.(test|spec|config|d)\.[^/]+$|(^|\/)(sw|service-worker)\.js$/.test(n.path)).map(n=>n.id):[];
for(const id of unused)nodes.get(id).unused=true;
// Quanto è collegato ogni file.
const fan=new Map(fileNodes.map(n=>[n.id,{in:new Set(),out:new Set()}]));
for(const e of list)if(/^(import|reexport|asset)$/.test(e.type)){fan.get(e.from)?.out.add(e.to);fan.get(e.to)?.in.add(e.from)}
for(const n of fileNodes){const f=fan.get(n.id);n.in=f.in.size;n.out=f.out.size}
const all=[...nodes.values()],count=t=>all.filter(n=>n.type===t).length;
const languages={};for(const n of fileNodes)if(n.lang)languages[n.lang]=(languages[n.lang]||0)+1;
const graph={nodes:all,edges:list,cycles:loops,unused,
stats:{files:fileNodes.length,folders:count('folder'),functions:count('function')+count('method'),classes:count('class'),dependencies:count('external'),
links:list.filter(e=>e.type!=='contains'&&e.type!=='defines').length,cycles:loops.length,languages,unresolved:count('unresolved'),
unsupported:fileNodes.filter(n=>n.skip).length,errors:fileNodes.filter(n=>n.errors).length,excluded:excluded.length}};
addMetrics(graph,{data,locks});return graph}
