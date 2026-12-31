// Gli errori di sintassi compaiono mentre scrivi, senza eseguire il file.
import {S,ui} from '../core/state.js';
import {on,emit,bottom} from '../core/event-bus.js';
import {el} from '../ui/components.js';
import {openFile} from '../editor/tabs.js';
import {reveal,mark,active} from '../editor/monaco.js';
import {checkPython} from './runtime.js';
const found=new Map(),checked=new Map(); // nome → errore, testo già controllato
let timer=0;
const isPy=n=>n?.endsWith('.py')&&Object.hasOwn(S.files,n);
function draw(n){const e=found.get(n);mark(n,e?[e]:[])}
async function check(n){if(!isPy(n))return;const text=S.files[n];if(checked.get(n)===text)return draw(n);
const r=await checkPython(n,text);
// Nel frattempo il file può essere cambiato: vale solo il controllo dell'ultimo testo.
if(r===undefined||S.files[n]!==text)return;checked.set(n,text);r?found.set(n,r):found.delete(n);draw(n);if(ui.tab==='Problemi')bottom()}
const later=()=>{clearTimeout(timer);if(!isPy(S.active))return;const n=S.active;timer=setTimeout(()=>check(n),checked.has(n)?600:100)};
function startPython(){on('editor:changed',later);on('render',later);on('file:created',later);
on('project:switched',()=>{found.clear();checked.clear()});
on('goto',({name,line})=>{if(!Object.hasOwn(S.files,name))return;openFile(name);reveal(line,1,0)});
// Senza Monaco (telefoni e tablet) gli errori si leggono in Problemi.
on('panel:extra',o=>{if(ui.tab!=='Problemi'||active())return;
for(const[n,e]of found)if(isPy(n)&&checked.get(n)===S.files[n])o.append(el('pre',n+':'+e.line+' '+e.message,()=>emit('goto',{name:n,line:e.line}),'goto'))});
later()}
export {startPython};
