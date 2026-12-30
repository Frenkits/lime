import {S} from '../core/state.js';
import {emit} from '../core/event-bus.js';
import {addProject,newData} from './project-manager.js';
import {TRIG,clean} from '../automation/config.js';
import {restoreAll} from './backup.js';
function exportProject(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({lime:1,name:S.project.name,files:S.files,autos:S.autos,set:S.set},null,2)],{type:'application/json'}));a.download=(S.project.name.replace(/[^\p{L}\p{N} _-]+/gu,'').trim()||'progetto-lime')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
// Solo valori validi: il file arriva da fuori.
const style=s=>{const r={...S.set};if(/^#[0-9a-f]{6}$/i.test(s?.accent))r.accent=s.accent;if(s?.size>=11&&s?.size<=24)r.size=+s.size;if(['s','m','l'].includes(s?.miniSize))r.miniSize=s.miniSize;for(const k of['minimap','miniBlocks','wrap'])if(typeof s?.[k]==='boolean')r[k]=s[k];return r};
async function importProject(file){try{const d=JSON.parse(await file.text());
if(d.limeBackup)return restoreAll(d);
const files=Object.entries(d.files||{}).filter(([n,t])=>n!=='__proto__'&&typeof t==='string');
if(d.lime!==1||!files.length)throw 0;
// Le automazioni importate arrivano in pausa: le attiva l'utente dopo averle controllate.
const autos=Array.isArray(d.autos)?d.autos.filter(a=>a&&Array.isArray(a.steps)).map(a=>({name:String(a.name||'Automazione').slice(0,60),trigger:Object.hasOwn(TRIG,a.trigger)?a.trigger:'manual',ext:typeof a.ext==='string'?a.ext.slice(0,20):'',on:false,steps:clean(a.steps)})):[];
addProject(typeof d.name==='string'?d.name:file.name.replace(/\.json$/i,''),newData(Object.fromEntries(files),{autos,set:style(d.set)}),()=>emit('notice','Importato come nuovo progetto. Le automazioni sono in pausa.'))}catch{emit('notice','File non valido: scegli un progetto esportato da LIME.')}}
export {exportProject,importProject};
