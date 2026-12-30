import {ui,out} from '../core/state.js';
import {on,bottom} from '../core/event-bus.js';
import {el} from './components.js';
function note(t,m){const list=out[t]||(out[t]=[]);list.push(m);if(list.length>500)list.splice(0,list.length-500);if(ui.tab===t)bottom()}
// Gli avvisi compaiono anche in un riquadro sopra tutto, da qualsiasi scheda o vista.
let box=null;
const host=()=>{if(!box){box=el('div','');box.id='toasts';box.popover='manual';box.role='status';document.body.append(box)}return box};
const show=()=>{box.hidePopover?.();box.showPopover?.()};
function toast(m){if(typeof document==='undefined')return;host();
if([...box.children].some(x=>x.firstChild.textContent===m))return;
const item=el('div',''),end=()=>{item.remove();if(!box.children.length)box.hidePopover?.()};const x=el('button','×',end);x.ariaLabel='Chiudi avviso';item.append(el('span',m),x);
box.append(item);const passing=()=>[...box.children].filter(x=>!x.dataset.keep);while(passing().length>3)passing()[0].remove();show();setTimeout(end,9000)}
// Un avviso con dei pulsanti: resta finché non rispondi.
function offer(m,actions){host();if([...box.querySelectorAll('[data-keep]')].some(x=>x.firstChild.textContent===m))return;const item=el('div',''),end=()=>{item.remove();if(!box.children.length)box.hidePopover?.()};item.dataset.keep='1';
const buttons=el('div','',null,'toast-actions');buttons.append(...actions.map(([label,run,cls])=>el('button',label,()=>{end();run()},cls)));item.append(el('span',m),buttons);box.append(item);show()}
on('notice',m=>{note('Console',m);toast(String(m))});

export {note,offer};
