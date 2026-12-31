import {S,persist} from '../core/state.js';
import {$,el,row,modal,close,confirmBox} from './components.js';
import {on,emit,side} from '../core/event-bus.js';
import {TYPES,list,find,isLocal,needsKey,ready,addProvider,removeProvider,testProvider,config} from '../ai/core/provider-manager.js';
import {TASKS,parse} from '../ai/core/router.js';
import {ai} from '../ai/ai-engine.js';
import {A} from '../ai/agents/agents.js';
import {desktop} from '../core/hosted.js';
import {setKey,getKey,lockSave,unlock,hasVault,forget,redact,system,restored,rememberSystem} from '../ai/security/credentials.js';
import {month,totals,cost} from '../ai/usage/usage.js';
import {pull,remove,diagnose} from '../ai/adapters/ollama.js';
import {CATALOG} from '../ai/local/catalog.js';
import {hasSample} from '../ai/adapters/claude-page.js';
let tab='Provider',msg='';const downloads={},reports={};
async function runDiagnosis(p){reports[p.id]='Misuro… può richiedere qualche minuto.';emit('ai:config');
try{reports[p.id]=await diagnose(config(p),AbortSignal.timeout(600000))}catch(e){reports[p.id]='Problema: '+e.message}emit('ai:config')}
const gb=b=>(b/1e9).toFixed(1)+' GB';
const input=(value,label,type='text')=>{const i=el('input','');i.type=type;i.value=value??'';i.placeholder=label;i.ariaLabel=label;i.autocomplete='off';return i};
const select=(opts,value,fn,label)=>{const s=el('select','');s.ariaLabel=label;for(const[v,t]of opts)s.add(new Option(t,v));s.value=value;s.onchange=()=>fn(s.value);return s};
const check=(text,value,fn)=>{const l=el('label',' '+text),c=el('input','');c.type='checkbox';c.checked=value;c.onchange=()=>fn(c.checked);l.prepend(c);return l};
const card=(...c)=>{const a=el('article','',null,'card');a.append(...c);return a};
const options=first=>[['',first],...list().filter(p=>p.status==='ok').flatMap(p=>p.models.map(m=>[p.id+'|'+m.id,p.name+' · '+m.id]))];
const save=()=>{persist();emit('ai:config')};
const kind=p=>p.type==='page'?'Integrato':isLocal(p)?'Locale':'API cloud';
const state=p=>ready(p)?'● Pronto':p.status==='errore'?'● Errore: '+p.error:needsKey(p)&&!getKey(p.id,p.endpoint)?'○ Manca la chiave':'○ Da provare';
const CAPS={chat:'Chat',vision:'Immagini',tools:'Strumenti',structured:'Output strutturato'};
function capsText(p){const m=p.models.find(x=>x.id===p.model);if(!m)return '';const c=Object.entries(CAPS).filter(([k])=>k in m.caps).map(([k,v])=>v+': '+(m.caps[k]?'sì':'no'));
return[...c,m.context?'Contesto: '+m.context.toLocaleString('it')+' token':'',isLocal(p)?'Esecuzione locale':'',c.length?'':'Capacità non dichiarate dal provider'].filter(Boolean).join(' · ')}
function manage(id){const p=find(id),name=input(p.name,'Nome'),end=input(p.endpoint,'Endpoint'),key=input('',getKey(p.id,p.endpoint)?'Chiave salvata: scrivi per sostituirla':'Chiave API','password');
const model=select(p.models.map(m=>[m.id,m.id]),p.model,()=>{},'Modello'),manual=input('','Oppure scrivi il nome del modello');
const apply=()=>{const moved=p.endpoint!==end.value.trim().replace(/\/+$/,'');p.name=name.value.trim()||p.name;p.endpoint=end.value.trim().replace(/\/+$/,'');p.model=manual.value.trim()||model.value;
if(manual.value.trim()&&!p.models.some(m=>m.id===p.model))p.models.push({id:p.model,caps:{}});if(moved)p.status='nuovo';
if(key.value.trim()){try{setKey(p.id,key.value.trim(),p.endpoint);p.status='nuovo'}catch{p.status='errore';p.error='endpoint non valido'}}save()};
modal(el('b',TYPES[p.type][0]),name,end,...(isLocal(p)||p.type==='page'?[]:[key]),model,manual,
row(el('button','Annulla',close),el('button','Rimuovi',()=>confirmBox('Rimuovere '+p.name+'?',()=>{setKey(p.id,'');removeProvider(p.id)}),),el('button','Salva e prova',()=>{apply();close();testProvider(id)},'p')))}
function providers(c){const add=select([['','Aggiungi un provider…'],...Object.entries(TYPES).filter(([k])=>k!=='page'||hasSample()).map(([k,t])=>[k,t[0]])],'',v=>{if(v)manage(addProvider(v).id)},'Aggiungi provider');
c.append(row(add));
for(const p of list())c.append(card(row(el('span',TYPES[p.type][3],null,'logo'),el('h3',p.name)),el('small',kind(p)+' · '+(p.endpoint||'claude.ai')),el('pre',state(p)),el('pre','Modello: '+(p.model||'nessuno')),el('small',capsText(p)),
row(el('button','Prova connessione',async e=>{e.target.textContent='Provo…';await testProvider(p.id)}),el('button','Gestisci',()=>manage(p.id)),el('button',S.ai.active===p.id?'Predefinito':'Usa',()=>{S.ai.active=p.id;save()},S.ai.active===p.id?'on':''))));
const pass=input('','Passphrase (min. 8 caratteri)','password'),act=f=>async()=>{try{await f();msg='Fatto.'}catch(e){msg=redact(e.message)}emit('ai:config')};
if(!window.claude)c.append(card(el('h3','Chiavi API'),el('small','Restano solo finché l’app è aperta. Per ricordarle, salvale cifrate con una passphrase. Non è il portachiavi del sistema: mentre sono sbloccate, il codice di questa pagina può leggerle.'),
...(desktop()?[el('small',system.on?'Chiavi e token sono ricordati su questo computer, protetti dal sistema. “Dimentica tutte” li cancella.':system.available?'Nell’app puoi anche ricordarli senza passphrase, protetti dal sistema operativo.':'Su questo computer non c’è un portachiavi di sistema: usa la passphrase.'),
...(system.available&&!system.on?[el('button','Ricorda su questo computer',act(rememberSystem))]:[])]:[]),pass,
row(el('button','Salva cifrate',act(()=>lockSave(pass.value))),...(hasVault()?[el('button','Sblocca',act(async()=>{await unlock(pass.value);retest()}))]:[]),el('button','Dimentica tutte',()=>confirmBox('Cancellare tutte le chiavi?',()=>{forget();emit('ai:config')}))),el('small',msg)))}
async function download(p,name){if(downloads[name]?.abort)return;const d=downloads[name]={abort:new AbortController(),text:'avvio…'};emit('ai:config');let last=0;
try{await pull(config(p),name,(s,pc)=>{d.text=s+(pc!=null?' '+pc+'%':'');d.pc=pc;if(Date.now()-last>300){last=Date.now();emit('ai:config')}},d.abort.signal);d.text='Installato';d.abort=null;await testProvider(p.id)}
catch(e){d.text=d.abort.signal.aborted?'Annullato':'Errore: '+e.message;d.abort=null}emit('ai:config')}
function local(c){c.append(card(el('h3','Runtime locali'),el('small','LIME non avvia né arresta programmi: apri tu Ollama, LM Studio o llama.cpp. '+(desktop()?'Con Ollama di solito non serve configurare nulla; in LM Studio attiva CORS.':location.protocol==='https:'?'Per Ollama aggiungi '+location.origin+' alla variabile OLLAMA_ORIGINS e riavvialo; in LM Studio attiva CORS. Il browser può chiederti di consentire l’accesso alla rete locale.':'')),
el('button','Rileva runtime',async()=>{for(const t of['ollama','lmstudio','llamacpp']){const had=list().find(p=>p.type===t),p=had||addProvider(t);await testProvider(p.id);if(!had&&p.status!=='ok')removeProvider(p.id)}msg=list().some(p=>isLocal(p)&&p.status==='ok')?'':'Nessun runtime raggiungibile.';emit('ai:config')},'p'),el('small',msg)));
for(const p of list().filter(isLocal)){c.append(card(el('h3',p.name),el('small',state(p)),...(p.type==='ollama'&&p.model?[el('button','Diagnosi di '+p.model,()=>runDiagnosis(p),'p'),...(reports[p.id]?[el('pre',reports[p.id])]:[])]:[]),...p.models.map(m=>row(el('button',m.id+(m.size?' · '+gb(m.size):''),()=>{p.model=m.id;S.ai.active=p.id;save()},S.ai.active===p.id&&p.model===m.id?'on':''),
el('button','Prova',()=>{p.model=m.id;S.ai.active=p.id;save();$('center').hidden=true;$('aiview').hidden=true;$('work').hidden=false;ai('Rispondi solo per confermare che funzioni',{task:'simple'})}),
...(p.type==='ollama'?[el('button','Elimina',()=>confirmBox('Eliminare '+m.id+' dal computer?',async()=>{try{await remove(config(p),m.id)}catch(e){msg=e.message}testProvider(p.id)}))]:[]))),
el('small',p.models.some(m=>m.size)?'Spazio occupato: '+gb(p.models.reduce((s,m)=>s+(m.size||0),0)):'')))}
const o=list().find(p=>p.type==='ollama'&&p.status==='ok');if(!o)return c.append(card(el('small','La libreria dei modelli compare quando Ollama è raggiungibile.')));
const name=input('','Altro modello, es. qwen3:14b');
const dl=(n,size,info)=>{const d=downloads[n],have=o.models.some(m=>m.id===n||m.id===n+':latest'),bar=el('progress','');bar.max=100;if(d?.pc!=null)bar.value=d.pc;
return card(el('h3',n),el('small',info),el('pre',size?'Download circa '+size+' GB · memoria libera consigliata (stima) almeno '+Math.ceil(size*1.5)+' GB':'Dimensione e requisiti: controlla su ollama.com'),el('small','Runtime: Ollama. LIME non può misurare il tuo hardware.'),
...(d?[el('pre',d.text),...(d.abort?[bar,el('button','Annulla download',()=>d.abort.abort())]:[])]:[]),have?el('small','Già installato'):el('button','Scarica',()=>confirmBox('Scaricare '+n+(size?' (circa '+size+' GB)':'')+'?',()=>download(o,n))))};
c.append(...CATALOG.map(x=>dl(...x)),...Object.keys(downloads).filter(n=>!CATALOG.some(x=>x[0]===n)).map(n=>dl(n,null,'Modello aggiunto da te')),card(el('h3','Altro modello'),name,el('button','Scarica',()=>{const n=name.value.trim();if(n)download(o,n)})))}
function agents(c){const r=S.ai.routing;
c.append(card(el('h3','AI Router'),check('Routing automatico (spento: usa sempre il modello scelto in alto)',r.on,v=>{r.on=v;save()}),check('Preferisci un modello locale quando non c’è una regola',r.preferLocal,v=>{r.preferLocal=v;save()}),
...Object.entries(TASKS).map(([k,t])=>row(el('span',t),select(options('Nessuna regola'),r.map[k]||'',v=>{r.map[k]=v;save()},t))),
row(el('span','Riserva in caso di errore'),select(options('Nessuna'),r.fallback,v=>{r.fallback=v;save()},'Riserva')),el('small','Se la riserva è un servizio cloud, in caso di errore il codice del progetto viene inviato lì.')));
for(const a of S.ai.agents){const t=el('textarea','');t.value=a.instructions;t.ariaLabel='Istruzioni';t.onchange=()=>{a.instructions=t.value;save()};
c.append(card(el('h3',a.name),select(options('Modello: secondo le impostazioni'),a.model,v=>{a.model=v;save()},'Modello di '+a.name),...(a.model&&!parse(a.model)?[el('small','Il modello assegnato non è disponibile.')]:[]),t,
select(Object.entries(TASKS),a.task,v=>{a.task=v;save()},'Attività'),select([['project','Segue “Invia al modello”'],['file','Legge solo il file attivo']],a.context,v=>{a.context=v;save()},'Contesto'),
check('Può proporre modifiche ai file',a.write,v=>{a.write=v;save()}),row(el('span','Attesa massima senza risposta (secondi)'),(()=>{const i=input(a.timeout,'Secondi','number');i.onchange=()=>{a.timeout=Math.max(10,+i.value||300);save()};return i})()),
el('button','Rimuovi',()=>confirmBox('Rimuovere '+a.name+'?',()=>{S.ai.agents=S.ai.agents.filter(x=>x!==a);save()}))))}
const goal=input('','Obiettivo per la squadra'),chosen=[];
c.append(card(el('h3','Collaborazione'),el('small','Gli agenti lavorano nell’ordine in cui li spunti; ognuno vede i risultati precedenti. Alla fine approvi un solo diff.'),...S.ai.agents.map(a=>check(a.name,false,v=>v?chosen.push(a.id):chosen.splice(chosen.indexOf(a.id),1))),goal,
el('button','Avvia squadra',()=>{if(!goal.value.trim()||!chosen.length)return goal.focus();$('aiview').hidden=true;$('work').hidden=false;ai(goal.value.trim(),{agents:[...chosen]})},'p')),
card(el('button','Nuovo agente',()=>{const n=input('','Nome');modal(n,el('button','Crea',()=>{if(!n.value.trim())return;S.ai.agents.push(A('a'+Date.now(),n.value.trim(),'code',''));close();save()},'p'))})))}
function usage(c){const all=month(),money=t=>t.requests&&t.unknown===t.requests?'non disponibile':'$'+t.cost.toFixed(4)+(t.estimated?' (in parte stimato)':'')+(t.unknown?' · '+t.unknown+' richieste senza prezzo':'');
const line=t=>`${t.requests} richieste, ${t.errors} errori · token: ${t.input} in, ${t.output} out · costo: ${money(t)}`;
c.append(card(el('h3','Questo mese'),el('pre',line(totals(all))),el('pre','Di cui locali: '+totals(all.filter(u=>u.local)).requests)));
const groups=k=>[...new Set(all.map(k))].map(g=>el('pre',g+': '+line(totals(all.filter(u=>k(u)===g)))));
c.append(card(el('h3','Per provider'),...groups(u=>u.provider)),card(el('h3','Per modello'),...groups(u=>u.provider+'/'+u.model)));
const num=(v,l,f)=>{const i=input(v||'',l,'number');i.min=0;i.step='any';i.onchange=()=>{f(Math.max(0,+i.value||0));save()};return i};
c.append(card(el('h3','Limiti mensili (0 = nessuno)'),el('small','Valgono per i servizi non locali. Il budget conta solo i costi noti; il limite vero impostalo anche sul sito del provider.'),num(S.limits.requests,'Richieste al mese',v=>S.limits.requests=v),num(S.limits.budget,'Budget in dollari',v=>S.limits.budget=v),num(S.limits.warn,'Avviso al (%)',v=>S.limits.warn=v||80)));
const models=[...new Set(S.usage.filter(u=>!u.local).map(u=>u.provider+'/'+u.model))];
c.append(card(el('h3','Prezzi per la stima'),el('small','Dollari per milione di token, dal listino del provider.'),...models.flatMap(m=>{const p=S.prices[m]||{};const i=num(p.input,'Input '+m,v=>(S.prices[m]??={input:0,output:0}).input=v),o=num(p.output,'Output '+m,v=>(S.prices[m]??={input:0,output:0}).output=v);return[el('small',m),row(i,o)]})),
card(el('h3','Cronologia'),...S.usage.slice(-20).reverse().map(u=>el('pre',new Date(u.t).toLocaleString('it')+' · '+u.model+(u.error?' · '+u.error:' · '+(cost(u)?'$'+cost(u).v.toFixed(4):'costo n.d.'))))))}
const PAGES={Provider:providers,'Modelli locali':local,'Agenti e routing':agents,Consumi:usage};
function draw(){selector();const c=$('aiview');if(c.hidden)return;const y=c.scrollTop;c.replaceChildren(row(el('h2','AI Providers'),...Object.keys(PAGES).map(t=>el('button',t,()=>{tab=t;msg='';draw()},t===tab?'on':'')),el('button','Apri editor',()=>showAi(false),'p')));PAGES[tab](c);c.scrollTop=y}
function selector(){const s=$('model');s.replaceChildren();const ok=list().filter(ready);
if(!ok.length)s.add(new Option('Nessun modello collegato',''));
for(const p of ok)for(const m of p.models)s.add(new Option(p.name+' · '+m.id+' · '+kind(p)+' ●',p.id+'|'+m.id));
const a=find(S.ai.active);s.value=a&&ready(a)?a.id+'|'+a.model:'';s.title=S.ai.routing.on?'Routing automatico attivo: le regole prevalgono su questa scelta.':'Modello usato per le richieste';$('routing').hidden=!S.ai.routing.on}
function showAi(v,page){if(page)tab=page;$('aiview').hidden=!v;$('center').hidden=true;$('work').hidden=v;draw()}
function startAiUi(){$('model').onchange=e=>{const[id,...m]=e.target.value.split('|');const p=find(id);if(p){p.model=m.join('|');S.ai.active=id;save()}};
$('bai').onclick=()=>showAi($('aiview').hidden);on('ai:config',draw);
draw();retest();
// Nell'app desktop le chiavi ricordate arrivano un attimo dopo.
restored.then(ok=>{if(ok){retest();side()}})}
// All'avvio ricontrolla i provider già usati: nessun modello appare pronto se il servizio è spento.
function retest(){for(const p of list())if(p.type!=='page'&&p.status!=='nuovo'&&(!needsKey(p)||getKey(p.id,p.endpoint))){p.status='verifica';testProvider(p.id)}draw()}
export {showAi,startAiUi};
