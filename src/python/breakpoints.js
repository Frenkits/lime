// Breakpoint, espressioni da controllare e riga su cui il debugger è fermo. Si salvano con il progetto.
import {S,persist} from '../core/state.js';
import {emit} from '../core/event-bus.js';
const cfg=()=>S.debug??={bp:{},watch:[],uncaught:true,all:false};
const lines=name=>(Object.hasOwn(cfg().bp,name)?cfg().bp[name]:[]);
function setLines(name,list,quiet){const next=[...new Set(list)].sort((a,b)=>a-b);if(next.join()===lines(name).join())return;
if(next.length)cfg().bp[name]=next;else delete cfg().bp[name];persist();if(!quiet)emit('debug:changed')}
const toggle=(name,line)=>setLines(name,lines(name).includes(line)?lines(name).filter(x=>x!==line):[...lines(name),line]);
function moveFile(from,to){const l=lines(from);if(l.length){delete cfg().bp[from];cfg().bp[to]=l}}
// La riga dove il programma è fermo adesso (null se non è in pausa).
const current={at:null};
function setCurrent(at){current.at=at;emit('debug:changed')}
export {cfg,lines,setLines,toggle,moveFile,current,setCurrent};
