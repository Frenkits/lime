import {S,persist} from '../core/state.js';
import {note} from '../ui/notifications.js';
import {snapshot} from '../storage/snapshot-manager.js';
import {checkFile,run,pageFor} from './execution-engine.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {ai,cancel} from '../ai/ai-engine.js';
import {commit} from '../git/repo.js';
import {run as runPlugin,stop as stopPlugin} from '../plugins/host.js';
import {emit,render,side} from '../core/event-bus.js';
S.runs??=[];
const running=new Map();
const autoRunning=()=>running.size>0,isRunning=a=>running.has(a);
class Stop extends Error{}
const say=(c,text)=>{if(c.lines.length<100)c.lines.push(String(text).slice(0,300));note('Console',c.name+': '+text)};
const expand=(c,text)=>String(text??'').replace(/\{\{\s*([\p{L}\p{N}_]+)\s*\}\}/gu,(m,k)=>k==='file'?c.file:k==='errori'?c.errors.length:k==='progetto'?S.project.name:k==='data'?new Date().toLocaleDateString('it'):Object.hasOwn(c.vars,k)?c.vars[k]:m);
function test(c,cond){const v=expand(c,cond.value),x=String(Object.hasOwn(c.vars,cond.name)?c.vars[cond.name]:'');
if(cond.type==='errors')return c.errors.length>0;if(cond.type==='noerrors')return!c.errors.length;
if(cond.type==='contains')return(S.files[c.file]??'').includes(v);if(cond.type==='ends')return c.file.endsWith(v);
if(cond.type==='greater')return Number(x)>Number(v);return x===v}
// Un'automazione partita da sola chiede prima di usare l'AI.
function allow(c,goal){const d=$('dlg');if(d.open)return Promise.resolve(false);
return new Promise(ok=>{let yes=false;modal(el('p','L’automazione “'+c.name+'” vuole chiedere all’AI:'),el('pre',goal.slice(0,800)),row(el('button','No, non ora',close),el('button','Chiedi all’AI',()=>{yes=true;close()},'p')));d.addEventListener('close',()=>ok(yes),{once:true})})}
const useAi=async(c,goal,task)=>{if(c.auto&&!await allow(c,goal))return say(c,'AI non chiamata');if(c.cancel)throw new Stop();if(++c.ai>5)throw new Error('massimo 5 richieste AI per esecuzione.');say(c,'chiedo all’AI (le modifiche restano da approvare in Attività AI)');await ai(goal,{task})};
async function step(c,s){if(c.cancel)throw new Stop();if(++c.count>500)throw new Error('troppi passi: controlla i cicli.');
const n=c.file,has=Object.hasOwn(S.files,n);
if(typeof s==='string'){
if(s==='snap'){snapshot(c.name);return say(c,'snapshot creato')}
if(!has)return say(c,'nessun file su cui lavorare');
if(s==='check'){const e=await checkFile(n);if(e){c.errors.push(e);note('Problemi',e);say(c,e)}else say(c,e===null?n+': sintassi non verificabile qui, usa Esegui.':n+': sintassi corretta.')}
else if(s==='run'){const page=pageFor(n),e=await run(page,{temporary:c.auto});c.errors.push(...e);if(e.skipped)say(c,'prova di '+page+' saltata per non disturbare il programma aperto (premi Ferma e salva di nuovo per farla)');else say(c,'eseguito '+page+(page!==n?' (la pagina che usa '+n+')':'')+(e.length?': '+e.join('; '):''))}
else if(s==='fix'){if(c.errors.length)await useAi(c,'Correggi in '+n+': '+c.errors.join('; '),'debug')}
else if(s==='review')await useAi(c,'Rivedi '+n+' e proponi miglioramenti','review');return}
if(s.t==='if'){const yes=test(c,s.cond);return list(c,yes?s.then:s.else)}
if(s.t==='each'){const file=c.file,outer=c.errors,all=[];
for(const f of Object.keys(S.files).filter(f=>f.endsWith(s.ext||'')).sort()){c.file=f;c.errors=[];await list(c,s.do);all.push(...c.errors)}
c.file=file;c.errors=outer.concat(all);return}
if(s.t==='repeat'){const outer=c.errors;let last=[];for(let i=0;i<Math.min(20,s.times);i++){c.errors=[];await list(c,s.do);last=c.errors;if(s.until==='noerrors'&&!last.length)break}c.errors=outer.concat(last);return}
if(s.t==='set'){const v=expand(c,s.value);c.vars[s.name]=s.op==='+'?(Number(c.vars[s.name])||0)+(Number(v)||0):v;return}
if(s.t==='log')return say(c,expand(c,s.text));
if(s.t==='ai'){const p=expand(c,s.prompt);return p.trim()?useAi(c,p):say(c,'richiesta AI vuota')}
if(s.t==='commit'){if(!S.git)return say(c,'Git non è attivo in questo progetto: nessun commit.');try{await commit(expand(c,s.message),{all:true});say(c,'commit creato')}catch(e){say(c,'commit non fatto: '+e.message)}return}
if(s.t==='call'){const other=S.autos.find(a=>a.name===s.flow);if(!other)return say(c,'automazione “'+s.flow+'” non trovata');
if(++c.depth>5)throw new Error('le automazioni si richiamano tra loro.');await list(c,other.steps);c.depth--;return}
if(s.t==='plugin'){c.plugin=s.id;const ok=await runPlugin(s.id,s.command,{auto:true});c.plugin=null;if(!ok){c.errors.push('plugin non riuscito');say(c,'il comando “'+s.command+'” non è riuscito (plugin assente, disattivato o in errore)')}else say(c,'eseguito il comando “'+s.command+'”');return}
if(s.t==='stop'){say(c,'fermata dal blocco “Ferma qui”');throw new Stop()}}
async function list(c,steps){for(const s of steps||[])await step(c,s)}
async function runAuto(a,n=S.active,{auto=false}={}){if(a.ext&&!n.endsWith(a.ext))return false;
if(running.has(a))return false;
const c={auto,name:a.name,file:n,errors:[],vars:{},lines:[],count:0,ai:0,depth:0,cancel:false,plugin:null};let status;
running.set(a,c);side();emit('automation:started',a.name);say(c,'avviata'+(n?' su '+n:''));
try{await list(c,a.steps);status=c.errors.length?'con errori':'completata'}
catch(e){if(e instanceof Stop)status=c.cancel?'fermata':'completata';else{status='interrotta';say(c,e.message)}}
finally{running.delete(a)}
say(c,status);S.runs.unshift({name:a.name,t:Date.now(),status,lines:c.lines});S.runs.length=Math.min(S.runs.length,20);persist();
emit('automation:completed',a.name+(status==='completata'?'':' ('+status+')'));side();return true}
function stopAuto(a){const c=running.get(a);if(!c)return;c.cancel=true;cancel();if(c.plugin)stopPlugin(c.plugin)}
const fire=async(t,n)=>{for(const a of S.autos)if(a.on&&a.trigger===t)await runAuto(a,n,{auto:true})};

export {runAuto,stopAuto,isRunning,fire,autoRunning};
