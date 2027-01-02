// Più progetti: quello aperto sta direttamente in S (così il resto di LIME non cambia),
// gli altri aspettano in S.projects. Modelli AI, consumi e layout sono comuni a tutti.
import {S,persist,out,guardian} from '../core/state.js';
import {$,el,row,modal,close,confirmBox} from '../ui/components.js';
import {emit,render} from '../core/event-bus.js';
import {isBusy,pending,discard} from '../ai/ai-engine.js';
import {autoRunning} from '../automation/automation-engine.js';
import {resetPreview} from '../automation/execution-engine.js';
import {gitBusy,forget} from '../git/repo.js';
import {forgetArchitecture} from '../architecture/client.js';
import {pluginBusy} from '../plugins/host.js';
import {forget as forgetFolder} from './linked.js';
const KEYS=['files','open','active','autos','snaps','activity','set','log','git','runs','previewData','chat','chatRunning','debug','boards','linked','folders'];
const TEMPLATES={
'Sito web':{'index.html':'<link rel="stylesheet" href="style.css">\n<h1>Ciao</h1>\n<script src="main.js"><\/script>\n','style.css':'body { font-family: sans-serif; }\n','main.js':"console.log('Pronto');\n"},
'Script JavaScript':{'main.js':"console.log('Pronto');\n"},
'Script Python':{'main.py':"from saluti import saluta\n\nnome = input('Come ti chiami? ')\nprint(saluta(nome))\n",'saluti.py':"def saluta(nome):\n    return f'Ciao {nome}!'\n"},
'Vuoto':{}};
const pack=()=>Object.fromEntries(KEYS.map(k=>[k,S[k]]));
const list=()=>[{...S.project},...Object.entries(S.projects).map(([id,p])=>({id,name:p.name}))].sort((a,b)=>a.name.localeCompare(b.name,'it'));
const uniqueName=(name,skip)=>{const base=name.trim().slice(0,60)||'Progetto',used=new Set(list().filter(p=>p.id!==skip).map(p=>p.name));let n=base,i=2;while(used.has(n))n=base+' '+i++;return n};
const newData=(files,extra={})=>{const names=Object.keys(files),first=['index.html','main.js','main.py'].find(n=>n in files)||names[0]||'';
return{files:{...files},open:first?[first]:[],active:first,autos:[guardian()],snaps:[],activity:[],set:{...S.set},log:[],git:null,runs:[],chat:[],debug:null,boards:null,linked:null,folders:[],...extra}};
// Cambiare progetto mentre AI o automazioni scrivono mescolerebbe i file: prima si aspetta.
function whenFree(go){if(isBusy()||autoRunning()||gitBusy()||pluginBusy()){emit('notice','Attendi la fine dell’operazione in corso (AI, automazione, Git o plugin) prima di cambiare progetto.');return render()}
if(pending())return confirmBox('La proposta AI non ancora applicata verrà scartata. Continuare?',()=>{discard();go()});go()}
function load(id){const{name,data}=S.projects[id];delete S.projects[id];S.project={id,name};Object.assign(S,{git:null,runs:[],previewData:{},chat:[],chatRunning:false,debug:null,boards:null,linked:null,folders:[]},data);
resetPreview();for(const k in out)k==='frame'?out.frame=null:out[k]=[];emit('project:switched');render();emit('project:opened',name)}
function switchTo(id){if(!Object.hasOwn(S.projects,id))return;whenFree(()=>{S.projects[S.project.id]={name:S.project.name,data:pack()};load(id)})}
// Aggiunge e apre un progetto. Se la memoria del browser è piena non cambia nulla.
function addProject(name,data,done){whenFree(()=>{const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
S.projects[id]={name:uniqueName(name),data};
if(!persist()){delete S.projects[id];emit('notice','Progetto non creato: spazio del browser esaurito. Elimina progetti o snapshot.');return render()}
S.projects[S.project.id]={name:S.project.name,data:pack()};load(id);done?.()})}
function rename(id,name){name=uniqueName(name,id);if(id===S.project.id)S.project.name=name;else S.projects[id].name=name;render()}
const duplicate=id=>{const src=id===S.project.id?{name:S.project.name,data:pack()}:S.projects[id];const data=JSON.parse(JSON.stringify(src.data));
data.snaps=[];data.activity=[];data.git=null;data.runs=[];data.chat=[];data.chatRunning=false;data.linked=null;addProject(src.name+' (copia)',data)};
function remove(id){const others=list().filter(p=>p.id!==id);if(!others.length)return emit('notice','Non puoi eliminare l’unico progetto.');
// Si legge prima: eliminando il progetto aperto i suoi dati non finiscono tra quelli in attesa.
const link=dataOf(id).linked;
const drop=()=>{delete S.projects[id];forget(id);forgetArchitecture(id);if(link)forgetFolder(link.id);render()};
if(id!==S.project.id)return drop();
whenFree(()=>{load(others[0].id);drop()})}
function ask(title,value,label,ok,...more){const i=el('input','');i.value=value;i.ariaLabel='Nome del progetto';i.placeholder='Nome del progetto';
const go=()=>{if(!i.value.trim())return i.focus();close();ok(i.value)};i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
modal(el('p',title),i,...more,row(el('button','Annulla',close),el('button',label,go,'p')));i.focus();i.select()}
function newProject(){const t=el('select','');t.ariaLabel='Modello di partenza';for(const n in TEMPLATES)t.add(new Option(n,n));
ask('Nuovo progetto','','Crea progetto',name=>addProject(name,newData(TEMPLATES[t.value])),el('small','Modello di partenza'),t)}
function manage(){modal(el('p','Progetti'),...list().map(p=>row(
el('button',p.name+(p.id===S.project.id?' (aperto)':''),()=>{close();switchTo(p.id)},p.id===S.project.id?'on':''),
el('button','Rinomina',()=>ask('Rinomina progetto',p.name,'Salva nome',n=>{rename(p.id,n);manage()})),
el('button','Duplica',()=>{close();duplicate(p.id)}),
el('button','Elimina',()=>confirmBox('Eliminare il progetto “'+p.name+'” con file, snapshot e cronologia Git? Non si può annullare: esportalo prima (menu App) se vuoi tenerlo.'+(dataOf(p.id).linked?' La cartella sul PC e i suoi file non vengono toccati.':''),()=>remove(p.id))))),
row(el('button','Chiudi',close),el('button','Nuovo progetto',newProject,'p')))}
function drawProjects(){const s=$('project');s.replaceChildren(...list().map(p=>new Option(p.name,p.id)),new Option('+ Nuovo progetto…','+new'),new Option('Gestisci progetti…','+manage'));
s.value=S.project.id;document.title=S.project.name+' · LIME'}
function startProjects(){$('project').onchange=e=>{const v=e.target.value;e.target.value=S.project.id;v==='+new'?newProject():v==='+manage'?manage():switchTo(v)};drawProjects()}
// Per la copia di tutto: leggere un progetto e aggiungerne uno senza aprirlo.
const dataOf=id=>id===S.project.id?pack():S.projects[id].data;
function adopt(id,name,data){S.projects[id]={name:uniqueName(name),data};if(persist())return true;delete S.projects[id];return false}
export {dataOf,adopt,list,newData,addProject,switchTo,newProject,manage,drawProjects,startProjects};
