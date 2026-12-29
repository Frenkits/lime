import {ui,out} from '../core/state.js';
import {$,el} from './components.js';
import {emit,bottom} from '../core/event-bus.js';
function drawPanel(){$('btabs').replaceChildren(...['Console','Terminale','Problemi','Anteprima','Attività AI'].map(t=>el('button',t,()=>{ui.tab=t;bottom()},t===ui.tab?'on':'')));
let host=$('prev');if(!host){host=el('div','');host.id='prev';host.style.cssText='height:160px;flex:none';$('bot').append(host)}
if(out.frame&&out.frame.parentNode!==host)host.replaceChildren(out.frame);
host.style.cssText=ui.tab==='Anteprima'?'flex:3':'height:0;overflow:hidden';
$('cli').hidden=ui.tab!=='Terminale';const o=$('out');o.replaceChildren(...(out[ui.tab]||[]).map(m=>el('pre',m)));
emit('panel:extra',o);o.scrollTop=ui.tab==='Attività AI'?0:o.scrollHeight}

export {drawPanel};
