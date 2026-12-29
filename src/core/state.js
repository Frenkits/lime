import {emit} from './event-bus.js';
let S={files:{'main.js':"function somma(a, b) {\n  return a + b;\n}\n\nconsole.log('Totale:', somma(2, 3));\n",'index.html':'<h1>Ciao da LIME</h1>\n<script src="main.js"><\/script>\n'},open:['main.js','index.html'],active:'main.js',autos:[{name:'Guardiano del salvataggio',trigger:'save',ext:'.js',on:true,steps:['check','run','fix']}],snaps:[],log:[],set:{accent:'#B7FF35',size:14}};
try{const d=JSON.parse(localStorage.getItem('lime'));if(d&&d.files)S=d}catch{}
const persist=()=>{try{localStorage.setItem('lime',JSON.stringify(S))}catch{emit('notice','Memoria del browser non disponibile: le modifiche non restano salvate.')}};
S.activity??=[];S.recent??=[];
const ui={view:'Explorer',tab:'Console'},out={Console:[],Problemi:[],'Attività AI':[]};

export {S,persist,ui,out};
