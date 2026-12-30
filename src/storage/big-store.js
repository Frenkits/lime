// La memoria grande del browser (IndexedDB) per i file dei progetti: un record per file, più l'elenco
// ordinato dei nomi di ogni progetto. Ogni scrittura è un'unica transazione: o riesce tutta o non cambia nulla.
const STORES=['files','index','meta'];
let db=null;
const open=()=>db??=new Promise((ok,no)=>{const r=indexedDB.open('lime-files',1);r.onupgradeneeded=()=>{for(const s of STORES)r.result.createObjectStore(s)};
r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();db=null};ok(r.result)};r.onerror=()=>no(r.error)}).catch(e=>{db=null;throw e});
async function tx(mode,work){const d=await open();return new Promise((ok,no)=>{const t=d.transaction(STORES,mode),out=work(n=>t.objectStore(n));
t.oncomplete=()=>ok(out);t.onerror=t.onabort=()=>no(t.error||new Error('scrittura annullata'))})}
async function readAll(){const q=await tx('readonly',s=>({fk:s('files').getAllKeys(),fv:s('files').getAll(),ik:s('index').getAllKeys(),iv:s('index').getAll(),id:s('meta').get('id'),seq:s('meta').get('seq')}));
const projects=new Map(q.ik.result.map((id,i)=>[id,{names:q.iv.result[i],files:new Map()}]));
q.fk.result.forEach(([id,name],i)=>projects.get(id)?.files.set(name,q.fv.result[i]));
for(const p of projects.values())if(p.names.some(n=>!p.files.has(n)))throw new Error('archivio incompleto');
return{id:q.id.result,seq:q.seq.result||0,projects}}
// La prima volta si mette da parte, com'era, quello che c'era nel vecchio posto.
const setup=(id,before)=>tx('readwrite',s=>{s('meta').put(id,'id');if(before)s('meta').put(before,'prima')});
// Cosa è cambiato rispetto a ciò che è già scritto.
function changes(saved,current){const put=[],del=[],index=[],gone=[];
for(const[id,files]of current){const old=saved.get(id),names=Object.keys(files);
for(const n of names)if(old?.files.get(n)!==files[n])put.push([id,n,files[n]]);
if(old)for(const n of old.files.keys())if(!Object.hasOwn(files,n))del.push([id,n]);
if(!old||old.names.length!==names.length||names.some((n,i)=>old.names[i]!==n))index.push([id,names])}
for(const[id,old]of saved)if(!current.has(id)){for(const n of old.files.keys())del.push([id,n]);gone.push(id)}
return{put,del,index,gone,any:put.length+del.length+index.length+gone.length>0}}
async function commit(saved,c,seq){await tx('readwrite',s=>{for(const[id,n,t]of c.put)s('files').put(t,[id,n]);for(const[id,n]of c.del)s('files').delete([id,n]);
for(const[id,names]of c.index)s('index').put(names,id);for(const id of c.gone)s('index').delete(id);s('meta').put(seq,'seq')});
for(const[id,names]of c.index){const p=saved.get(id);if(p)p.names=names;else saved.set(id,{names,files:new Map()})}
for(const[id,n,t]of c.put)saved.get(id).files.set(n,t);for(const[id,n]of c.del)saved.get(id)?.files.delete(n);for(const id of c.gone)saved.delete(id)}
export {readAll,setup,changes,commit};
