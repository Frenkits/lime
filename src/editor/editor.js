import {S,persist} from '../core/state.js';
import {$,el,modal,close} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {paint} from './syntax.js';
import {syncEditor} from './monaco.js';
import {openFile,tabs} from './tabs.js';
import {run} from '../automation/execution-engine.js';
import {fire} from '../automation/automation-engine.js';
import {emit,side,bottom} from '../core/event-bus.js';
function drawEditor(){tabs();const c=$('code');c.value=S.files[S.active]??'';c.disabled=!(S.active in S.files);paint();syncEditor();side();bottom();
document.documentElement.style.setProperty('--l',S.set.accent);document.documentElement.style.setProperty('--fs',S.set.size+'px');persist()}
function newFile(){const i=el('input','');i.placeholder='nome.js';modal(i,el('button','Crea file',()=>{const n=i.value.trim();if(!n||Object.hasOwn(S.files,n))return i.select();S.files[n]='';close();openFile(n);emit('file:created',n)},'p'))}
function save(){if(!(S.active in S.files))return;persist();note('Console','Salvato '+S.active);emit('file:saved',S.active);fire('save',S.active)}
async function exec(){const n=S.active;await run(n);fire('run',n)}

export {drawEditor,newFile,save,exec};
