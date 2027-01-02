// Esecuzione dei plugin. I controlli stanno qui, non nel plugin.
import {S,persist,ui} from '../core/state.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {emit,side,bottom} from '../core/event-bus.js';
import {complete} from '../ai/core/provider-manager.js';
import {route} from '../ai/core/router.js';
import {pending,isBusy,propose} from '../ai/ai-engine.js';
import {diffNodes} from '../ai/diff-manager.js';
import {PAGE,SDK} from './sandbox.js';
import {PERMISSIONS,RULES,choices,parse} from './manifest.js';
import {proposeLocal} from '../terminal/local.js';
import * as git from '../git/repo.js';
import {desktop} from '../core/hosted.js';
import {version as LIME} from '../../package.json';
import * as registry from './registry.js';
import {scan,SECTIONS} from './scanner.js';
import * as pack from './package.js';
const NEEDS={'files.list':'files:read','files.read':'files:read','editor.active':'files:read','files.write':'files:write','ai.ask':'ai','terminal.propose':'terminal','clipboard.write':'clipboard','env.info':'info','git.status':'git:read','git.log':'git:read'};
const HIDDEN=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/;
const system=()=>{const p=desktop()?.platform||navigator.userAgent;return/win32|Windows/.test(p)?'Windows':/darwin|Mac/.test(p)?'Mac':/linux|Linux/.test(p)?'Linux':'altro'};
// Il tempo massimo si sceglie nelle impostazioni dei plugin; le prove possono accorciarlo.
let limit=0;
const running=new Map();
const pluginBusy=()=>running.size>0;
const short=p=>PERMISSIONS[p].split(' (')[0];
// Una finestra di dialogo alla volta, anche con più plugin insieme.
let queue=Promise.resolve();
const turn=job=>open=>{const r=queue.then(()=>job.over?null:new Promise(ok=>{const d=$('dlg');let value=null;job.dialog=true;
open(v=>{value=v;close()});d.addEventListener('close',()=>{job.dialog=false;ok(value)},{once:true})}));queue=r.catch(()=>{});return r};
const line=(tag,text)=>el(tag,text,null,'pl');
// Il rapporto di analisi, uguale quando installi e nella pagina del plugin.
function reportNodes(r){const out=[line('small','L’analisi legge il codice senza eseguirlo: può sbagliare. Superarla non vuol dire che il plugin è sicuro.')];
for(const[k,title]of SECTIONS){if(!r[k].length)continue;const d=el('details','',null,'pl-scan '+k),s=el('summary',title+' ('+r[k].length+')');d.append(s,...r[k].map(t=>line('span','• '+t)));d.open=k!=='passed';out.push(d)}
return out}
const refuse=e=>emit('notice','Plugin non installato: '+e.message);
// Accetta il codice .js o un pacchetto .limeplugin: quello alterato si ferma qui.
async function install(input,{origin='file'}={}){if(!pack.isPackage(input))return review(input,{origin});
let p;try{p=await pack.open(input)}catch(e){return refuse(e)}review(p.code,{origin,check:p.check})}
// Installare o aggiornare: prima vedi versione, analisi, permessi, cosa cambia nel codice.
function review(code,{origin,check}){let m;try{m=parse(code)}catch(e){return refuse(e)}
const signer=check?.signer||'',{mine,others}=registry.find(m,signer),old=mine&&S.plugins[mine],kept=!old&&registry.recoverable(m),replaces=old&&registry.sameSigner(old,signer);
const report=scan(code,{origin,check,before:old||null,missing:registry.missing({requires:m.requires})});
const view=el('pre',code);view.style.cssText='max-height:30vh;overflow:auto';
const diff=old&&old.code!==code?el('div','',null,'bd-text'):null;if(diff){diff.style.cssText='max-height:30vh;overflow:auto';diff.append(...diffNodes(old.code,code))}
const selects={};const rules=m.permissions.map(p=>{const s=el('select','');s.ariaLabel='Permesso: '+short(p);
for(const[v,l]of choices(p))s.append(new Option(l,v));s.value=replaces&&old.permissions.includes(p)?registry.ruleOf(old,p):registry.defaultRule(p);selects[p]=s;
const box=el('div','',null,'card');box.append(el('span',(old&&!old.permissions.includes(p)?'NUOVO · ':'')+'• '+PERMISSIONS[p]),...(m.reasons[p]?[line('small','Motivo dichiarato: '+m.reasons[p])]:[]),s);return box});
const back=el('input','');back.type='checkbox';const recover=el('label','');recover.append(back,' Recupera i dati e i permessi di quando l’avevi rimosso (controlla che sia lo stesso plugin)');
const sure=el('input','');sure.type='checkbox';const warn=el('label','');warn.append(sure,' Ho letto i problemi e voglio installarlo lo stesso');
const go=separate=>()=>{if(report.suspicious&&!sure.checked)return;close();const chosen=Object.fromEntries(Object.entries(selects).map(([p,s])=>[p,s.value]));if(report.suspicious&&!sure.checked)return;if(mine&&!separate)stop(mine);
const id=registry.add(code,{separate,signer,rules:kept&&back.checked?undefined:chosen,recover:kept&&back.checked});if(id){emit('plugins:changed');emit('notice','Plugin installato: '+S.plugins[id].name)}};
const buttons=replaces?[el('button','Installa separato',go(true)),el('button','Aggiorna plugin',go(false),'p')]:[el('button',old?'Installa separato':'Installa plugin',go(!!old),'p')];
if(report.suspicious){for(const b of buttons)b.disabled=true;sure.onchange=()=>buttons.forEach(b=>b.disabled=!sure.checked)}
modal(el('p',(replaces?'Aggiornare':'Installare')+' il plugin “'+m.name+'”?'),line('small',m.description),
line('small','Versione '+(replaces?(old.version||'1.0.0')+' → ':'')+m.version+' · Autore: '+(m.author||'non dichiarato')+' (dichiarato dal plugin, non verificato)'),
...(m.changelog?[line('small','Novità: '+m.changelog)]:[]),
...(old&&!replaces?[el('p','La firma non è la stessa del plugin che hai già: non lo sostituisce. Puoi installarlo a parte, senza i suoi dati e permessi.')]:[]),
...(!old&&others.length?[el('p','Esiste già un plugin con questo nome, di un altro autore. Questo viene installato a parte e non ne riceve dati né permessi.')]:[]),
line('b','Analisi di sicurezza'),...reportNodes(report),el('p',m.permissions.length?'Potrà:':'Non chiede permessi sui tuoi file.'),...rules,...(kept?[recover]:[]),
line('small','Gira isolato: niente internet e niente chiavi API. Installa solo codice di cui ti fidi.'),...(diff?[line('b','Cosa cambia nel codice'),diff]:[view]),
...(report.suspicious?[warn]:[]),row(el('button','Annulla',close),...buttons))}
const remove=(id,options)=>{stop(id);registry.remove(id,options)};
function ask(job,question){let answer;return turn(job)(done=>{const i=el('input','');i.ariaLabel='Risposta';answer=i;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();done(i.value)}};
modal(el('small','Domanda del plugin “'+job.plugin.name+'”. Non scrivere password o chiavi.'),el('p',question.slice(0,500)),i,row(el('button','Annulla',close),el('button','Rispondi',()=>done(i.value),'p')));i.focus()})}
const consent=(job,p)=>turn(job)(done=>modal(el('p','Il plugin “'+job.plugin.name+'” vuole '+short(p)+'.'),
el('small',job.plugin.reasons?.[p]?'Motivo dichiarato: '+job.plugin.reasons[p]:'Il plugin non ha dichiarato il motivo.'),el('small','Comando: '+job.command),
row(el('button','Nega',close),el('button','Consenti per questo comando',()=>done(true),'p'))));
async function allowed(job,p){const{plugin}=job;
if(!plugin.permissions.includes(p))throw new Error('permesso mancante: '+p);if(job.test){job.test.used.add(p);return}
const rule=registry.ruleOf(plugin,p);
// Per il terminale "chiedi" è la finestra di sistema, che compare a ogni comando.
if(rule==='allow'||p==='terminal'&&rule==='ask')return;
const yes=rule==='ask'&&await(job.asked[p]??=consent(job,p));
if(!yes){if(!job.refused.has(p)){job.refused.add(p);registry.log(plugin,'negato: '+short(p))}throw new Error('permesso negato: '+short(p))}}
// Il plugin vede le proprie modifiche non ancora approvate; i file veri non cambiano.
// Nella prova al posto del progetto c'è una copia.
async function perform(job,op,a){const{plugin}=job,base=job.test?job.test.files:S.files,has=n=>typeof n==='string'&&(job.changes.has(n)||Object.hasOwn(base,n)),text=n=>job.changes.get(n)??base[n];
if(Object.hasOwn(NEEDS,op))await allowed(job,NEEDS[op]);if(job.over)throw new Error('fermato.');
if(op==='terminal.propose'){const c=typeof a[0]==='string'?a[0].trim():'';if(!c||c.length>300||HIDDEN.test(c))throw new Error('comando non valido: una riga, massimo 300 caratteri.');
if(job.test){job.test.messages.push('comando proposto (nella prova non viene eseguito): '+c);return true}
if(job.auto)throw new Error('un plugin avviato da un’automazione non può proporre comandi.');
if(++job.commands>3)throw new Error('massimo 3 comandi proposti per volta.');
const ran=await proposeLocal(plugin.name,c);registry.log(plugin,(ran?'comando eseguito: ':'comando annullato: ')+c);return ran}
if(op==='clipboard.write'){const t=String(a[0]);if(!t||t.length>100000)throw new Error('testo vuoto o troppo lungo.');
if(job.test){job.test.messages.push('copierebbe negli appunti: '+t.slice(0,500));return true}
if(job.auto)throw new Error('un plugin avviato da un’automazione non può cambiare gli appunti.');
try{await navigator.clipboard.writeText(t)}catch{throw new Error('non sono riuscito a scrivere negli appunti.')}
emit('notice',plugin.name+' ha copiato negli appunti: “'+t.slice(0,60)+(t.length>60?'…':'')+'”');registry.log(plugin,'copiati '+t.length+' caratteri negli appunti');return true}
if(op==='env.info')return{project:S.project.name,os:system(),lime:LIME,app:!!desktop()};
if(op==='git.status'){if(!S.git)return null;const s=await git.status();return s.lost?null:{branch:s.branch,changes:s.changes.map(f=>({name:f.name,state:f.state}))}}
if(op==='git.log'){if(!S.git)return null;const s=await git.status();return s.lost?null:s.log.map(c=>({id:c.oid.slice(0,7),message:c.message,author:c.author,date:new Date(c.time).toISOString()}))}
if(op==='files.list')return[...new Set([...Object.keys(base),...job.changes.keys()])].sort();
if(op==='files.read'){if(!has(a[0]))throw new Error('file non trovato: '+a[0]);return text(a[0])}
if(op==='editor.active')return has(S.active)?{name:S.active,text:text(S.active)}:null;
if(op==='files.write'){const[n,t]=a;if(typeof n!=='string'||!n.trim()||n.length>120||n==='__proto__'||typeof t!=='string'||t.length>2e6)throw new Error('nome o contenuto non valido.');
if(!job.test&&(pending()||isBusy()))throw new Error('c’è già una richiesta o una proposta in attesa in Attività AI: applicala o scartala, poi riprova.');
job.changes.set(n,t);return true}
if(job.test&&(op==='ui.log'||op==='ui.notify')){job.test.messages.push((op==='ui.notify'?'avviso: ':'')+String(a[0]).slice(0,5000));return true}
if(job.test&&op==='ai.ask'){job.test.messages.push('(AI finta: riceverebbe '+String(a[0]).length+' caratteri)');return'[risposta finta dell’AI]'}
if(op==='ui.log'){note('Console',plugin.name+': '+String(a[0]).slice(0,5000));return true}
if(op==='ui.notify'){emit('notice',plugin.name+': '+String(a[0]).slice(0,500));return true}
if(op==='ui.ask')return ask(job,String(a[0]));
if(op==='ai.ask'){if(++job.ai>5)throw new Error('massimo 5 richieste AI per comando.');const to=route('simple');note('Console',plugin.name+' usa l’AI: '+to.model);
const r=await complete(to.id,to.model,{system:'Sei LIME AI. Rispondi in italiano, in modo breve.',prompt:String(a[0]).slice(0,100000),timeout:300,signal:job.abort.signal,onText:()=>{},onThink:()=>{}});return r.text}
if(op==='storage.get')return Object.hasOwn(plugin.data,a[0])?plugin.data[a[0]]:null;
if(op==='storage.set'){const next={...plugin.data,[String(a[0])]:a[1]};if(JSON.stringify(next).length>50000)throw new Error('il plugin ha finito lo spazio (50 KB).');plugin.data=next;if(!job.test)persist();return true}
throw new Error('funzione sconosciuta: '+op)}
// Le modifiche diventano una proposta con il confronto, come quelle dell'AI.
function offer(job){const{plugin}=job,files=[...job.changes].filter(([n,t])=>S.files[n]!==t).map(([name,content])=>({name,content}));if(!files.length)return;
const names=files.map(f=>f.name).join(', ');
if(pending()||isBusy()){registry.log(plugin,'modifiche non proposte: '+names);return note('Console',plugin.name+': modifiche a '+names+' non proposte, c’è già un’altra richiesta in Attività AI.')}
emit('plugins:proposal');propose({note:'Modifiche proposte dal plugin “'+plugin.name+'” (comando “'+job.command+'”). Nessun file è ancora cambiato.',label:'Prima del plugin '+plugin.name,files,base:Object.fromEntries(files.map(f=>[f.name,S.files[f.name]]))});
registry.log(plugin,'proposte modifiche a '+names);note('Console',plugin.name+' propone modifiche a '+names+': controllale in Attività AI.');ui.tab='Attività AI';bottom()}
// Ogni comando parte in un ambiente nuovo, che viene distrutto alla fine.
function run(id,command,{auto=false}={}){const plugin=S.plugins[id];if(!plugin?.enabled||!plugin.commands.includes(command))return Promise.resolve(false);
if(running.has(id)){emit('notice',plugin.name+' è già in esecuzione.');return Promise.resolve(false)}
const lacking=registry.missing(plugin);if(lacking.length){const why='mancano i plugin richiesti: '+lacking.join(', ');emit('notice',plugin.name+': '+why);ui.tab='Console';bottom();note('Console',plugin.name+': '+why);registry.log(plugin,'“'+command+'” non avviato: '+why);return Promise.resolve(false)}
ui.tab='Console';bottom();
return launch(id,plugin,command,null,auto)}
// Prova di un plugin non installato: copia dei file, AI finta, dati vuoti. Nel progetto non cambia niente.
function tryOut(code,command){const m=parse(code);if(!m.commands.includes(command))return Promise.resolve(null);
if(running.has('test')){emit('notice','C’è già una prova in corso.');return Promise.resolve(null)}
return launch('test',{...m,code,data:{},rules:{}},command,{files:{...S.files},messages:[],used:new Set()})}
function launch(id,plugin,command,test,auto=false){return new Promise(done=>{const frame=el('iframe','');frame.sandbox='allow-scripts';frame.hidden=true;frame.className='plugin-box';frame.title='Plugin '+plugin.name;frame.srcdoc=PAGE;
const job={plugin,command,test,auto,commands:0,changes:new Map(),asked:{},refused:new Set(),ai:0,pending:0,abort:new AbortController(),born:performance.now(),work:0,since:null,start:0};let timer;
const end=error=>{if(job.over)return;job.over=true;if(job.dialog)close();clearTimeout(timer);removeEventListener('message',hear);frame.remove();job.abort.abort();running.delete(id);
if(job.since!==null)job.work+=performance.now()-job.since;
if(test){emit('plugins:changed');return done({ok:!error,error:error||'',ms:Math.round(job.work),messages:test.messages,used:[...test.used],files:error?[]:[...job.changes].filter(([n,t])=>test.files[n]!==t).map(([name,after])=>({name,before:test.files[name]??'',after}))})}
registry.measured(plugin,{ms:Math.round(job.work),start:Math.round(job.start),error});
registry.log(plugin,'“'+command+'”: '+(error?'non riuscito ('+error+')':'eseguito'));
if(error){note('Console','Plugin '+plugin.name+': '+error);if(job.changes.size)note('Console',plugin.name+': le modifiche non finite sono state scartate.')}else offer(job);side();emit('plugins:changed');done(!error)};
// Il tempo scorre solo mentre lavora il plugin, non mentre aspetta te o l'AI.
const watch=()=>{clearTimeout(timer);const now=performance.now();
if(!job.pending){job.since??=now;timer=setTimeout(()=>end('fermato: non rispondeva.'),limit||registry.seconds()*1000)}
else if(job.since!==null){job.work+=now-job.since;job.since=null}};
const post=m=>frame.contentWindow?.postMessage(m,'*');
const hear=async e=>{if(e.source!==frame.contentWindow||!e.data)return;const d=e.data;
if(d.t==='ready'){job.start=performance.now()-job.born;post({start:SDK+plugin.code});post({t:'run',name:command})}
else if(d.t==='done')end();else if(d.t==='error')end(String(d.m).slice(0,500));
else if(d.t==='call'){if(++job.calls>2000)return end('fermato: troppe richieste.');job.pending++;watch();let reply;
try{reply={t:'reply',id:d.id,value:await perform(job,String(d.op),Array.isArray(d.a)?d.a:[])}}catch(x){reply={t:'reply',id:d.id,error:x.message}}
if(running.get(id)!==job)return;job.pending--;watch();post(reply)}};
job.calls=0;job.stop=()=>end('fermato da te.');running.set(id,job);addEventListener('message',hear);watch();document.body.append(frame);side();emit('plugins:changed')})}
const stop=id=>running.get(id)?.stop();
const restart=id=>{const job=running.get(id);if(!job)return;job.stop();return run(id,job.command,{auto:job.auto})};
const isRunning=id=>running.has(id);
const setLimit=ms=>limit=ms;
export {tryOut,reportNodes,PERMISSIONS,RULES,parse,install,remove,run,stop,restart,isRunning,pluginBusy,setLimit};
