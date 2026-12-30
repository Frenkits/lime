import {S,ui} from '../core/state.js';
import {$,el,row} from '../ui/components.js';
import {render} from '../core/event-bus.js';
import {closeDrawer} from '../ui/shell.js';
function openFile(n){if(ui.view==='Architecture Map')ui.view='Explorer';if(!S.open.includes(n))S.open.push(n);S.active=n;closeDrawer();render()}
function tabs(){$('tabs').replaceChildren(...S.open.map(n=>row(el('button',n,()=>openFile(n),n===S.active?'on':''),el('button','×',()=>{S.open=S.open.filter(x=>x!==n);if(S.active===n)S.active=S.open[0]||'';render()}))));
// La scheda del file aperto resta in vista (dopo che la pagina è stata ridisegnata).
requestAnimationFrame(showActive)}
function showActive(){const box=$('tabs'),on=box.querySelector('.on')?.closest('.row');if(!on||!box.clientWidth)return;const a=on.getBoundingClientRect(),b=box.getBoundingClientRect();
if(a.left<b.left)box.scrollLeft-=b.left-a.left+8;else if(a.right>b.right)box.scrollLeft+=Math.min(a.right-b.right+8,a.left-b.left-8)}
addEventListener('resize',showActive);

export {openFile,tabs};
