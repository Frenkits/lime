import {hosted} from '../core/hosted.js';
// Collegamento con il worker (file a parte, caricato solo quando serve).
let worker=null,next=0;const waiting=new Map();let onProgress=()=>{};
function start(){if(worker)return worker;
if(window.claude||!hosted())throw new Error('Architecture Map funziona nell’app web o installata.');
worker=new Worker('arch/worker.js');
worker.onmessage=({data})=>{if(data.t==='progress')return onProgress(data);const w=waiting.get(data.id);if(!w)return;waiting.delete(data.id);data.error?w.no(new Error(data.error)):w.ok(data.result)};
worker.onerror=e=>{e.preventDefault();for(const w of waiting.values())w.no(new Error('L’analizzatore non si è caricato: controlla la connessione.'));waiting.clear();worker.terminate();worker=null};
return worker}
export const call=msg=>new Promise((ok,no)=>{const w=start(),id=++next;waiting.set(id,{ok,no});w.postMessage({...msg,id})});
export const cancel=()=>worker?.postMessage({t:'cancel'});
export const progress=fn=>{onProgress=fn};
export function forgetArchitecture(project){try{if(worker)worker.postMessage({t:'forget',project});else{const q=indexedDB.open('lime-arch',1);q.onupgradeneeded=()=>q.result.createObjectStore('cache');q.onsuccess=()=>{const d=q.result;d.transaction('cache','readwrite').objectStore('cache').delete(project);d.close()}}}catch{}}
