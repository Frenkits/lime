import {S} from '../core/state.js';
import {emit,render} from '../core/event-bus.js';
import {snapshot} from './snapshot-manager.js';
function exportProject(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({lime:1,files:S.files,autos:S.autos},null,2)],{type:'application/json'}));a.download='progetto-lime.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function importProject(file){try{const d=JSON.parse(await file.text());
const files=Object.entries(d.files||{}).filter(([n,t])=>n!=='__proto__'&&typeof t==='string');
if(d.lime!==1||!files.length)throw 0;
snapshot('Prima dell’importazione');S.files=Object.fromEntries(files);S.open=[files[0][0]];S.active=files[0][0];
// Le automazioni importate arrivano in pausa: le attiva l'utente dopo averle controllate.
if(Array.isArray(d.autos))S.autos=d.autos.filter(a=>a&&Array.isArray(a.steps)).map(a=>({...a,on:false}));
render();emit('notice','Progetto importato. Le automazioni sono in pausa.')}catch{emit('notice','File non valido: scegli un progetto esportato da LIME.')}}
export {exportProject,importProject};
