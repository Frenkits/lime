import {emit} from './event-bus.js';
const guardian=()=>({name:'Guardiano del salvataggio',trigger:'save',ext:'.js',on:true,steps:['check','run','fix']});
let S={files:{'main.js':"function somma(a, b) {\n  return a + b;\n}\n\nconsole.log('Totale:', somma(2, 3));\n",'index.html':'<h1>Ciao da LIME</h1>\n<script src="main.js"><\/script>\n'},open:['main.js','index.html'],active:'main.js',autos:[guardian()],snaps:[],log:[],set:{accent:'#B7FF35',size:14}};
try{const d=JSON.parse(localStorage.getItem('lime'));if(d&&d.files)S=d}catch{}
// Chi aveva già dei file li ritrova nel primo progetto.
S.project??={id:'p1',name:'Il mio progetto'};S.git??=null;S.projects??={};
let stale=false;
// I file degli snapshot si spostano in IndexedDB (vedi snapshot-manager): quando sono lì al sicuro,
// qui resta solo il riferimento. "written" sono quelli già salvati interi nel browser: non si tolgono mai.
const archived=new Set(),written=new Set();
const allSnaps=()=>[...(S.snaps||[]),...Object.values(S.projects||{}).flatMap(p=>p.data.snaps||[])];
const serialize=(skip,bare)=>JSON.stringify(S,function(k,v){return bare&&k==='proposal'?undefined:k==='files'&&this.snap&&(archived.has(this.snap)||skip?.has(this.snap))?undefined:v});
for(const s of allSnaps())if(s.snap&&s.files)written.add(s.snap);
const persist=()=>{if(stale)return false;
try{localStorage.setItem('lime',serialize());for(const s of allSnaps())if(s.snap&&s.files)written.add(s.snap);return true}catch{}
// Spazio finito: prima di tutto si salvano i file del progetto. Gli snapshot nuovi aspettano in memoria.
// La proposta AI è la prima a restare fuori: si può richiedere di nuovo, i file no.
if(S.proposal)try{localStorage.setItem('lime',serialize(null,true));return true}catch{}
const waiting=new Set(allSnaps().filter(s=>s.files&&s.snap&&!archived.has(s.snap)&&!written.has(s.snap)).map(s=>s.snap));
if(waiting.size)try{localStorage.setItem('lime',serialize(waiting,true));emit('snapshot:waiting');return true}catch{}
emit('notice','Memoria del browser non disponibile: le modifiche non restano salvate.');return false};
// Due finestre si sovrascriverebbero i dati: quella rimasta indietro smette di salvare.
addEventListener('storage',e=>{if(e.key==='lime'&&!stale){stale=true;emit('stale')}});
S.activity??=[];S.recent??=[];
const ui={view:'Explorer',tab:'Console'},out={Console:[],Problemi:[],'Attività AI':[]};

export {S,persist,ui,out,guardian,archived,allSnaps};
