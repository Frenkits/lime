// La stanza di collaborazione: squadra, riepilogo prima di partire, chat e risposta finale.
import {S,ui,persist} from '../core/state.js';
import {on,emit,bottom} from '../core/event-bus.js';
import {$,el,row,modal,close,confirmBox} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {find,list,ready,isLocal,complete} from '../ai/core/provider-manager.js';
import {parse,taskOf} from '../ai/core/router.js';
import {choose,tokens} from '../ai/context.js';
import {redact} from '../ai/security/credentials.js';
import {month} from '../ai/usage/usage.js';
import {ai,claim,release,propose,proposalNodes,pending} from '../ai/ai-engine.js';
import {KEY} from '../storage/backup.js';
import {isLeaving} from '../core/leaving.js';
import {collaborate,maxCalls,estimate} from './engine.js';
import {openBoard} from './board-view.js';
const ROLES=[['','Libero'],['programmatore','Programmatore'],['revisore','Revisore'],['analista','Analista']];
S.collab??={on:false,team:{members:[],coord:0,rounds:1},teams:{}};
S.chat??=[];
let running=null,open=true,big=false;
// Chiavi e token non entrano mai nella chat, nemmeno se un'AI li ripete.
const clean=t=>redact(String(t)).replace(new RegExp(KEY.source,KEY.flags.replace('g','')+'g'),'***').replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,'***');
const options=()=>list().filter(p=>p.status==='ok').flatMap(p=>p.models.filter(m=>ready({...p,model:m.id})).map(m=>[p.id+'|'+m.id,p.name+' · '+m.id+(isLocal(p)?' (locale)':' (online)')]));
const select=(opts,value,fn,label)=>{const s=el('select','');s.ariaLabel=label;for(const[v,t]of opts)s.add(new Option(t,v));if(value&&!opts.some(o=>o[0]===value))s.add(new Option(value.split('|')[1]+' (non disponibile)',value));s.value=value;s.onchange=()=>fn(s.value);return s};
const names=()=>S.collab.team.members.map((m,i)=>{const[id,...model]=m.m.split('|'),p=find(id);return'P'+(i+1)+' '+(p?.name||id)+' · '+model.join('|')+(i===S.collab.team.coord?' ★':'')});
function save(){persist();emit('ai:config');paintToggle();if(ui.tab==='Collaborazione')bottom()}
function paintToggle(){const b=$('bcollab');if(!b)return;b.classList.toggle('on',S.collab.on);b.ariaPressed=String(S.collab.on);b.title=S.collab.on?'Collaborazione accesa: le tue richieste vanno alla squadra':'Collaborazione spenta: risponde il modello scelto'}
function teamDialog(){const t=S.collab.team,opts=options(),name=el('input','');name.placeholder='Nome della squadra';name.ariaLabel='Nome della squadra';
const redraw=()=>{save();teamDialog()};
const rows=t.members.map((m,i)=>row(el('b','P'+(i+1)),select(opts,m.m,v=>{m.m=v;redraw()},'Modello di P'+(i+1)),select(ROLES,m.role,v=>{m.role=v;save()},'Ruolo di P'+(i+1)),el('button','×',()=>{t.members.splice(i,1);t.coord=Math.max(0,Math.min(t.members.length-1,t.coord-(i<t.coord?1:0)));redraw()})));
const saved=Object.keys(S.collab.teams);
modal(el('b','Squadra'),
...(opts.length<2?[el('small','Servono almeno due modelli pronti. Apri “AI” in alto, collega un provider e premi “Prova connessione”.')]:[]),
...(saved.length?[select([['','Carica una squadra salvata…'],...saved.map(n=>[n,n])],'',n=>{if(Object.hasOwn(S.collab.teams,n)){S.collab.team=structuredClone(S.collab.teams[n]);S.collab.teamName=n;redraw()}},'Squadre salvate')]:[]),
...rows,
...(t.members.length<5&&opts.length?[el('button','Aggiungi partecipante',()=>{const used=new Set(t.members.map(m=>m.m));t.members.push({m:(opts.find(o=>!used.has(o[0]))||opts[0])[0],role:''});redraw()})]:[]),
...(t.members.length?[row(el('span','Coordinatore'),select(t.members.map((m,i)=>[String(i),'P'+(i+1)]),String(t.coord),v=>{t.coord=+v;save()},'Coordinatore')),
row(el('span','Giri di critiche, al massimo'),select([['1','1'],['2','2'],['3','3']],String(t.rounds),v=>{t.rounds=+v;save()},'Numero di giri'))]:[]),
row(name,el('button','Salva squadra',()=>{const n=name.value.trim().slice(0,40);if(!n||n==='__proto__')return name.focus();S.collab.teams[n]=structuredClone(t);S.collab.teamName=n;redraw()}),
...(Object.hasOwn(S.collab.teams,S.collab.teamName||'')?[el('button','Elimina “'+S.collab.teamName+'”',()=>confirmBox('Eliminare la squadra salvata “'+S.collab.teamName+'”?',()=>{delete S.collab.teams[S.collab.teamName];S.collab.teamName='';save()}))]:[])),
row(el('button','Chiudi',close,'p')))}
// Mentre la pagina si chiude non si scrive più: la pagina nuova lo scambierebbe per un’altra finestra.
function add(entry){if(isLeaving())return;S.chat.push({t:Date.now(),...entry,text:clean(entry.text).slice(0,8000)});if(S.chat.length>200)S.chat.splice(0,S.chat.length-200);persist();if(ui.tab==='Collaborazione')bottom()}
const history=()=>{const out=[];let q=null;for(const m of S.chat){if(m.kind==='user')q=m.text;else if(m.kind==='final'&&q){out.push({q,a:m.text});q=null}}return out.slice(-3)};
const show=()=>{$('aiview').hidden=true;$('center').hidden=true;$('work').hidden=false;S.set.noBot=false;ui.tab='Collaborazione';bottom()};
// Prima di partire: chi riceve cosa, quanto si chiama e quanto si consuma.
function summary(members,seen,request,rounds,coord){return new Promise(answer=>{
const n=members.length,base=tokens(JSON.stringify(seen).length+request.length+JSON.stringify(history()).length)+400,out=1500+tokens((seen[S.active]||'').length),each=estimate(n,rounds,base,out,coord);
const cloud=members.filter(m=>!m.local),files=Object.keys(seen),secret=files.filter(f=>KEY.test(seen[f]));
const sizes=new Map(members.filter(m=>m.local&&m.size).map(m=>[m.model,m.size])),heavy=[...sizes.values()].some(s=>s>8e9)||members.filter(m=>m.local&&m.type!=='ollama').reduce((a,m)=>a+(m.size||0),0)>16e9;
const unmanaged=new Set(members.filter(m=>m.local&&m.type!=='ollama').map(m=>m.model)).size>1;
const cloudCalls=cloud.length*(rounds+1)+(members[coord].local?0:2),left=S.limits.requests?S.limits.requests-month().filter(u=>!u.local).length:Infinity;
const warn=t=>el('small',t,null,'del');let done=false;const onClose=()=>{if(!$('dlg').open)end(false)};
const end=v=>{if(done)return;done=true;$('dlg').removeEventListener('close',onClose);close();answer(v)};
const list_=el('div','',null,'collabsum');
list_.append(...members.map((m,i)=>el('pre',m.id+(i===coord?' ★ ':' ')+m.label+'\n'+(m.local?'sul tuo PC':'ONLINE: riceve i file e la discussione')+' · circa '+each[i].toLocaleString('it')+' token')),
el('p',files.length?'File inviati a tutti i partecipanti: '+files.join(', '):'Nessun file viene inviato.'),
el('p','Chiamate: al massimo '+maxCalls(n,rounds)+' · token in tutto: circa '+each.reduce((a,b)=>a+b,0).toLocaleString('it')+' (stima grossolana).'),
...(cloud.length&&cloud.length<n?[warn('Ciò che scrivono i modelli locali, codice compreso, arriva anche ai servizi online.')]:[]),
...(secret.length&&cloud.length?[warn('Attenzione: in '+secret.join(', ')+' sembra esserci una chiave o un token, che verrebbe inviato online.')]:[]),
...(heavy?[warn('Modelli locali pesanti per molti PC: potrebbe essere molto lento o mancare la memoria.')]:[]),
...(members.filter(m=>m.local).length?[el('small','I modelli locali lavorano uno alla volta: possono servire molti minuti.')]:[]),
...(unmanaged?[el('small','Con LM Studio o llama.cpp LIME non può liberare la memoria tra un modello e l’altro: gestiscila in quei programmi.')]:[]),
...(cloudCalls>left?[warn('Il limite mensile di richieste potrebbe fermare la discussione a metà (ne restano '+Math.max(0,left)+').')]:[]));
modal(el('b','Prima di partire'),list_,row(el('button','Annulla',()=>end(false)),el('button','Avvia',()=>end(true),'p')));
$('dlg').addEventListener('close',onClose)})}
function members(){return S.collab.team.members.map((m,i)=>{const at=parse(m.m);if(!at)return null;const p=find(at.id),info=p.models.find(x=>x.id===at.model);
return{pid:at.id,model:at.model,type:p.type,local:isLocal(p),size:info?.size,role:m.role,label:p.name+' · '+at.model,id:'P'+(i+1)}})}
async function start(goal){goal=goal.trim();if(!goal)return;if(running)return interject(goal);show();
const team=S.collab.team,who=members();
if(who.length<2||who.length>5||who.some(m=>!m)){note('Attività AI','Collaborazione: scegli da 2 a 5 modelli pronti.');emit('notice',who.some(m=>!m)?'Un modello della squadra non è disponibile: controlla la squadra.':'Scegli almeno due partecipanti.');return teamDialog()}
const coord=Math.min(team.coord,who.length-1),rounds=team.rounds,request=clean(goal);
const{seen}=choose(S.files,{active:S.active,goal,task:taskOf(goal),scope:S.ai.scope});
if(!await summary(who,seen,request,rounds,coord))return;
const ctl=claim('Collaborazione: '+request.slice(0,60));if(!ctl)return emit('notice','C’è già una richiesta in corso: attendi o annullala.');
const base={...S.files},past=history();
big=true;running={notes:[],finish:false,question:null,writing:new Map(),phase:'',started:Date.now()};open=true;
add({kind:'user',text:request});S.chatRunning=true;persist();bottom();
const clock=setInterval(paintStatus,1000);
const ollama=new Set(who.filter(m=>m.type==='ollama').map(m=>m.pid+'|'+m.model));
const call=async(m,system,prompt)=>{const w={n:0};running.writing.set(m.id,w);
// Con più modelli Ollama diversi, ognuno libera la memoria appena ha finito.
const r=await complete(m.pid,m.model,{system,prompt,expect:tokens((seen[S.active]||'').length)+1024,signal:ctl.signal,timeout:300,keepAlive:ollama.size>1?0:undefined,onText:t=>{w.n=tokens(t.length)},onThink:()=>{}});
if(r.truncated)throw new Error('risposta troncata (modello o richiesta troppo grandi).');return r.text};
const onEvent=e=>{if(e.type==='phase'){running.phase=e.text;add({kind:'phase',text:e.text})}
else if(e.type==='message')add({kind:'msg',who:e.member.id+' · '+e.member.label,to:e.to||'',phase:e.phase,text:e.text});
else if(e.type==='error')add({kind:'error',text:e.text});else if(e.type==='info')add({kind:'info',text:e.text});
else if(e.type==='end'){running.writing.delete(e.member.id);bottom()}else if(e.type==='start')setTimeout(()=>{if(ui.tab==='Collaborazione')bottom()},0)};
const control={aborted:()=>ctl.signal.aborted,finishNow:()=>running.finish,takeNotes:()=>running.notes.splice(0),
askCoordinator:alive=>new Promise(ok=>{const answer=v=>{running.question=null;bottom();ok(v)};running.question={alive,answer};ctl.signal.addEventListener('abort',()=>answer(null),{once:true});show()})};
try{const r=await collaborate({team:who,coordinator:coord,rounds,request,files:base,seen,history:past,
extra:'\nFile attivo: '+S.active+(S.active.endsWith('.py')?'\nIl file è Python: gira nel browser con la sola libreria standard, senza pip, rete, interfacce grafiche o server.':''),call,on:onEvent,control});
const dissent=r.dissent.length?'\n\nNon tutti sono d’accordo:\n'+r.dissent.map(d=>'- '+d.who+': '+d.why).join('\n'):r.checked?'\n\nNessuna obiezione nel controllo finale.':'\n\nRisposta conclusa senza il controllo degli altri.';
const lost=r.failed.length?'\n\nNon applicabili, quindi non proposte: le modifiche a '+r.failed.join(', ')+'.':'';
open=false;add({kind:'final',text:r.answer+dissent+lost});
if(r.files.length||r.folders.length)propose({folders:r.folders,note:'Modifiche proposte dalla squadra: '+who.map(m=>m.label).join(' + ')+'. La spiegazione è nella scheda “Collaborazione”.',files:r.files,collab:true,base:Object.fromEntries(r.files.filter(f=>Object.hasOwn(base,f.name)).map(f=>[f.name,base[f.name]]))});
note('Attività AI','Collaborazione conclusa'+(r.files.length||r.folders.length?': c’è una proposta da approvare.':'.'))}
catch(e){add({kind:'error',text:e.cancelled||ctl.signal.aborted?'Collaborazione fermata. Nessun file è stato modificato.':'Collaborazione non riuscita: '+e.message})}
clearInterval(clock);running=null;release();if(isLeaving())return;S.chatRunning=false;persist();bottom()}
function interject(text){running.notes.push(clean(text));add({kind:'user',text:clean(text),phase:'Intervento'})}
// "Chiedi all'AI": alla squadra se la collaborazione è accesa, altrimenti come sempre.
const ask=goal=>S.collab.on?start(goal):ai(goal);
const status=()=>{if(!running)return '';const who=[...running.writing].map(([id,w])=>id+(w.n?' ('+w.n+' token)':'')).join(', ');return(running.finish?'Sto concludendo · ':'')+running.phase+(who?' · scrive '+who:'')+' · '+Math.round((Date.now()-running.started)/1000)+' s'};
function paintStatus(){const s=document.getElementById('collabstatus');if(s)s.textContent=status()}
const field=el('textarea','');field.id='collabin';field.rows=2;field.ariaLabel='Messaggio alla squadra';
const submit=()=>{const v=field.value.trim();if(!v)return field.focus();field.value='';running?interject(v):start(v)};
field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit()}};
function bubble(m){if(m.kind==='phase')return el('b',m.text,null,'phase');
if(m.kind==='info'||m.kind==='error')return el('small',m.text,null,m.kind==='error'?'del':'');
const b=el('div','',null,'bubble '+m.kind);b.append(el('small',m.kind==='user'?(m.phase?'Tu (intervento)':'Tu'):m.kind==='final'?'Risposta della squadra':m.who+(m.to?' → '+m.to:'')+' · '+m.phase),el('pre',m.text));return b}
function draw(o){const focused=document.activeElement===field;
const toggle=el('button',S.collab.on?'Collabora: acceso':'Collabora: spento',()=>{S.collab.on=!S.collab.on;save()},S.collab.on?'on':'');
o.append(row(el('button','Squadra',teamDialog),el('button','Lavagna a blocchi',openBoard),toggle,el('button',big?'Riduci':'Ingrandisci',()=>{big=!big;bottom()}),
...(S.chat.length&&!running?[el('button','Cancella chat',()=>confirmBox('Cancellare la chat di collaborazione di questo progetto?',()=>{S.chat=[];persist();bottom()}))]:[])),
el('small',S.collab.team.members.length?names().join(' · ')+' · massimo '+S.collab.team.rounds+' giri':'Scegli la squadra: da 2 a 5 modelli che lavorano insieme a una sola risposta.'));
// Ogni richiesta: la domanda, la discussione (che si può chiudere) e la risposta.
let discussion=null;const last=S.chat.findLastIndex(m=>m.kind==='user'&&!m.phase);
S.chat.forEach((m,i)=>{if(m.kind==='user'&&!m.phase){discussion=null;return o.append(bubble(m))}
if(m.kind==='final'){discussion=null;return o.append(bubble(m))}
if(!discussion){discussion=el('details','');discussion.open=i>last&&open;const now=i>last;const d=discussion;d.append(el('summary','Discussione',()=>{if(now)open=!d.open}));o.append(discussion)}discussion.append(bubble(m))});
if(running){const s=el('pre',status());s.id='collabstatus';
if(running.question)o.append(el('p','Il coordinatore non risponde. Chi scrive la risposta finale?',null,'tag warn'),row(...running.question.alive.map(m=>el('button',m.id+' · '+m.label,()=>running.question.answer(m))),el('button','Nessuno: fermati',()=>running.question.answer(null))));
o.append(s,row(el('button','Concludi ora',()=>{running.finish=true;paintStatus()}),el('button','Ferma tutto',()=>claimAbort())))}
else if(pending()?.collab)o.append(...proposalNodes());
field.placeholder=running?'Intervieni nella discussione (Invio)':'Scrivi la richiesta per la squadra (Invio)';
o.append(field,row(el('button',running?'Intervieni':'Invia alla squadra',submit,'p')));
if(focused)setTimeout(()=>field.focus(),0)}
let claimAbort=()=>{};
// Una discussione rimasta a metà (LIME chiuso o ricaricato) viene segnalata.
function interrupted(){S.chat??=[];if(S.chatRunning&&!running){S.chatRunning=false;add({kind:'info',text:'La discussione è stata interrotta: LIME è stato chiuso o ricaricato.'})}}
function startCollab(cancel){claimAbort=cancel;
// Trascinando il bordo del pannello si torna alla misura scelta a mano.
$('grip').addEventListener('pointerdown',()=>{if(big){big=false;bottom()}});$('bcollab').onclick=()=>{S.collab.on=!S.collab.on;save();if(S.collab.on){show();if(S.collab.team.members.length<2)teamDialog()}};
on('panel:extra',o=>{if(S.set.noBot)big=false; // chiuso con la freccia: si riapre alla misura normale
$('bot').classList.toggle('big',big&&ui.tab==='Collaborazione');if(ui.tab==='Collaborazione')draw(o)});on('project:switched',()=>{open=true;interrupted()});paintToggle();interrupted()}
export {startCollab,ask,start,add,show};
