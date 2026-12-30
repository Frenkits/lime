// La cartella di sicurezza (Chrome ed Edge su computer): LIME ci salva da solo la copia di tutto.
// Chiavi e token di LIME non entrano mai nella copia. Nella cartella si toccano solo i file creati qui.
import {S,persist} from '../core/state.js';
import {on} from '../core/event-bus.js';
import {el,row,modal,close} from '../ui/components.js';
import {offer} from '../ui/notifications.js';
import {collect,restoreFile} from './backup.js';
const KEEP=10,DAILY=/^lime-sicurezza-\d{4}-\d{2}-\d{2}\.json$/,EXTRA=/^lime-sicurezza-\d{4}-\d{2}-\d{2}-\d{6}\.json$/;
const fast=new URLSearchParams(location.search).has('fastcopy'); // solo per i test
const QUIET=fast?600:60000,MOST=fast?5000:600000;
const supported=()=>typeof window.showDirectoryPicker==='function';
let cfg=null,timer=0,since=0,running=Promise.resolve(),lastText='',problem='',asked=false,stale=false,redraw=null;
// La scelta della cartella resta in un piccolo archivio a parte.
function store(mode,work){return new Promise((ok,no)=>{const r=indexedDB.open('lime-folder',1);r.onupgradeneeded=()=>r.result.createObjectStore('cfg');r.onerror=()=>no(r.error);
r.onsuccess=()=>{const d=r.result,t=d.transaction('cfg',mode),q=work(t.objectStore('cfg'));t.oncomplete=()=>{d.close();ok(q?.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)}}})}
const keep=()=>store('readwrite',s=>s.put(cfg,'folder'));
const permitted=async ask=>{const o={mode:'readwrite'};return await cfg.handle.queryPermission(o)==='granted'||ask&&await cfg.handle.requestPermission(o)==='granted'};
// Un problema si dice una volta; si ridice solo se sparisce e poi ritorna.
function fail(text,actions){const news=problem!==text;problem=text;redraw?.();if(news)offer(text,actions||[['Ho capito',()=>{}]])}
const two=n=>String(n).padStart(2,'0');
const day=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
const read=async name=>{try{return await(await(await cfg.handle.getFileHandle(name)).getFile()).text()}catch(e){if(e.name==='NotFoundError')return null;throw e}};
// Il browser sostituisce il file solo alla chiusura: se qualcosa va storto resta quello di prima.
async function put(name,text){const w=await(await cfg.handle.getFileHandle(name,{create:true})).createWritable();try{await w.write(text);await w.close()}catch(e){await w.abort?.().catch(()=>{});throw e}}
const measure=text=>{try{const d=JSON.parse(text);return{from:d.from,projects:d.projects.length,files:d.projects.reduce((n,p)=>n+Object.keys(p.files).length,0),length:text.length}}catch{return null}};
async function names(){const out=[];for await(const[name,h]of cfg.handle.entries())if(h.kind==='file'&&(DAILY.test(name)||EXTRA.test(name)))out.push(name);return out.sort().reverse()}
// Si cancellano solo le copie di LIME più vecchie delle ultime dieci.
async function prune(){const all=await names();for(const list of[all.filter(n=>DAILY.test(n)),all.filter(n=>EXTRA.test(n))])
for(const name of list.slice(KEEP))if((await read(name))?.startsWith('{"limeBackup"'))await cfg.handle.removeEntry(name)}
async function work(force){if(!cfg||stale)return;
if(!await permitted(false)){if(!asked){asked=true;fail('La cartella di sicurezza ha bisogno del permesso: senza, le copie automatiche sono ferme.',[['Consenti',()=>allow(),'p'],['Più tardi',()=>{}]])}return}
const{backup,missing,secrets}=await collect(true);
// Chiavi scritte a mano nei tuoi file: decidi tu se possono finire nella copia.
const unknown=secrets.filter(x=>!cfg.approved.includes(x));
if(unknown.length){problem='Copie ferme: nei tuoi file sembra esserci una chiave.';redraw?.();
if(cfg.refused!==unknown.join()){cfg.refused=unknown.join();await keep();offer('In questi file sembra esserci una chiave o un token: '+unknown.join(', ')+'. Salvarli comunque nella cartella di sicurezza?',
[['Salva comunque',async()=>{cfg.approved=secrets;cfg.refused='';await keep();problem='';save(true)},'p'],['Non salvare',()=>{}]])}return}
const body=JSON.stringify({projects:backup.projects,plugins:backup.plugins});
if(!force&&body===lastText)return;
const now=new Date(),name='lime-sicurezza-'+day(now)+'.json',text=JSON.stringify({limeBackup:1,from:cfg.id,...backup});
const old=await read(name);
if(old!==null){const a=measure(old),b=measure(text);
// Prima di sostituire la copia di oggi con una più povera (o di un altro computer), la si mette da parte.
if(!a||a.from!==cfg.id||b.projects<a.projects||b.files<a.files||b.length<a.length/2){
await put('lime-sicurezza-'+day(now)+'-'+two(now.getHours())+two(now.getMinutes())+two(now.getSeconds())+'.json',old)}}
await put(name,text);await prune();
lastText=body;cfg.lastAt=Date.now();await keep();S.backupAt=cfg.lastAt;persist();
if(missing.length)fail('Copia nella cartella salvata, ma senza: '+missing.join(', '));else problem='';redraw?.()}
function save(force){clearTimeout(timer);since=0;return running=running.then(()=>work(force)).catch(e=>fail('Copia nella cartella di sicurezza non riuscita: '+(e.name==='NotFoundError'?'la cartella non c’è più.':e.message)))}
// Poco dopo l'ultima modifica; se continui a scrivere, comunque ogni dieci minuti.
function later(){if(!cfg)return;since||=Date.now();clearTimeout(timer);timer=setTimeout(save,Math.max(0,Math.min(QUIET,since+MOST-Date.now())))}
async function allow(){if(!cfg)return;if(await permitted(true).catch(()=>false)){asked=false;problem='';await save(true)}redraw?.()}
async function choose(){let handle;try{handle=await window.showDirectoryPicker({id:'lime-sicurezza',mode:'readwrite',startIn:'documents'})}catch(e){if(e.name!=='AbortError')fail('Non posso usare quella cartella: '+e.message);return}
cfg={handle,id:cfg?.id||Date.now().toString(36)+Math.random().toString(36).slice(2),approved:cfg?.approved||[],refused:'',lastAt:0};lastText='';problem='';asked=false;await keep();await save(true);redraw?.()}
async function off(){clearTimeout(timer);cfg=null;problem='';await store('readwrite',s=>s.delete('folder'));redraw?.()}
async function restore(){if(!await permitted(true))return;const list=await names();
const pick=name=>async()=>{close();await restoreFile(await(await cfg.handle.getFileHandle(name)).getFile())};
modal(el('p','Copie in “'+cfg.handle.name+'”. Il ripristino aggiunge i progetti: non sostituisce quelli che hai.'),
...(list.length?list.map(n=>el('button',n.slice(15,25)+(EXTRA.test(n)?' alle '+n.slice(26,28)+':'+n.slice(28,30)+' (precedente)':''),pick(n))):[el('small','Non ci sono ancora copie.')]),el('button','Chiudi',close))}
// Il riquadro dentro il menu App.
function folderBox(){const box=el('div','',null,'safe');
redraw=()=>{if(!box.isConnected&&box.childElementCount)return;
if(!supported())return box.replaceChildren(el('small','Cartella di sicurezza: disponibile su Chrome ed Edge per computer. Qui usa “Salva una copia di tutto”.'));
if(!cfg)return box.replaceChildren(el('small','Cartella di sicurezza: LIME ci salva da solo una copia di tutto, mentre è aperto.'),el('button','Scegli cartella di sicurezza',choose));
box.replaceChildren(el('small','Cartella di sicurezza: “'+cfg.handle.name+'”. '+(cfg.lastAt?'Ultima copia: '+new Date(cfg.lastAt).toLocaleString('it'):'Ancora nessuna copia.')),
...(problem?[el('small',problem,null,'del')]:[]),
row(el('button','Salva ora',async()=>{if(await permitted(true)){cfg.refused='';await save(true)}}),el('button','Ripristina da qui',restore),el('button','Cambia cartella',choose),el('button','Disattiva',off)))};
redraw();return box}
async function startFolder(){if(!supported())return;try{cfg=await store('readonly',s=>s.get('folder'))||null}catch{return}
on('saved',later);on('stale',()=>{stale=true;clearTimeout(timer)});
// Si salva quando passi a un'altra scheda, non mentre la pagina si chiude: quella scrittura resterebbe a metà.
let leaving=false;addEventListener('pagehide',()=>leaving=true);addEventListener('pageshow',()=>leaving=false);
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&since&&!leaving)save()});
if(cfg){later();redraw?.()}}
export {folderBox,startFolder};
