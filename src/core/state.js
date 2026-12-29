import {emit} from './event-bus.js';
const guardian=()=>({name:'Guardiano del salvataggio',trigger:'save',ext:'.js',on:true,steps:['check','run','fix']});
let S={files:{'main.js':"function somma(a, b) {\n  return a + b;\n}\n\nconsole.log('Totale:', somma(2, 3));\n",'index.html':'<h1>Ciao da LIME</h1>\n<script src="main.js"><\/script>\n'},open:['main.js','index.html'],active:'main.js',autos:[guardian()],snaps:[],log:[],set:{accent:'#B7FF35',size:14}};
try{const d=JSON.parse(localStorage.getItem('lime'));if(d&&d.files)S=d}catch{}
// Chi aveva già dei file li ritrova nel primo progetto.
S.project??={id:'p1',name:'Il mio progetto'};S.git??=null;S.projects??={};
let stale=false;
const persist=()=>{if(stale)return false;try{localStorage.setItem('lime',JSON.stringify(S));return true}catch{emit('notice','Memoria del browser non disponibile: le modifiche non restano salvate.');return false}};
// Due finestre si sovrascriverebbero i dati: quella rimasta indietro smette di salvare.
addEventListener('storage',e=>{if(e.key==='lime'&&!stale){stale=true;emit('stale')}});
S.activity??=[];S.recent??=[];
const ui={view:'Explorer',tab:'Console'},out={Console:[],Problemi:[],'Attività AI':[]};

export {S,persist,ui,out,guardian};
