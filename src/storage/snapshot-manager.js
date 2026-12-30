import {S,persist,archived,allSnaps} from '../core/state.js';
import {emit,on} from '../core/event-bus.js';
// Le copie dei file stanno in IndexedDB, che ha molto più spazio della memoria usata per il resto di LIME.
// Finché una copia non è scritta lì, resta anche dove stava prima: nessuno snapshot si perde nel passaggio.
let db=null;
const open=()=>db??=new Promise((ok,no)=>{const r=indexedDB.open('lime-snapshots',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');
r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}).catch(e=>{db=null;throw e});
async function store(mode,work){const d=await open();return new Promise((ok,no)=>{const t=d.transaction('files',mode),r=work(t.objectStore('files'));
t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let queue=Promise.resolve(),warned=false;
// Sposta le copie non ancora archiviate (anche quelle create con le versioni precedenti di LIME).
function archive(){return queue=queue.then(async()=>{const todo=allSnaps().filter(s=>s.files&&!archived.has(s.snap));if(!todo.length)return;
for(const s of todo)s.snap??=newId();
persist();
for(const s of todo){await store('readwrite',o=>o.put(s.files,s.snap));archived.add(s.snap)}
persist();await clean()}).catch(()=>{})}
// Toglie le copie che nessun progetto usa più (snapshot oltre il limite, progetti eliminati).
async function clean(){const keys=await store('readonly',o=>o.getAllKeys());
let saved={};try{saved=JSON.parse(localStorage.getItem('lime'))||{}}catch{return}
const used=new Set([...allSnaps(),...(saved.snaps||[]),...Object.values(saved.projects||{}).flatMap(p=>p.data.snaps||[])].map(s=>s.snap));
const old=keys.filter(k=>!used.has(k));if(old.length)await store('readwrite',o=>{for(const k of old)o.delete(k)})}
async function filesOf(s){if(s.files)return s.files;try{return await store('readonly',o=>o.get(s.snap))||null}catch{return null}}
function snapshot(label){S.snaps.unshift({snap:newId(),label,time:new Date().toLocaleString('it'),files:{...S.files}});S.snaps.length=Math.min(S.snaps.length,15);persist();archive();emit('snapshot:created',label)}
on('snapshot:waiting',()=>{if(warned)return;warned=true;setTimeout(()=>{warned=false},60000);setTimeout(()=>{if(allSnaps().some(s=>s.files&&!archived.has(s.snap)))emit('notice','Spazio del browser quasi pieno: i file sono salvati, ma uno snapshot recente potrebbe restare solo finché LIME è aperto.')},1500)});

// Lavora in coda con l'archiviazione, così la pulizia non toglie copie appena scritte.
const hold=work=>{const p=queue.then(work);queue=p.catch(()=>{});return p};
async function keepSnapshot({label,time,files}){const s={snap:newId(),label,time,files};try{await store('readwrite',o=>o.put(files,s.snap));archived.add(s.snap);delete s.files}catch{}return s}
export {snapshot,filesOf,archive,hold,keepSnapshot};
