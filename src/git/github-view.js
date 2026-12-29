// La parte GitHub del pannello Git.
import {el,row,modal,close,confirmBox} from '../ui/components.js';
import {lockSave,unlock,hasVault} from '../ai/security/credentials.js';
import {side,emit} from '../core/event-bus.js';
import * as hub from './github.js';
let working='';
const link=(text,url)=>{const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a};
const input=(label,type='text')=>{const i=el('input','');i.type=type;i.placeholder=label;i.ariaLabel=label;i.autocomplete='off';return i};
const status=()=>{const s=el('small','');s.role='status';return s};
function connectDialog(){const token=input('Token di GitHub','password'),pass=input('Passphrase per ricordarlo (facoltativa)','password'),msg=status();
const go=async()=>{msg.textContent='Controllo…';try{if(pass.value&&pass.value.length<8)throw new Error('la passphrase deve avere almeno 8 caratteri.');
const login=await hub.connect(token.value);if(pass.value){if(hasVault())await unlock(pass.value);await lockSave(pass.value)}close();emit('notice','GitHub collegato: '+login);side()}catch(e){msg.textContent=e.message}};
modal(el('p','Collega il tuo account GitHub'),el('small','1. Apri la pagina qui sotto, lascia spuntato “repo” e premi “Generate token”. 2. Copia il token e incollalo qui. Non darlo a nessuno e non scriverlo in chat.'),
link('Crea un token su GitHub','https://github.com/settings/tokens/new?scopes=repo,workflow&description=LIME'),token,pass,el('small','Senza passphrase il token si dimentica quando chiudi LIME.'),msg,row(el('button','Annulla',close),el('button','Collega',go,'p')));token.focus()}
function unlockDialog(){const pass=input('Passphrase','password'),msg=status();const go=async()=>{try{await unlock(pass.value);if(!hub.hasToken())throw new Error('nel salvataggio cifrato non c’è un token GitHub.');close();side()}catch(e){msg.textContent=e.message}};
modal(el('p','Sblocca il token salvato'),pass,msg,row(el('button','Annulla',close),el('button','Sblocca',go,'p')));pass.focus()}
function createDialog(projectName,act){const name=input('Nome del repository'),desc=input('Descrizione (facoltativa)'),vis=el('select',''),msg=status();vis.ariaLabel='Visibilità';vis.add(new Option('Privato: lo vedi solo tu','1'));vis.add(new Option('Pubblico: lo vedono tutti','0'));
let timer,n=0;const ok=el('button','Crea repository',()=>{const data={name:name.value,isPrivate:vis.value==='1',description:desc.value};close();busy('Creo il repository…',act,hub.createRepo(data),R=>emit('notice','Repository creato: '+R.owner+'/'+R.repo+'. Ora premi Push.'))},'p');
// Controllo del nome mentre scrivi, come su github.com.
const check=()=>{clearTimeout(timer);ok.disabled=true;const id=++n,clean=hub.cleanName(name.value),as=clean!==name.value.trim()?' Sarà creato come “'+clean+'”.':'';
if(!hub.validName(clean)){msg.textContent=name.value?'Nome non valido.':'';return}msg.textContent='Controllo…';
timer=setTimeout(async()=>{try{const free=await hub.available(clean);if(id!==n)return;msg.textContent=free?'✓ '+hub.account().login+'/'+clean+' è disponibile.'+as:'✗ Hai già un repository “'+clean+'”.';msg.className=free?'add':'del';ok.disabled=!free}catch(e){if(id===n)msg.textContent=e.message}},400)};
name.oninput=check;name.value=hub.cleanName(projectName).replace(/^-+|-+$/g,'');
modal(el('p','Nuovo repository su GitHub'),el('small','Proprietario: '+hub.account().login),name,msg,desc,vis,row(el('button','Annulla',close),ok));check();name.focus()}
function busy(label,act,promise,done){working=label;side();act(promise.finally(()=>working=''),done)}
function draw(p,info,project,act,merged){p.append(el('small','GitHub'));
if(working){p.append(el('small',working));return}
if(!hub.account()){p.append(el('button','Collega GitHub',connectDialog));if(hasVault())p.append(el('button','Sblocca token salvato',unlockDialog))}
const R=info.remote;
if(R){const a=link(R.owner+'/'+R.repo+(R.private?' (privato)':' (pubblico)'),R.url);p.append(a)}
if(!hub.account())return;
if(!R)p.append(el('button','Crea repository su GitHub',()=>createDialog(project,act),'p'));
else p.append(row(el('button','Push'+(info.ahead?' ('+info.ahead+')':''),()=>busy('Invio a GitHub…',act,hub.push(),x=>emit('notice',x.sent?'Push completato: '+x.sent+' commit sul branch '+x.branch+'.':'GitHub è già aggiornato.')),'p'),
el('button','Pull',()=>busy('Scarico da GitHub…',act,hub.pull(),merged))),el('button','Scollega il repository',()=>confirmBox('Scollegare questo progetto? Il repository su GitHub non viene eliminato.',()=>act(hub.unlink()))));
p.append(el('button','Esci da GitHub ('+hub.account().login+')',()=>confirmBox('Dimenticare il token in questa sessione?',()=>{hub.disconnect();side()})))}
export {draw as drawGitHub};
