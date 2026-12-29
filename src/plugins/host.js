// Installazione, permessi ed esecuzione dei plugin. I controlli stanno qui, non nel plugin.
import {S,persist,ui} from '../core/state.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {snapshot} from '../storage/snapshot-manager.js';
import {emit,render,side,bottom} from '../core/event-bus.js';
import {complete} from '../ai/core/provider-manager.js';
import {route} from '../ai/core/router.js';
import {PAGE,SDK} from './sandbox.js';
S.plugins??={};
const PERMISSIONS={'files:read':'leggere i file del progetto','files:write':'creare e modificare i file del progetto','ai':'usare il modello AI scelto (può avere un costo; riceve il testo che il plugin gli manda)'};
const NEEDS={'files.list':'files:read','files.read':'files:read','editor.active':'files:read','files.write':'files:write','ai.ask':'ai'};
let limit=20000;
const running=new Map();
const pluginBusy=()=>running.size>0;
// Le informazioni si leggono dall'intestazione, senza eseguire il codice.
function parse(code){const m=code.match(/^\s*\/\*\s*lime-plugin\s*(\{[\s\S]*?\})\s*\*\//);if(!m)throw new Error('manca l’intestazione /* lime-plugin {...} */ in cima al file.');
let d;try{d=JSON.parse(m[1])}catch{throw new Error('l’intestazione non è un JSON valido.')}
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max;
if(!text(d.name,40))throw new Error('serve "name" (massimo 40 caratteri).');
if(!Array.isArray(d.commands)||!d.commands.length||d.commands.length>10||!d.commands.every(c=>text(c,50)))throw new Error('serve "commands": da 1 a 10 nomi di comando.');
const permissions=d.permissions??[];if(!Array.isArray(permissions)||!permissions.every(p=>Object.hasOwn(PERMISSIONS,p)))throw new Error('permessi validi: '+Object.keys(PERMISSIONS).join(', ')+'.');
if(code.length>100000)throw new Error('plugin troppo grande (massimo 100 KB).');
const id=d.name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-');
return{id:'p-'+id,name:d.name.trim(),description:text(d.description,200)?d.description:'',commands:[...new Set(d.commands)],permissions:[...new Set(permissions)]}}
function install(code){let m;try{m=parse(code)}catch(e){return emit('notice','Plugin non installato: '+e.message)}
const old=S.plugins[m.id],view=el('pre',code);view.style.cssText='max-height:30vh;overflow:auto';
modal(el('p',(old?'Aggiornare':'Installare')+' il plugin “'+m.name+'”?'),el('small',m.description),el('p',m.permissions.length?'Potrà:':'Non chiede permessi sui tuoi file.'),...m.permissions.map(p=>el('pre','• '+PERMISSIONS[p])),el('small','Gira isolato: niente internet e niente chiavi API. Installa solo codice di cui ti fidi.'),view,
row(el('button','Annulla',close),el('button',old?'Aggiorna plugin':'Installa plugin',()=>{close();const before=S.plugins[m.id];S.plugins[m.id]={...m,code,enabled:true,data:before?.data||{}};
if(!persist()){before?S.plugins[m.id]=before:delete S.plugins[m.id];return}emit('plugins:changed');emit('notice','Plugin installato: '+m.name)},'p')))}
function remove(id){delete S.plugins[id];persist();emit('plugins:changed')}
function ask(plugin,question){return new Promise(ok=>{const d=$('dlg'),i=el('input','');i.ariaLabel='Risposta';let value=null;
const done=()=>{value=i.value;close()};i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();done()}};
modal(el('small','Domanda del plugin “'+plugin.name+'”. Non scrivere password o chiavi.'),el('p',question.slice(0,500)),i,row(el('button','Annulla',close),el('button','Rispondi',done,'p')));
d.addEventListener('close',()=>ok(value),{once:true});i.focus()})}
async function perform(job,op,a){const{plugin}=job,has=n=>typeof n==='string'&&Object.hasOwn(S.files,n);
const need=Object.hasOwn(NEEDS,op)?NEEDS[op]:null;
if(need&&!plugin.permissions.includes(need))throw new Error('permesso mancante: '+need);
if(op==='files.list')return Object.keys(S.files).sort();
if(op==='files.read'){if(!has(a[0]))throw new Error('file non trovato: '+a[0]);return S.files[a[0]]}
if(op==='editor.active')return has(S.active)?{name:S.active,text:S.files[S.active]}:null;
if(op==='files.write'){const[n,t]=a;if(typeof n!=='string'||!n.trim()||n.length>120||n==='__proto__'||typeof t!=='string'||t.length>2e6)throw new Error('nome o contenuto non valido.');
if(!job.snap){job.snap=true;snapshot('Prima del plugin '+plugin.name)}S.files[n]=t;if(!job.written.includes(n))job.written.push(n);render();return true}
if(op==='ui.log'){note('Console',plugin.name+': '+String(a[0]).slice(0,5000));return true}
if(op==='ui.notify'){emit('notice',plugin.name+': '+String(a[0]).slice(0,500));return true}
if(op==='ui.ask')return ask(plugin,String(a[0]));
if(op==='ai.ask'){if(++job.ai>5)throw new Error('massimo 5 richieste AI per comando.');const to=route('simple');note('Console',plugin.name+' usa l’AI: '+to.model);
const r=await complete(to.id,to.model,{system:'Sei LIME AI. Rispondi in italiano, in modo breve.',prompt:String(a[0]).slice(0,100000),timeout:300,signal:job.abort.signal,onText:()=>{},onThink:()=>{}});return r.text}
if(op==='storage.get')return Object.hasOwn(plugin.data,a[0])?plugin.data[a[0]]:null;
if(op==='storage.set'){const next={...plugin.data,[String(a[0])]:a[1]};if(JSON.stringify(next).length>50000)throw new Error('il plugin ha finito lo spazio (50 KB).');plugin.data=next;persist();return true}
throw new Error('funzione sconosciuta: '+op)}
// Ogni comando parte in un ambiente nuovo, che viene distrutto alla fine.
function run(id,command){const plugin=S.plugins[id];if(!plugin?.enabled||!plugin.commands.includes(command))return Promise.resolve(false);
if(running.has(id)){emit('notice',plugin.name+' è già in esecuzione.');return Promise.resolve(false)}
ui.tab='Console';bottom();
return new Promise(done=>{const frame=el('iframe','');frame.sandbox='allow-scripts';frame.hidden=true;frame.className='plugin-box';frame.title='Plugin '+plugin.name;frame.srcdoc=PAGE;
const job={plugin,written:[],snap:false,ai:0,pending:0,abort:new AbortController()};let timer;
const end=error=>{clearTimeout(timer);removeEventListener('message',hear);frame.remove();job.abort.abort();running.delete(id);
if(job.written.length)note('Console',plugin.name+' ha modificato: '+job.written.join(', ')+'. Per annullare usa Snapshot.');
if(error)note('Console','Plugin '+plugin.name+': '+error);side();done(!error)};
// Il tempo scorre solo mentre lavora il plugin, non mentre aspetta te o l'AI.
const watch=()=>{clearTimeout(timer);if(!job.pending)timer=setTimeout(()=>end('fermato: non rispondeva.'),limit)};
const post=m=>frame.contentWindow?.postMessage(m,'*');
const hear=async e=>{if(e.source!==frame.contentWindow||!e.data)return;const d=e.data;
if(d.t==='ready'){post({start:SDK+plugin.code});post({t:'run',name:command})}
else if(d.t==='done')end();else if(d.t==='error')end(String(d.m).slice(0,500));
else if(d.t==='call'){if(++job.calls>2000)return end('fermato: troppe richieste.');job.pending++;watch();let reply;
try{reply={t:'reply',id:d.id,value:await perform(job,String(d.op),Array.isArray(d.a)?d.a:[])}}catch(x){reply={t:'reply',id:d.id,error:x.message}}
if(running.get(id)!==job)return;job.pending--;watch();post(reply)}};
job.calls=0;job.stop=()=>end('fermato da te.');running.set(id,job);addEventListener('message',hear);watch();document.body.append(frame);side()})}
const stop=id=>running.get(id)?.stop();
const isRunning=id=>running.has(id);
const setLimit=ms=>limit=ms;
export {PERMISSIONS,parse,install,remove,run,stop,isRunning,pluginBusy,setLimit};
