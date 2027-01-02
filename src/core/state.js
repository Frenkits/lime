import {emit} from './event-bus.js';
import {readAll,setup,changes,commit} from '../storage/big-store.js';
const guardian=()=>({name:'Guardiano del salvataggio',trigger:'save',ext:'.js',on:true,steps:['check','run','fix']});
let S={files:{'main.js':"function somma(a, b) {\n  return a + b;\n}\n\nconsole.log('Totale:', somma(2, 3));\n",'index.html':'<h1>Ciao da LIME</h1>\n<script src="main.js"><\/script>\n'},open:['main.js','index.html'],active:'main.js',autos:[guardian()],snaps:[],log:[],set:{accent:'#B7FF35',size:14}};
try{const d=JSON.parse(localStorage.getItem('lime'));if(d&&d.files)S=d}catch{}
// Chi aveva già dei file li ritrova nel primo progetto.
S.project??={id:'p1',name:'Il mio progetto'};S.git??=null;S.linked??=null;S.folders??=[];S.projects??={};
let stale=false;
// I file degli snapshot si spostano in IndexedDB (vedi snapshot-manager): quando sono lì al sicuro,
// qui resta solo il riferimento. "written" sono quelli già salvati interi nel browser: non si tolgono mai.
const archived=new Set(),written=new Set();
const allSnaps=()=>[...(S.snaps||[]),...Object.values(S.projects||{}).flatMap(p=>p.data.snaps||[])];
// Nelle copie "leggere" i file dei progetti restano fuori: stanno nella memoria grande (vedi big-store).
const holders=()=>[[S.project.id,S],...Object.entries(S.projects).map(([id,p])=>[id,p.data])];
const serialize=(skip,bare,slim)=>{const own=slim&&new Set(holders().map(h=>h[1]));return JSON.stringify(S,function(k,v){return bare&&k==='proposal'?undefined:k==='files'&&own&&own.has(this)?{}:k==='files'&&this.snap&&(archived.has(this.snap)||skip?.has(this.snap))?undefined:v})};
for(const s of allSnaps())if(s.snap&&s.files)written.add(s.snap);
function write(slim){const put=text=>localStorage.setItem('lime',text);
try{put(serialize(null,false,slim));for(const s of allSnaps())if(s.snap&&s.files)written.add(s.snap);return true}catch{}
// Spazio finito: prima di tutto si salvano i file del progetto. Gli snapshot nuovi aspettano in memoria.
// La proposta AI è la prima a restare fuori: si può richiedere di nuovo, i file no.
if(S.proposal)try{put(serialize(null,true,slim));return true}catch{}
const waiting=new Set(allSnaps().filter(s=>s.files&&s.snap&&!archived.has(s.snap)&&!written.has(s.snap)).map(s=>s.snap));
if(waiting.size)try{put(serialize(waiting,true,slim));emit('snapshot:waiting');return true}catch{}
return false}
const full=()=>{emit('notice','Memoria del browser non disponibile: le modifiche non restano salvate.');return false};

// I file vanno sempre anche nella memoria grande. Finché sono pochi restano pure nel vecchio posto, scritto
// all'istante; quando sono tanti lì restano solo le modifiche non ancora confermate.
const LIMIT=2e6;
let saved=new Map(),token=null,ready=false,loaded=true,unsafe=false,timer=0,queue=Promise.resolve(),warned=false;
const current=()=>new Map(holders().map(([id,h])=>[id,h.files||{}]));
const size=()=>holders().reduce((n,[,h])=>n+Object.values(h.files||{}).reduce((m,t)=>m+t.length,0),0);
const persist=()=>{if(stale||!loaded)return false;
// La cartella di sicurezza aspetta questo segnale per sapere che c'è qualcosa di nuovo.
emit('saved');
S.$seq=(S.$seq||0)+1;
if(!(ready&&size()>LIMIT)){delete S.$big;if(write(false)){unsafe=false;later();return true}if(!ready)return full()}
S.$big=token;const c=changes(saved,current());S.$pending={put:c.put,del:c.del};
const ok=write(true);delete S.$pending;unsafe=!ok;later(ok?250:0);return true};
function later(ms=250){if(!token)return;clearTimeout(timer);timer=setTimeout(flush,ms)}
function flush(){clearTimeout(timer);return queue=queue.then(async()=>{if(stale||!loaded||!token)return;
const c=changes(saved,current());if(!c.any)return;await commit(saved,c,S.$seq||0);
if(unsafe||S.$big){persist();if(unsafe)full()}}).catch(()=>{if(S.$big&&!warned){warned=true;setTimeout(()=>{warned=false},60000);full()}})}
async function start(){const before=localStorage.getItem('lime'),data=await readAll();
// Il contatore non deve mai tornare indietro, altrimenti le ultime modifiche verrebbero ignorate.
const late=(S.$seq||0)>data.seq?S.$pending:null;S.$seq=Math.max(S.$seq||0,data.seq);delete S.$pending;
if(S.$big){// I file si leggono da lì; poi le modifiche che non avevano fatto in tempo ad arrivarci.
if(data.id!==S.$big)throw new Error('archivio dei file non trovato');
for(const[id,h]of holders()){const p=data.projects.get(id),files=new Map((p?.names||[]).map(n=>[n,p.files.get(n)]));
for(const[n,t]of Object.entries(h.files||{}))files.set(n,t);
for(const[pid,n,t]of late?.put||[])if(pid===id)files.set(n,t);
for(const[pid,n]of late?.del||[])if(pid===id)files.delete(n);
h.files=Object.fromEntries(files)}
token=data.id;saved=data.projects;loaded=true;ready=true;persist();return}
const id=data.id||Date.now().toString(36)+Math.random().toString(36).slice(2);
if(!data.id)await setup(id,before);
token=id;saved=data.projects;await flush();
// Si rilegge: solo se è identico a quello scritto ci si può fidare.
await(queue=queue.then(async()=>{const check=await readAll(),mine=new Map([...saved].map(([pid,p])=>[pid,Object.fromEntries(p.names.map(n=>[n,p.files.get(n)]))]));
if(changes(check.projects,mine).any)throw new Error('la rilettura non coincide');ready=true}));
if(size()>LIMIT)persist()}
addEventListener('beforeunload',e=>{if(unsafe&&!stale)e.preventDefault()});
addEventListener('pagehide',()=>flush());addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
// Due finestre si sovrascriverebbero i dati: quella rimasta indietro smette di salvare.
addEventListener('storage',e=>{if(e.key==='lime'&&!stale){stale=true;emit('stale')}});
S.activity??=[];S.recent??=[];
const ui={view:'Explorer',tab:'Console'},out={Console:[],Problemi:[],'Attività AI':[]};

// Con tanti file bisogna aspettare di averli letti prima di mostrare qualcosa; altrimenti si parte subito.
let loading=null;
if(S.$big){loaded=false;loading=start()}else start().catch(()=>{});

export {loading,S,persist,ui,out,guardian,archived,allSnaps};
