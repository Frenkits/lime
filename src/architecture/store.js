// Stato dell'analisi del progetto aperto, sincronizzato con i file.
import {S,persist} from '../core/state.js';
import {on} from '../core/event-bus.js';
import {call,cancel,progress} from './client.js';
import {DEFAULT_EXCLUDE} from './config.js';
export const state={project:null,status:'idle',graph:null,at:0,error:'',progress:null,parsed:0,reused:0};
const listeners=new Set();export const subscribe=fn=>listeners.add(fn);
const changed=()=>listeners.forEach(f=>f());
let files={},excluded='',timer=0,running=false,again=false;
export const exclude=()=>S.set.archExclude??DEFAULT_EXCLUDE;
export function setExclude(list){S.set={...S.set,archExclude:list};persist();return update()}
const same=()=>{const k=Object.keys(S.files);return k.length===Object.keys(files).length&&k.every(n=>files[n]===S.files[n])&&excluded===exclude().join('\n')};
progress(p=>{if(p.project===state.project&&running){state.progress=p;changed()}});
export async function update({force=false}={}){if(running){again=true;return}
running=true;const project=S.project.id;state.project=project;state.status='running';state.error='';state.progress=null;files={...S.files};excluded=exclude().join('\n');changed();
try{const r=await call({t:'analyze',project,files,exclude:exclude(),force});
if(project===S.project.id){if(r.cancelled)state.status=state.graph?'ready':'idle';else Object.assign(state,{status:'ready',graph:r.graph,at:r.at,parsed:r.parsed,reused:r.reused});if(r.cancelled){state.error='Analisi interrotta.';again=false}}}
catch(e){if(project===S.project.id){state.status='error';state.error=e.message}}
running=false;state.progress=null;changed();
if(again){again=false;update()}else if(state.status==='ready'&&!same())schedule()}
export const stop=()=>cancel();
// Dopo ogni modifica ai file, con una breve attesa per non rianalizzare a ogni tasto.
function schedule(wait=700){clearTimeout(timer);timer=setTimeout(()=>{if(state.project===S.project.id&&(state.graph||running)&&!same())update()},wait)}
for(const e of['editor:changed','file:created','file:saved','render','side','panel'])on(e,()=>schedule());
on('project:switched',()=>{cancel();Object.assign(state,{project:null,status:'idle',graph:null,at:0,error:'',progress:null});files={};again=false;changed()});
