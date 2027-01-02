// "Salva una copia di tutto": ogni progetto con file, snapshot e cronologia Git, più i plugin.
// Le chiavi API e il token di GitHub stanno altrove e non entrano mai nella copia.
import {KEY} from '../ai/security/key-pattern.js';
import {S,persist} from '../core/state.js';
import {emit,render} from '../core/event-bus.js';
import {el,row,modal,close} from '../ui/components.js';
import {list,dataOf,newData,adopt as addCopy} from './project-manager.js';
import {filesOf,hold,keepSnapshot} from './snapshot-manager.js';
import {dumpRepo,restoreRepo,forget} from '../git/repo.js';
import {clean,TRIG} from '../automation/config.js';
import {accept} from '../automation/preview.js';
import {restored} from '../plugins/registry.js';
import {cleanBoards} from '../collab/board.js';
import {redact} from '../ai/security/credentials.js';
import {validName} from '../ai/paths.js';
// Negli schemi delle AI chiavi e token non si copiano mai.
const scrub=t=>redact(t).replace(new RegExp(KEY.source,'g'),'***');
const download=(name,text)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
async function collect(quiet){const projects=[],missing=[],secrets=new Set();
for(const{id,name}of list()){const d=dataOf(id),snaps=[];
for(const s of d.snaps||[]){const files=await filesOf(s);if(files)snaps.push({label:s.label,time:s.time,files});else missing.push(name+': snapshot “'+s.label+'”')}
let git=null;if(d.git){try{git={...d.git,repo:await dumpRepo(id,quiet)}}catch{missing.push(name+': cronologia Git')}}
for(const files of[d.files,...snaps.map(s=>s.files)])for(const[n,t]of Object.entries(files))if(KEY.test(t))secrets.add(name+' / '+n);
projects.push({name,files:d.files,folders:d.folders,open:d.open,active:d.active,autos:d.autos,set:d.set,activity:d.activity,log:d.log,runs:d.runs,chat:d.chat,boards:d.boards&&cleanBoards(d.boards,scrub),snaps,git})}
const plugins=Object.values(S.plugins||{}).map(p=>({code:p.code,data:p.data,rules:p.rules,signer:p.signer,history:p.history}));
return{backup:{limeBackup:1,date:new Date().toISOString(),projects,plugins},missing,secrets:[...secrets]}}
async function saveAll(){emit('notice','Preparo la copia di tutto…');
try{const{backup,missing,secrets}=await collect();
const go=()=>{close();download('lime-copia-'+backup.date.slice(0,10)+'.json',JSON.stringify(backup));S.backupAt=Date.now();persist();
emit('notice','Copia salvata: '+backup.projects.length+' progetti'+(missing.length?'. NON inclusi: '+missing.join(', '):'')+'. Controlla la cartella dei download.')};
// I tuoi file si copiano così come sono: se dentro c'è una chiave, devi saperlo prima.
if(secrets.length)modal(el('p','In questi file sembra esserci una chiave o un token scritto a mano:'),el('pre',secrets.join('\n')),el('small','La copia contiene i tuoi file così come sono. Toglila dai file, oppure conserva la copia al sicuro.'),row(el('button','Annulla',close),el('button','Salva comunque',go,'p')));else go()}
catch(e){emit('notice','Copia non riuscita: '+e.message)}}
// Il file arriva da fuori: si tiene solo ciò che ha la forma giusta.
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const textFiles=f=>Object.fromEntries(Object.entries(obj(f)).filter(([n,t])=>n&&n!=='__proto__'&&typeof t==='string'));
const items=(v,test,max)=>(Array.isArray(v)?v:[]).filter(x=>x&&typeof x==='object'&&test(x)).slice(0,max);
const str=v=>typeof v==='string';
function remote(r){if(!r||!/^[\w-]+$/.test(r.owner)||!/^[\w.-]+$/.test(r.repo))return null;
const map=Object.fromEntries(Object.entries(obj(r.map)).filter(([a,b])=>/^[0-9a-f]{40}$/.test(a)&&/^[0-9a-f]{40}$/.test(b)));
return{owner:r.owner,repo:r.repo,url:'https://github.com/'+r.owner+'/'+r.repo,private:!!r.private,initial:/^[0-9a-f]{40}$/.test(r.initial)?r.initial:'',map}}
async function restoreProject(p,failed){const files=textFiles(p.files),name=str(p.name)?p.name:'Progetto';
const autos=items(p.autos,a=>Array.isArray(a.steps),50).map(a=>({name:String(a.name||'Automazione').slice(0,60),trigger:Object.hasOwn(TRIG,a.trigger)?a.trigger:'manual',ext:str(a.ext)?a.ext.slice(0,20):'',on:false,steps:clean(a.steps)}));
const set={...S.set};if(/^#[0-9a-f]{6}$/i.test(p.set?.accent))set.accent=p.set.accent;if(p.set?.size>=11&&p.set?.size<=24)set.size=+p.set.size;if(['s','m','l'].includes(p.set?.miniSize))set.miniSize=p.set.miniSize;for(const k of['minimap','miniBlocks','wrap'])if(typeof p.set?.[k]==='boolean')set[k]=p.set[k];
const chat=items(p.chat,m=>str(m.text)&&str(m.kind)&&typeof m.t==='number',200).map(m=>({t:m.t,kind:m.kind,text:m.text.slice(0,8000),who:str(m.who)?m.who:'',to:str(m.to)?m.to:'',phase:str(m.phase)?m.phase:''}));
const data=newData(files,{folders:(Array.isArray(p.folders)?p.folders:[]).filter(validName).slice(0,500),boards:cleanBoards(p.boards,scrub),chat,autos,set,activity:items(p.activity,a=>str(a.text)&&str(a.e)&&typeof a.t==='number',200),log:[],
runs:items(p.runs,r=>str(r.name)&&Array.isArray(r.lines),20).map(r=>({name:r.name,t:+r.t||0,status:String(r.status),lines:r.lines.map(String).slice(0,100)}))});
const open=(Array.isArray(p.open)?p.open:[]).filter(n=>Object.hasOwn(files,n));if(open.length)data.open=open;if(Object.hasOwn(files,p.active))data.active=p.active;
const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
if(p.git){try{await restoreRepo(id,obj(p.git.repo));const m=p.git.merging;
data.git={merging:m&&str(m.oid)&&str(m.name)&&Array.isArray(m.conflicts)?{oid:m.oid,name:m.name,conflicts:m.conflicts.filter(str)}:null,staged:(Array.isArray(p.git.staged)?p.git.staged:[]).filter(str)};
const R=remote(p.git.remote);if(R)data.git.remote=R}catch(e){forget(id);failed.push(name+': cronologia Git ('+e.message+')')}}
return hold(async()=>{for(const s of items(p.snaps,x=>str(x.label),15))data.snaps.push(await keepSnapshot({label:s.label,time:String(s.time),files:textFiles(s.files)}));
if(addCopy(id,name,data))return true;forget(id);failed.push(name+': spazio del browser esaurito');return false})}
// Il ripristino aggiunge: non cancella e non sovrascrive nessun progetto presente.
async function restoreAll(backup){const failed=[];let done=0;emit('notice','Ripristino in corso…');
try{if(backup?.limeBackup!==1||!Array.isArray(backup.projects))throw new Error('non è una copia di LIME.');
for(const p of backup.projects)if(p&&typeof p==='object'&&await restoreProject(p,failed))done++;
for(const x of items(backup.plugins,x=>str(x.code),50)){try{restored(x,accept(Object.fromEntries(Object.entries(obj(x.data)).map(([k,v])=>[k,JSON.stringify(v)])))?obj(x.data):{})}catch{}}
persist();emit('plugins:changed');render();
emit('notice','Ripristinati '+done+' progetti, aggiunti a quelli che avevi. Automazioni e plugin ripristinati sono in pausa.'+(failed.length?' NON ripristinati: '+failed.join('; '):''))}
catch(e){emit('notice','Ripristino non riuscito: '+e.message)}}
async function restoreFile(file){let d;try{d=JSON.parse(await file.text())}catch{return emit('notice','File non valido: non è una copia di LIME.')}await restoreAll(d)}
export {saveAll,restoreAll,restoreFile,collect,KEY};
