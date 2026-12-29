// Il pannello Git nella barra laterale e i comandi "git ..." del terminale.
import {S,ui,persist} from '../core/state.js';
import {el,row,modal,close,confirmBox} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {diff} from '../ai/diff-manager.js';
import {on,emit,side} from '../core/event-bus.js';
import * as git from './repo.js';
import * as hub from './github.js';
import {drawGitHub} from './github-view.js';
let info=null,owner='',problem='',message='',timer=0,seq=0;
const short=o=>o.slice(0,7),SIGN={nuovo:'+',modificato:'~',eliminato:'−'};
async function refresh(){if(!S.git){info=null;return}const id=S.project.id,n=++seq;
try{const s=await git.status();if(id!==S.project.id||n!==seq)return;info=s;owner=id;problem=''}catch(e){if(n!==seq)return;info=null;problem=e.message}
if(ui.view==='Git')side()}
const later=()=>{clearTimeout(timer);if(S.git&&ui.view==='Git')timer=setTimeout(refresh,400)};
const act=async(promise,done)=>{try{const r=await promise;done?.(r)}catch(e){emit('notice','Git: '+e.message);ui.tab='Console';emit('panel')}await refresh();side()};

function showDiff(title,files){const box=el('div','');box.style.cssText='max-height:60vh;overflow:auto';
for(const f of files){box.append(el('b',SIGN[f.state]+' '+f.name+' ('+f.state+')'));for(const[s,l]of diff(f.before,f.after))box.append(el('pre',s+' '+l,null,s==='+'?'add':s==='-'?'del':''))}
if(!files.length)box.append(el('p','Nessuna differenza.'));modal(el('p',title),box,el('button','Chiudi',close))}
function askName(then){if(S.gitUser)return then();const n=el('input',''),m=el('input','');n.placeholder='Il tuo nome';n.ariaLabel='Nome';m.placeholder='Email (facoltativa)';m.ariaLabel='Email';
modal(el('p','Che nome scrivo nei commit?'),n,m,row(el('button','Annulla',close),el('button','Continua',()=>{if(!n.value.trim())return n.focus();S.gitUser={name:n.value.trim().replace(/[<>\n]/g,''),email:m.value.trim().replace(/[<>\s]/g,'')};persist();close();then()},'p')));n.focus()}
const doCommit=()=>{if(!message.trim()&&info?.merging)message='Merge del branch '+info.merging.name;askName(()=>act(git.commit(message),()=>message=''))};
function newBranch(){const i=el('input','');i.placeholder='nome-branch';i.ariaLabel='Nome del branch';const go=()=>{if(!i.value.trim())return i.focus();close();act(git.createBranch(i.value))};
i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};modal(el('p','Nuovo branch da '+info.branch),i,row(el('button','Annulla',close),el('button','Crea branch',go,'p')));i.focus()}
const merged=r=>emit('notice',{aggiornato:'Git: è già tutto aggiornato.','avanti veloce':'Git: merge completato (avanti veloce).',unito:'Git: merge completato.',conflitti:'Git: conflitti in '+(r.conflicts||[]).join(', ')+'. Correggi le righe tra <<<<<<< e >>>>>>>, poi fai il commit.'}[r.result]);
function branches(){const others=info.branches.filter(b=>b!==info.branch);modal(el('p','Branch (in uso: '+info.branch+')'),...others.map(b=>row(el('span',b),
el('button','Passa',()=>{close();act(git.checkout(b))}),el('button','Unisci in '+info.branch,()=>{close();askName(()=>act(git.merge(b),merged))}),el('button','Elimina',()=>confirmBox('Eliminare il branch “'+b+'”?',()=>act(git.deleteBranch(b)))))),
...(others.length?[]:[el('small','Non ci sono altri branch.')]),row(el('button','Chiudi',close),el('button','Nuovo branch',newBranch,'p')))}

function draw(p){if(!S.git){p.append(el('small','Git tiene la storia del progetto: salvi dei commit, provi idee su un branch e le unisci. Resta in questo browser, non va su GitHub.'),el('button','Inizializza Git',()=>askName(()=>act(git.init())),'p'));drawGitHub(p,{remote:null},S.project.name,act,merged);return}
if(!info||owner!==S.project.id){p.append(el('small',problem?'Git: '+problem:'Carico Git…'));if(problem)p.append(el('button','Riprova',()=>{problem='';refresh();side()}));else refresh();return}
if(info.lost){p.append(el('small','La cronologia Git di questo progetto non è più nel browser.'),el('button','Inizializza di nuovo',()=>act(git.init()),'p'));return}
p.append(el('button','Branch: '+info.branch,branches));
if(info.merging)p.append(el('small','Merge di '+info.merging.name+' in corso. Conflitti: '+info.merging.conflicts.join(', ')),el('button','Annulla merge',()=>confirmBox('Annullare il merge e tornare all’ultimo commit?',()=>act(git.abortMerge()))));
const i=el('input','');i.placeholder='Messaggio del commit';i.ariaLabel='Messaggio del commit';i.value=message;i.oninput=()=>message=i.value;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();doCommit()}};
const picked=info.staged.length;p.append(i,el('button',info.merging||!picked?'Commit (tutto)':'Commit ('+picked+' file)',doCommit,'p'),el('small',info.changes.length?'Modifiche ('+info.changes.length+'): spunta per aggiungere':'Nessuna modifica'));
if(info.changes.length>1)p.append(el('button',picked===info.changes.length?'Togli tutto':'Aggiungi tutto',()=>act(git.stage(['.'],picked!==info.changes.length))));
for(const f of info.changes){const box=el('input','');box.type='checkbox';box.checked=info.staged.includes(f.name);box.ariaLabel='Aggiungi '+f.name;box.onchange=()=>act(git.stage([f.name],box.checked));
const line=row(el('button',SIGN[f.state]+' '+f.name,()=>showDiff('Differenze di '+f.name,[{...f,after:S.files[f.name]??''}])),el('button','↶',()=>confirmBox('Annullare le modifiche a '+f.name+'?',()=>act(git.discard(f.name)))));line.prepend(box);line.className='row pick';p.append(line)}
drawGitHub(p,info,S.project.name,act,merged);
p.append(el('small','Cronologia'));for(const c of info.log)p.append(el('button',short(c.oid)+' '+c.message.split('\n')[0],async()=>{try{showDiff(short(c.oid)+' · '+c.author+' · '+new Date(c.time).toLocaleString('it')+' · '+c.message,await git.commitChanges(c.oid))}catch(e){emit('notice','Git: '+e.message)}}))}

const GIT_HELP='git init | status | add FILE o . | reset FILE o . | commit -m "messaggio" | log | branch [NOME] | checkout NOME | merge NOME | push | pull | remote';
async function gitCommand(args){const say=m=>note('Terminale',m),[c,...a]=args,x=a.join(' ');
try{if(c==='init'){if(S.git)return say('Git è già attivo.');await git.init();say('Repository creato.')}
else if(!S.git)say('Git non è attivo: scrivi git init.')
else if(c==='status'){const s=await git.status();if(s.lost)return say('Cronologia non trovata.');say('Branch '+s.branch+(s.merging?' (merge in corso)':'')+'\n'+(s.changes.map(f=>(s.staged.includes(f.name)?'[aggiunto] ':'')+f.state+': '+f.name).join('\n')||'Nessuna modifica.')+(s.remote?'\nDa inviare: '+s.ahead:''))}
else if(c==='add'&&x){const n=await git.stage(x==='.'?['.']:a);say('Aggiunti: '+(n.join(', ')||'nessuno'))}
else if(c==='reset'&&x){await git.stage(x==='.'?['.']:a,false);say('Tolti dal prossimo commit.')}
else if(c==='push'){const r=await hub.push();say(r.sent?'Inviati '+r.sent+' commit.':'GitHub è già aggiornato.')}
else if(c==='pull'){const r=await hub.pull();say('Pull: '+r.result+(r.conflicts?.length?' in '+r.conflicts.join(', '):''))}
else if(c==='remote'){const s=await git.status();say(s.remote?s.remote.url:'Nessun repository GitHub collegato.')}
else if(c==='log'){const s=await git.status();say((s.log||[]).map(l=>short(l.oid)+' '+l.message.split('\n')[0]+' ('+l.author+')').join('\n')||'Nessun commit.')}
else if(c==='branch'){if(x){await git.createBranch(x);say('Ora sei sul branch '+x.trim())}else{const s=await git.status();say(s.branches.map(b=>(b===s.branch?'* ':'  ')+b).join('\n'))}}
else if(c==='checkout'&&x){await git.checkout(x);say('Ora sei sul branch '+x)}
else if(c==='commit'){const m=x.match(/^-m\s+(.+)$/)?.[1].replace(/^(["'])(.*)\1$/,'$2');if(!m)return say('Usa: git commit -m "messaggio"');const oid=await git.commit(m);say('Commit '+short(oid))}
else if(c==='merge'&&x){const r=await git.merge(x);say('Merge: '+r.result+(r.conflicts?.length?' in '+r.conflicts.join(', '):''))}
else say(GIT_HELP)}catch(e){say('Git: '+e.message)}
refresh()}
const openGit=()=>{ui.view='Git';document.querySelector('aside').hidden=false;side();refresh()};
on('editor:changed',later);on('file:saved',later);on('render',later);on('git:changed',later);
on('project:switched',()=>{info=null;message='';problem=''});
const quick=name=>async()=>{openGit();await gitCommand([name]);ui.tab='Terminale';emit('panel')};
export {draw as drawGit,refresh,gitCommand,openGit,quick};
