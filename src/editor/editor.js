import {S,persist,ui} from '../core/state.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {snapshot} from '../storage/snapshot-manager.js';
import {paint} from './syntax.js';
import {moveFile} from '../python/breakpoints.js';
import {syncEditor} from './monaco.js';
import {renamed} from '../storage/linked.js';
import {openFile,tabs} from './tabs.js';
import {run} from '../automation/execution-engine.js';
import {fire} from '../automation/automation-engine.js';
import {emit,side,bottom,render} from '../core/event-bus.js';
function drawEditor(){tabs();const c=$('code');c.value=S.files[S.active]??'';c.disabled=!(S.active in S.files);paint();syncEditor();side();bottom();
document.documentElement.style.setProperty('--l',S.set.accent);document.documentElement.style.setProperty('--fs',S.set.size+'px');persist()}
function newFile(){const i=el('input','');i.placeholder='nome.js';i.ariaLabel='Nome del file';const go=()=>{const n=i.value.trim();if(!n||n==='__proto__'||Object.hasOwn(S.files,n))return i.select();S.files[n]='';close();openFile(n);emit('file:created',n)};
i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};modal(i,el('button','Crea file',go,'p'));i.focus()}
function renameFile(old){const i=el('input','');i.value=old;i.ariaLabel='Nuovo nome del file';
const go=()=>{const n=i.value.trim();if(n===old)return close();if(!n||n==='__proto__'||Object.hasOwn(S.files,n))return i.select();if(!Object.hasOwn(S.files,old))return close();
snapshot('Prima di rinominare '+old);S.files=Object.fromEntries(Object.entries(S.files).map(([k,v])=>[k===old?n:k,v]));S.open=S.open.map(x=>x===old?n:x);if(S.active===old)S.active=n;moveFile(old,n);close();render();if(S.linked)renamed(old,n);emit('file:created',n)};
i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
modal(el('p','Rinomina '+old),i,el('small',(S.linked?'Vale anche sul PC. ':'')+'Gli import negli altri file non vengono aggiornati da soli.'),row(el('button','Annulla',close),el('button','Rinomina',go,'p')));i.focus();i.setSelectionRange(0,old.lastIndexOf('.')>0?old.lastIndexOf('.'):old.length)}
function save(){if(!(S.active in S.files))return;persist();note('Console','Salvato '+S.active);emit('file:saved',S.active);fire('save',S.active)}
// Esegui avvia il progetto: la pagina aperta, altrimenti index.html, altrimenti il file aperto.
async function exec(){const n=S.active,entry=n.endsWith('.html')||n.endsWith('.py')||!Object.hasOwn(S.files,'index.html')?n:'index.html';const done=run(entry);
// Da un file .js interessa l'output: si resta sulla Console anche se gira tutta la pagina.
if(n.endsWith('.js')){ui.tab='Console';bottom()}const r=await done;
if(entry!==n&&n.endsWith('.js')&&!r.used?.has(n))note('Console','Ho avviato '+entry+', che non usa '+n+'. Per eseguire solo quel file: Comandi > Esegui il file aperto.');fire('run',n)}
async function execFile(){const n=S.active;await run(n);fire('run',n)}

export {drawEditor,newFile,renameFile,save,exec,execFile};
