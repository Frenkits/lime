import {S,ui} from '../core/state.js';
import {$,el,row} from '../ui/components.js';
import {render} from '../core/event-bus.js';
import {closeDrawer} from '../ui/shell.js';
function openFile(n){if(ui.view==='Architecture Map')ui.view='Explorer';if(!S.open.includes(n))S.open.push(n);S.active=n;closeDrawer();render()}
function tabs(){$('tabs').replaceChildren(...S.open.map(n=>row(el('button',n,()=>openFile(n),n===S.active?'on':''),el('button','×',()=>{S.open=S.open.filter(x=>x!==n);if(S.active===n)S.active=S.open[0]||'';render()}))))}

export {openFile,tabs};
