import {S,persist,ui,out,loading} from './core/state.js';
import {stop,clearData} from './automation/execution-engine.js';
import {note} from './ui/notifications.js';
import {$} from './ui/components.js';
import {paint,scroll} from './editor/syntax.js';
import {drawEditor,newFile,save,exec,execFile} from './editor/editor.js';
import {drawSide} from './editor/explorer.js';
import {snapshot,archive} from './storage/snapshot-manager.js';
import {fire} from './automation/automation-engine.js';
import {drawPanel} from './ui/layout.js';
import {cancel} from './ai/ai-engine.js';
import {term} from './terminal/terminal.js';
import {on,emit,render,side} from './core/event-bus.js';
import {show,go,quick} from './command-center/dashboard.js';
import {palette,register} from './ui/palette.js';
import {setSample} from './ai/adapters/claude-page.js';
import {showAi,startAiUi} from './ui/ai-settings.js';
import {addProvider,testProvider,find} from './ai/core/provider-manager.js';
import {appMenu} from './ui/app-menu.js';
import {openFromPc} from './storage/from-pc.js';
import {openFolder,startLinked} from './storage/linked.js';
import {saveAll} from './storage/backup.js';
import {startKeep} from './storage/keep.js';
import {startFolder} from './storage/safe-folder.js';
import {startPython} from './python/live.js';
import {startDebug} from './python/debug.js';
import {startLocal} from './terminal/local.js';
import {startCollab,ask,add as addChat,show as showChat} from './collab/room.js';
import {openBoard,startBoard} from './collab/board-view.js';
import {toggleSide,startShell} from './ui/shell.js';
import {startPwa} from './core/pwa.js';
import {startMonaco,action} from './editor/monaco.js';
import './command-center/activity-manager.js';
import {startProjects,drawProjects,newProject,manage} from './storage/project-manager.js';
import {el,modal} from './ui/components.js';
import {openGit,quick as gitQuick} from './git/git-view.js';
import {setLimit} from './plugins/host.js';
import {openCenter} from './plugins/center.js';
on('render',drawEditor);on('render',drawProjects);on('stale',()=>{modal(el('p','LIME è stato usato in un’altra finestra. Ricarica per continuare qui con i dati aggiornati.'),el('button','Ricarica',()=>location.reload(),'p'));$('dlg').oncancel=e=>e.preventDefault()});on('side',drawSide);on('panel',drawPanel);
$('code').oninput=()=>{S.files[S.active]=$('code').value;paint();persist();emit('editor:changed',S.active)};$('code').onscroll=scroll;
// Editor semplice: per Python si rientra di quattro spazi, e Invio mantiene il rientro.
$('code').onkeydown=e=>{const t=e.target,py=S.active.endsWith('.py'),put=s=>{e.preventDefault();t.setRangeText(s,t.selectionStart,t.selectionEnd,'end');t.oninput()};
if(e.key==='Tab'&&!e.shiftKey)put(py?'    ':'  ');
else if(e.key==='Enter'&&py&&!e.isComposing){const line=t.value.slice(0,t.selectionStart).split('\n').at(-1);put('\n'+line.match(/^[ \t]*/)[0]+(/:\s*(#.*)?$/.test(line)?'    ':''))}};
onkeydown=e=>{if(!(e.ctrlKey||e.metaKey))return;const k=e.key.toLowerCase();if(k==='p'&&e.shiftKey){e.preventDefault();palette()}if(k==='k'){e.preventDefault();palette()}if(k==='s'){e.preventDefault();save()}};
// Freccia su e giù richiamano i comandi già scritti.
let past=[],at=0;try{past=JSON.parse(sessionStorage.getItem('lime-cli'))||[]}catch{}at=past.length;
$('cli').onkeydown=e=>{const i=e.target;if(e.key==='Enter'){e.preventDefault();const v=i.value;if(v.trim()){if(past.at(-1)!==v)past.push(v);past=past.slice(-50);try{sessionStorage.setItem('lime-cli',JSON.stringify(past))}catch{}}at=past.length;term(v);i.value=''}
else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();at=Math.max(0,Math.min(past.length,at+(e.key==='ArrowUp'?-1:1)));i.value=past[at]??''}};$('bsave').onclick=save;$('brun').onclick=exec;
const halt=()=>{if(!out.frame)return;stop();note('Console','Programma fermato.')};$('bstop').onclick=halt;on('run:changed',()=>{$('bstop').hidden=!out.frame});register('Esegui','Ferma il programma',halt);register('Esegui','Cancella i dati salvati dall’anteprima',clearData);$('bcmd').onclick=palette;
$('grip').onpointerdown=e=>{const g=e.target;g.setPointerCapture(e.pointerId);g.onpointermove=m=>document.documentElement.style.setProperty('--bh',Math.max(90,Math.min(innerHeight*.7,innerHeight-m.clientY))+'px');g.onpointerup=()=>g.onpointermove=null};
setInterval(()=>fire('timer',S.active),300000);
const theme=c=>()=>{S.set.accent=c;render()};
register('Vista','Apri Command Center',()=>show(true));register('Vista','Apri editor',()=>show(false));
register('File','Nuovo file',go(newFile));register('File','Salva',save,'Ctrl+S');
register('Esegui','Avvia il progetto',go(exec));register('Esegui','Esegui il file aperto',go(execFile));
register('Progetto','Crea snapshot',()=>{snapshot('Manuale');side()});
for(const[n,f]of quick().slice(1))register('Azioni',n,f);
register('Vista','Apri Automation Studio',go(()=>{ui.view='Automazioni';side()}));
register('Vista','Mostra o nascondi sidebar',()=>toggleSide());
register('Tema','Lime',theme('#B7FF35'));register('Tema','Verde secondario',theme('#80D923'));
for(const g of ['Trova e correggi tutti i bug','Spiega il file attivo','Genera i test','Crea README.md'])register('LIME AI',g,go(()=>ask(g)));
register('LIME AI','Lavagna delle AI a blocchi',openBoard);register('Progetto','Plugin Center',()=>openCenter());register('LIME AI','Collaborazione tra più AI',go(()=>{ui.tab='Collaborazione';bottom()}));
$('bcc').onclick=()=>show($('center').hidden);
register('Progetto','Nuovo progetto',newProject);register('Progetto','Apri dal PC',openFromPc);register('Progetto','Apri cartella del PC',openFolder);register('Progetto','Gestisci progetti',manage);register('Git','Apri pannello Git',go(openGit));register('Git','Push su GitHub',go(gitQuick('push')));register('Git','Pull da GitHub',go(gitQuick('pull')));register('Vista','Apri Architecture Map',go(()=>{ui.view='Architecture Map';toggleSide(true);side()}));register('Plugin','Gestisci plugin',go(()=>{ui.view='Plugin';toggleSide(true);side()}));
// Solo per i test: tempo massimo ridotto.
if(new URLSearchParams(location.search).has('fastplugin'))setLimit(2000);
// Tutto quello che legge i file parte solo quando ci sono.
function start(){startShell();startProjects();render();archive();emit('project:opened',S.project.name);$('bapp').onclick=appMenu;register('App','Impostazioni, esporta e aggiornamenti',appMenu);register('App','Salva una copia di tutto',saveAll);
startAiUi();
for(const[n,id,k]of[['Trova','actions.find','Ctrl+F'],['Sostituisci','editor.action.startFindReplaceAction','Ctrl+H'],['Formatta documento','editor.action.formatDocument','Shift+Alt+F'],['Vai al simbolo','editor.action.quickOutline','Ctrl+Shift+O'],['Vai alla riga','editor.action.gotoLine','Ctrl+G'],['Rinomina simbolo','editor.action.rename','F2']])register('Editor',n,go(action(id)),k);
startMonaco({save,palette});
window.claude?.use('sample').then(async s=>{if(!s)return;setSample(s);await testProvider((find('page')||addProvider('page')).id)});
register('AI','AI Providers',()=>showAi(true,'Provider'));register('AI','Modelli locali',()=>showAi(true,'Modelli locali'));register('AI','Agenti e routing',()=>showAi(true,'Agenti e routing'));register('AI','Consumi',()=>showAi(true,'Consumi'));
startPwa();startKeep();startFolder();startPython();startDebug();startLocal();startLinked();startCollab(cancel);startBoard({add:addChat,show:showChat});}
if(!loading)start();else{modal(el('p','Carico i tuoi file…'));$('dlg').oncancel=e=>e.preventDefault();
loading.then(()=>{$('dlg').oncancel=null;$('dlg').close();start()},()=>modal(el('p','Non riesco a leggere i tuoi file. Non ho modificato niente: chiudi le altre schede di LIME e ricarica.'),el('button','Ricarica',()=>location.reload(),'p')))}

export {theme};
