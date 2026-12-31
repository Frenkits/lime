// "Apri dal PC": file o una cartella diventano un progetto NUOVO. Gli originali vengono solo letti.
import {el,row,modal,close} from '../ui/components.js';
import {emit} from '../core/event-bus.js';
import {addProject,newData} from './project-manager.js';
import {KEY} from './backup.js';
const MB=1024*1024,ONE=2*MB,MANY=2000,HEAVY=20*MB,MOST=10000,HUGE=100*MB;
// Cartelle create dagli strumenti: non sono il tuo codice.
const SKIP=['node_modules','.git','__pycache__','.venv','venv'];
const PRIVATE=/-----BEGIN [A-Z ]*PRIVATE KEY-----/;
// Cosa entra e cosa no. node_modules e .git non vengono nemmeno letti.
async function scan(list,alive){const files=[],out={},suspect=[];let size=0;
const skip=(why,name)=>(out[why]??=[]).push(name);
let folder='';
for(const f of list){if(!alive())return null;
const parts=(f.webkitRelativePath||f.name).split('/');if(parts.length>1)folder=parts.shift();const name=parts.join('/');
const dir=parts.slice(0,-1).map(x=>x.toLowerCase()).find(x=>SKIP.includes(x));
if(dir){skip('cartella '+dir,name);continue}
if(parts.some(x=>!x||x==='.'||x==='..'||x==='__proto__'||x.toLowerCase()==='.git')){skip('nome non utilizzabile',name);continue}
if(f.size>ONE){skip('troppo grandi (oltre 2 MB)',name);continue}
let text;try{const bytes=new Uint8Array(await f.arrayBuffer());if(bytes.includes(0))throw 0;text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
catch{skip('non sono testo (o usano una codifica vecchia)',name);continue}
size+=f.size;if(files.length>=MOST||size>HUGE)return{tooMuch:true};
files.push({name,text,size:f.size});
if(KEY.test(text)||PRIVATE.test(text)||/(^|\/)\.env(\.(?!example|sample|template)[\w-]+)*$/i.test(name))suspect.push(name)}
// Prima i file in cima alla cartella: è uno di questi che si apre.
files.sort((a,b)=>a.name.split('/').length-b.name.split('/').length||a.name.localeCompare(b.name,'it'));
return{folder,files,out,suspect}}
const weight=n=>n<1024?n+' byte':n<MB?Math.round(n/1024)+' KB':(n/MB).toFixed(1).replace('.',',')+' MB';
const count=n=>n+' file';
function summary({folder,files,out,suspect}){
const boxes=suspect.map(n=>{const l=el('label',' '+n),b=el('input','');b.type='checkbox';b.value=n;l.prepend(b);return l});
const chosen=()=>{const no=new Set(boxes.map(l=>l.firstChild).filter(b=>!b.checked).map(b=>b.value));return files.filter(f=>!no.has(f.name))};
const total=el('p',''),warn=el('small','',null,'del'),name=el('input','');
const go=el('button','Crea progetto',()=>{const take=chosen();close();
addProject(name.value.trim()||folder||'Importato',newData(Object.fromEntries(take.map(f=>[f.name,f.text]))),()=>emit('notice','Creato un progetto nuovo con '+count(take.length)+'. I file sul PC non sono stati toccati.'))},'p');
const draw=()=>{const take=chosen(),size=take.reduce((s,f)=>s+f.size,0);total.textContent='Entrano '+count(take.length)+', '+weight(size)+'.';
warn.textContent=take.length>MANY||size>HEAVY?'È un progetto molto grande: LIME potrebbe diventare lento.':'';go.disabled=!take.length};
boxes.forEach(l=>l.firstChild.onchange=draw);
name.value=folder||'Importato';name.ariaLabel='Nome del nuovo progetto';
const excluded=Object.entries(out).map(([why,names])=>{const d=el('details','');d.append(el('summary',count(names.length)+': '+why),el('pre',names.slice(0,50).join('\n')+(names.length>50?'\n… e altri '+(names.length-50):'')));return d});
const list=el('div','',null,'picked');
list.append(total,warn,
...(boxes.length?[el('p','In questi file sembrano esserci chiavi o password. Restano fuori: spunta quelli che vuoi includere.'),...boxes]:[]),
...(excluded.length?[el('p','Esclusi:'),...excluded]:[]));
draw();modal(el('p','Nuovo progetto dai file del PC'),name,list,row(el('button','Annulla',close),go))}
async function read(list){if(!list.length)return;let on=true;
const stop=()=>{on=false;close()};modal(el('p','Leggo i file…'),row(el('button','Annulla',stop)));
const d=document.getElementById('dlg');d.oncancel=()=>{on=false};
const r=await scan(list,()=>on&&d.open);d.oncancel=null;if(!r)return;
if(r.tooMuch)return modal(el('p','Sono troppi file (più di '+MOST+' o di 100 MB). Scegli una cartella più piccola.'),el('button','Chiudi',close));
summary(r)}
function openFromPc(){const pick=folder=>()=>{const i=el('input','');i.type='file';i.multiple=true;if(folder)i.webkitdirectory=true;i.onchange=()=>read([...i.files]);i.click()};
modal(el('p','Apri dal PC'),el('small','Scegli file di testo o una cartella: diventano un progetto nuovo. LIME legge e basta: i file sul PC non cambiano e non vengono inviati a nessuno.'),
row(el('button','Scegli una cartella',pick(true),'p'),el('button','Scegli dei file',pick(false)),el('button','Annulla',close)))}
export {openFromPc,scan};
