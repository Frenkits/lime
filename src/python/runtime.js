// Scarica Python (una volta per sessione) e apre i riquadri isolati in cui gira.
import {note} from '../ui/notifications.js';
import {page} from './sandbox.js';
import {hosted} from '../core/hosted.js';
const FILES={'pyodide.mjs':18e3,'pyodide.asm.mjs':1.25e6,'pyodide.asm.wasm':9.6e6,'python_stdlib.zip':2.55e6,'pyodide-lock.json':12e4};
let cache=null;
function load(){return cache??=(async()=>{
if(!hosted())throw new Error('Python funziona solo nella versione online o installata di LIME.');
note('Console','Carico Python (la prima volta si scaricano alcuni MB)…');
const total=Object.values(FILES).reduce((a,b)=>a+b,0),out={};let done=0;
for(const[n,size]of Object.entries(FILES)){const r=await fetch('py/'+n).catch(()=>null);
if(!r?.ok)throw new Error('non riesco a scaricare Python: controlla la connessione e riprova.');
out[n]=await r.arrayBuffer();done+=size;if(size>1e6)note('Console','Python: '+Math.min(100,Math.round(done/total*100))+'%')}
note('Console','Python pronto.');return out})().catch(e=>{cache=null;throw e})}
// Un motore nuovo: nessuna variabile o file rimasto da prima.
function open(onMessage){const fr=document.createElement('iframe');fr.sandbox='allow-scripts';fr.title='Python';fr.className='lime-test';fr.tabIndex=-1;fr.ariaHidden='true';
fr.style.cssText='position:fixed;left:-10000px;top:0;width:10px;height:10px';
let dead=false;const send=m=>{if(!dead)fr.contentWindow?.postMessage(m,'*')};
const ready=new Promise((ok,no)=>{const hear=async e=>{if(e.source!==fr.contentWindow||e.data?.lime!==3)return;const m=e.data.m;
if(m?.t==='frame'){try{send({t:'boot',files:await load()})}catch(x){no(x)}}
else if(m?.t==='ready')ok();else if(m?.t==='crash'){no(new Error(m.m));onMessage(m)}else if(m)onMessage(m)};
addEventListener('message',hear);fr.close=()=>{dead=true;removeEventListener('message',hear);fr.remove();no(new Error('fermato'))}});
ready.catch(()=>{});fr.srcdoc=page();document.body.append(fr);return{frame:fr,send,ready,close:()=>fr.close()}}
// Controllo della sintassi: il file si compila soltanto, non si esegue.
let checker=null,seq=0;const waiting=new Map();
const reset=()=>{checker?.close();checker=null;for(const ok of waiting.values())ok(undefined);waiting.clear()};
async function checkPython(name,code){try{
if(!checker){checker=open(m=>{if(m.t==='checked'){waiting.get(m.id)?.(m.r);waiting.delete(m.id)}else if(m.t==='crash')reset()})}
await checker.ready;
return await new Promise(ok=>{const id=++seq,timer=setTimeout(reset,20000);waiting.set(id,r=>{clearTimeout(timer);ok(r)});checker.send({t:'check',id,code,name})})}
catch(e){reset();note('Console','Non posso controllare il file Python: '+e.message);return undefined}}
export {load,open,checkPython};
