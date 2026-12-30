import {ui,out} from '../core/state.js';
import {on,bottom} from '../core/event-bus.js';
import {el} from './components.js';
function note(t,m){const list=out[t]||(out[t]=[]);list.push(m);if(list.length>500)list.splice(0,list.length-500);if(ui.tab===t)bottom()}
// Gli avvisi compaiono anche in un riquadro sopra tutto, da qualsiasi scheda o vista.
let box=null;
function toast(m){if(typeof document==='undefined')return;
if(!box){box=el('div','');box.id='toasts';box.popover='manual';box.role='status';document.body.append(box)}
if([...box.children].some(x=>x.firstChild.textContent===m))return;
const item=el('div',''),end=()=>{item.remove();if(!box.children.length)box.hidePopover?.()};const x=el('button','×',end);x.ariaLabel='Chiudi avviso';item.append(el('span',m),x);
box.append(item);while(box.children.length>3)box.firstChild.remove();box.hidePopover?.();box.showPopover?.();setTimeout(end,9000)}
on('notice',m=>{note('Console',m);toast(String(m))});

export {note};
