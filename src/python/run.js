// "Esegui" per i file .py. Le risposte hanno la stessa forma di quelle delle pagine: un elenco di errori.
import {S,ui,out} from '../core/state.js';
import {el,row,modal,close} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {bottom,emit} from '../core/event-bus.js';
import {open} from './runtime.js';
// Le prove avviate da sole non possono durare all'infinito.
const LIMIT=new URLSearchParams(location.search).has('fastpython')?4000:30000;
function runPython(n,{temporary=false,debug=null}={}){return new Promise(done=>{const errs=[];errs.used=new Set([n]);
const problem=m=>{errs.push(m);if(errs.length<=50)note('Problemi',m)};
let timer=0,over=false,asking=false,lines=0,engine=null;
const say=m=>note('Console',(temporary?'prova · ':'')+m);
const finish=()=>{if(over)return;over=true;clearTimeout(timer);if(asking){asking=false;close()}engine.close();
if(out.frame===engine.frame){out.frame=null;emit('run:changed')}debug?.end(errs);if(errs.length)note('Console','Esecuzione con '+errs.length+' errori: vedi Problemi.');done(errs)};
// Python chiede del testo: si risponde in un riquadro di LIME.
const ask=prompt=>{const d=document.getElementById('dlg');if(d.open){problem(n+': non posso chiedere il testo di input() con un’altra finestra aperta.');return finish()}
const i=el('input','');i.ariaLabel='Risposta al programma';const send=()=>{asking=false;const v=i.value;close();engine.send({t:'answer',v})};
i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send()}};
modal(el('small','Il programma Python chiede:'),el('p',prompt||'(scrivi una riga)'),i,row(el('button','Ferma il programma',()=>{say('Programma fermato.');finish()}),el('button','Invia',send,'p')));
asking=true;d.oncancel=e=>{e.preventDefault()};i.focus()};
const hear=m=>{if(over)return;
if(m.t==='out'){if(++lines<=5000)say(String(m.m));else if(lines===5001)say('… troppi messaggi: non ne mostro altri.')}
else if(m.t==='ask'&&!temporary)ask(String(m.m??''));
else if(m.t==='paused'&&debug){let s=null;try{s=JSON.parse(m.s)}catch{}if(s&&Array.isArray(s.stack)&&s.stack.length)debug.paused(s,c=>engine.send({t:'answer',v:JSON.stringify(c)}))}
else if(m.t==='done'){for(const e of Array.isArray(m.errors)?m.errors:[]){const file=typeof e.file==='string'&&Object.hasOwn(S.files,e.file)?e.file:null;problem(file?file+':'+(+e.line||1)+' '+e.message:n+': '+e.message)}
errs.used=new Set(Array.isArray(m.used)?m.used:[n]);
if(m.wrote?.length)say('Il programma ha scritto in memoria: '+m.wrote.join(', ')+'. I file del progetto non sono cambiati.');finish()}
else if(m.t==='crash'){problem(n+': Python si è fermato ('+String(m.m).split('\n').at(-1)+')');finish()}};
engine=open(hear);
if(!temporary){out.frame?.limeStop?.();out.frame?.remove();engine.frame.limeStop=finish;out.frame=engine.frame;ui.tab='Console';bottom();emit('run:changed')}
engine.ready.then(()=>{if(over)return;if(temporary)timer=setTimeout(()=>{problem(n+': prova interrotta dopo '+LIMIT/1000+' secondi.');finish()},LIMIT);
engine.send({t:'run',main:n,files:{...S.files},interactive:!temporary,debug:debug?JSON.stringify(debug.config()):''})},e=>{if(over)return;problem(n+': '+e.message);finish()})})}
export {runPython};
