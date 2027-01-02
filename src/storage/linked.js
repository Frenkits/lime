// Progetto collegato a una cartella del PC (solo app desktop). Sul PC si scrive soltanto quando lo chiedi tu:
// Ctrl+S, "Salva tutto", e le conferme per eliminare o rinominare.
import {S,persist} from '../core/state.js';
import {on,emit,render,side} from '../core/event-bus.js';
import {el,row,modal,close,confirmBox} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {desktop} from '../core/hosted.js';
import {KEY} from './backup.js';
import {newData,addProject,switchTo,list,dataOf} from './project-manager.js';
import {isBusy} from '../ai/ai-engine.js';
import {autoRunning} from '../automation/automation-engine.js';
import {gitBusy} from '../git/repo.js';
import {pluginBusy} from '../plugins/host.js';
const api=()=>desktop()?.folder||null;
const PRIVATE=/-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const ENV=/(^|\/)\.env(\.(?!example|sample|template)[\w-]+)*$/i;
// File con chiavi o password: restano sul PC, fuori da LIME, e nessuna AI li riceve.
const secret=f=>ENV.test(f.name)||KEY.test(f.text)||PRIVATE.test(f.text);
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const errorText=e=>e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/,'');
const has=(o,n)=>Object.hasOwn(o,n);
// Il contenuto dei file sul PC, come lo abbiamo visto l'ultima volta (per il progetto aperto).
let disk=new Map(),of=null,syncing=null;
const ready=()=>!!S.linked&&of===S.linked.id;
function status(){const out={changed:[],added:[],removed:[]};if(!ready())return out;
for(const[n,t]of Object.entries(S.files))if(!disk.has(n))out.added.push(n);else if(disk.get(n)!==t)out.changed.push(n);
for(const n of disk.keys())if(!has(S.files,n)&&has(S.linked.base,n))out.removed.push(n);return out}
const closeTab=n=>{S.open=S.open.filter(x=>x!==n);if(S.active===n)S.active=S.open[0]||''};
// Rilegge la cartella. Le tue modifiche non salvate restano; ciò che è cambiato fuori entra in LIME.
function sync(){if(syncing)return syncing;return syncing=(async()=>{const link=S.linked;if(!link||!api())return;
let found;try{found=await api().scan(link.id)}catch(e){if(S.linked===link){of=null;emit('notice',errorText(e));side()}return}
const seen=new Map(found.files.map(f=>[f.name,f])),mine=new Map(Object.entries(S.files)),theirs=new Map(),local=new Map();
for(const f of found.files)theirs.set(f.name,await sha(f.text));
for(const[n,t]of mine)local.set(n,await sha(t));
if(S.linked!==link)return;
const skipped=new Set(Object.values(found.skipped).flat()),base=link.base;let changed=false;
for(const[n,f]of seen){const h=theirs.get(n);
if(has(S.files,n)){if(S.files[n]===f.text)base[n]=h;else if(S.files[n]===mine.get(n)&&local.get(n)===base[n]){S.files[n]=f.text;base[n]=h;changed=true}}
else if(!has(base,n)&&!secret(f)){S.files[n]=f.text;base[n]=h;changed=true}}
for(const n of Object.keys(S.files))if(!seen.has(n)&&!skipped.has(n)&&has(base,n)){if(S.files[n]===mine.get(n)&&local.get(n)===base[n]){delete S.files[n];closeTab(n);changed=true}delete base[n]}
for(const n of Object.keys(base))if(!seen.has(n)&&!has(S.files,n))delete base[n];
disk=new Map(found.files.map(f=>[f.name,f.text]));of=link.id;if(!has(S.files,S.active))S.active=S.open[0]||'';if(S.folders.join('\n')!==found.empty.join('\n')){S.folders=found.empty;persist()}persist();changed?render():side()})().finally(()=>{syncing=null})}
async function write(name,force){const link=S.linked,content=S.files[name];
const r=await api().write({id:link.id,name,content,expected:link.base[name]??null,force});
if(r.conflict)return r;const h=await sha(content);if(S.linked!==link)return r;link.base[name]=h;disk.set(name,content);persist();return r}
// Il file sul PC è diverso da quello che LIME conosceva: decidi tu.
function conflict(name,onDisk){if(onDisk!==null&&secret({name,text:onDisk}))return emit('notice','“'+name+'” sul PC contiene chiavi o password: LIME non lo legge e non lo sovrascrive.');
const take=async()=>{close();if(onDisk===null)return;S.files[name]=onDisk;S.linked.base[name]=await sha(onDisk);disk.set(name,onDisk);render()};
modal(el('p','“'+name+'” sul PC è cambiato fuori da LIME.'),el('small',onDisk===null?'Sul PC non c’è più.':'Puoi tenere la tua versione (di quella sul PC viene fatta prima una copia) o prendere quella del PC.'),
row(el('button','Annulla',close),...(onDisk===null?[]:[el('button','Prendi quella del PC',take)]),el('button','Salva la mia',async()=>{close();await save(name,true)},'p')))}
async function save(name,force){if(!S.linked||!api()||!has(S.files,name))return;
try{const r=await write(name,force);if(r.conflict)return conflict(name,r.disk);note('Console','Scritto sul PC: '+name);side()}
catch(e){emit('notice','Non salvato sul PC: '+errorText(e))}}
function saveAll(){const s=status(),names=[...s.added,...s.changed].sort();if(!names.length)return emit('notice','Non c’è niente da salvare.');
const go=async()=>{close();let done=0;const left=[];for(const n of names){try{(await write(n)).conflict?left.push(n+' (cambiato fuori da LIME: aprilo e premi Ctrl+S)'):done++}catch(e){left.push(n+' ('+errorText(e)+')')}}
emit('notice','Scritti sul PC: '+done+' file.'+(left.length?' NON scritti: '+left.join('; '):''));side()};
modal(el('p','Scrivo sul PC questi file?'),el('pre',names.map(n=>(s.added.includes(n)?'nuovo     ':'modificato ')+n).join('\n')),el('small',S.linked.path),row(el('button','Annulla',close),el('button','Salva tutto',go,'p')))}
// Una proposta approvata si scrive subito sul PC. Ciò che nel frattempo è cambiato fuori non si sovrascrive.
async function applied({files,folders}){const link=S.linked;if(!link||!api())return;let done=0;const left=[];
for(const n of folders){try{await api().mkdir(link.id,n);done++}catch(e){left.push(n+'/ ('+errorText(e)+')')}}
for(const n of files){if(S.linked!==link)return;try{(await write(n)).conflict?left.push(n+' (sul PC è diverso da come LIME lo conosceva: aprilo e premi Ctrl+S)'):done++}catch(e){left.push(n+' ('+errorText(e)+')')}}
const text='Scritti sul PC: '+done+(left.length?'. NON scritti: '+left.join('; '):'.');note('Attività AI',text);emit('notice',text);side()}
async function removeFolder(name){const link=S.linked;try{if(link&&api())await api().rmdir(link.id,name);S.folders=S.folders.filter(n=>n!==name);persist();side()}catch(e){emit('notice',errorText(e))}}
// Eliminare o rinominare in LIME vale anche sul PC.
async function removed(name){if(!ready())return;const link=S.linked;
try{if(disk.has(name))await api().trash(link.id,name);disk.delete(name);delete link.base[name];persist();side()}catch(e){emit('notice',errorText(e))}}
async function renamed(from,to){if(!ready())return;const link=S.linked;
try{if(disk.has(from)){await api().rename(link.id,from,to);disk.set(to,disk.get(from));disk.delete(from);if(has(link.base,from))link.base[to]=link.base[from]}delete link.base[from];persist();side()}
catch(e){emit('notice','Rinominato in LIME, ma non sul PC: '+errorText(e))}}
const restore=name=>{if(!disk.has(name))return;S.files[name]=disk.get(name);render()};
function unlink(){confirmBox('Scollegare la cartella? I file restano in LIME e sul PC; LIME non scriverà più sul PC.',async()=>{const id=S.linked.id;S.linked=null;of=null;disk=new Map();
if(!list().some(p=>dataOf(p.id).linked?.id===id))await api().forget(id);render()})}
const forget=id=>{if(!list().some(p=>dataOf(p.id).linked?.id===id))api()?.forget(id)};
function summary(r){const taken=r.files.filter(f=>!secret(f)),out=r.files.filter(secret).map(f=>f.name);
const groups=Object.entries(r.skipped);if(out.length)groups.unshift(['contengono chiavi o password: restano fuori da LIME e dall’AI',out]);
const excluded=groups.map(([why,names])=>{const d=el('details','');d.append(el('summary',names.length+': '+why),el('pre',names.slice(0,50).join('\n')+(names.length>50?'\n… e altri '+(names.length-50):'')));return d});
const go=async()=>{close();const base={};for(const f of taken)base[f.name]=await sha(f.text);
const files=Object.fromEntries(taken.sort((a,b)=>a.name.split('/').length-b.name.split('/').length||a.name.localeCompare(b.name,'it')).map(f=>[f.name,f.text]));
// Niente automazioni già pronte: sui tuoi file veri decidi tu cosa gira al salvataggio.
addProject(r.name,newData(files,{folders:r.empty,autos:[],linked:{id:r.id,path:r.path,base}}),()=>{disk=new Map(r.files.map(f=>[f.name,f.text]));of=r.id;side();emit('notice','Cartella collegata: '+r.path)})};
const box=el('div','',null,'picked');box.append(el('p','Entrano '+taken.length+' file.'),...(excluded.length?[el('p','Restano fuori (sul PC non cambia niente):'),...excluded]:[]));
modal(el('p','Aprire “'+r.name+'” in LIME?'),el('small',r.path),box,el('small','LIME scrive sul PC solo quando premi Ctrl+S o “Salva tutto”, e quando confermi di eliminare o rinominare. Con un modello AI online, i file che l’AI legge vengono mandati a quel servizio.'),
row(el('button','Annulla',close),el('button','Apri cartella',go,'p')))}
async function openFolder(){if(!api())return emit('notice','Aprire una cartella si può solo nell’app desktop.');
let r;try{r=await api().open()}catch(e){return emit('notice',errorText(e))}if(!r)return;
// Già collegata a un progetto: si torna a quello.
const same=list().find(p=>dataOf(p.id).linked?.id===r.id);
if(same){if(same.id===S.project.id)return sync();return switchTo(same.id)}
summary(r)}
function startLinked(){if(!api())return;const again=()=>{if(S.linked&&!isBusy()&&!autoRunning()&&!gitBusy()&&!pluginBusy())sync()};
let typing=0;on('editor:changed',()=>{if(!S.linked)return;clearTimeout(typing);typing=setTimeout(side,400)});
on('file:saved',n=>save(n));on('proposal:applied',applied);on('project:switched',()=>{of=null;disk=new Map()});on('project:opened',again);addEventListener('focus',again);again()}
export {removeFolder,openFolder,startLinked,sync,save,saveAll,status,removed,renamed,restore,unlink,forget,ready,api as folderApi};
