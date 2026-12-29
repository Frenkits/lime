import {S} from '../core/state.js';
import {$} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {snapshot} from '../storage/snapshot-manager.js';
import {check,run} from './execution-engine.js';
import {ai} from '../ai/ai-engine.js';
import {emit} from '../core/event-bus.js';
let running=0;
const autoRunning=()=>running>0;
async function runAuto(a,n=S.active){if(a.ext&&!n.endsWith(a.ext))return;running++;try{note('Console',`Automazione “${a.name}” su ${n}`);let errs=[];emit('automation:started',a.name);
for(const s of a.steps){if(s==='check'){const e=check(n);if(e){errs.push(e);note('Problemi',e)}else note('Console',e===null?n+': sintassi non verificabile qui, usa Esegui.':n+': sintassi corretta.')}
if(s==='run')errs.push(...await run(n));if(s==='snap')snapshot(a.name);if(s==='fix'&&errs.length)await ai('Correggi in '+n+': '+errs.join('; '),{task:'debug'});if(s==='review')await ai('Rivedi '+n+' e proponi miglioramenti',{task:'review'})}emit('automation:completed',a.name+(errs.length?' (con errori)':''))}finally{running--}}
const fire=async(t,n)=>{for(const a of S.autos)if(a.on&&a.trigger===t)await runAuto(a,n)};

export {runAuto,fire,autoRunning};
