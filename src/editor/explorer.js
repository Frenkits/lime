import {S,ui} from '../core/state.js';
import {$,el,row,modal,close,confirmBox} from '../ui/components.js';
import {openFile} from './tabs.js';
import {newFile,renameFile} from './editor.js';
import {reveal} from './monaco.js';
import {snapshot,filesOf} from '../storage/snapshot-manager.js';
import {TRIG,describe} from '../automation/config.js';
import {editAuto} from '../automation/workflow-builder.js';
import {runAuto,stopAuto,isRunning} from '../automation/automation-engine.js';
import {render,side,emit} from '../core/event-bus.js';
import {drawGit,refresh} from '../git/git-view.js';
import {drawPlugins} from '../plugins/plugin-view.js';
import {drawArchSide} from '../architecture/view.js';
import {closeDrawer,tip} from '../ui/shell.js';
let query='',typing=0;
const SHOWN=200;
function showRuns(){const box=el('div','');box.style.cssText='max-height:60vh;overflow:auto';
for(const r of S.runs){const d=el('details','');d.append(el('summary',new Date(r.t).toLocaleString('it')+' · '+r.name+' · '+r.status),...r.lines.map(l=>el('pre',l)));box.append(d)}
if(!S.runs.length)box.append(el('p','Ancora nessuna esecuzione.'));modal(el('p','Registro esecuzioni'),box,el('button','Chiudi',close))}
const NAV=[['Codice',[['Explorer','File del progetto'],['Cerca','Cerca testo in tutti i file']]],['Progetto',[['Git','Commit, branch e GitHub'],['Snapshot','Copie del progetto da ripristinare'],['Automazioni','Azioni eseguite da sole']]],['Strumenti',[['Architecture Map','Mappa del codice'],['Plugin','Comandi aggiuntivi'],['Stile','Colore, caratteri e opzioni dell’editor']]]];
function drawSide(){$('views').replaceChildren(...NAV.flatMap(([group,items])=>[el('small',group),...items.map(([v,help])=>tip(el('button',v,()=>{ui.view=v;side();if(v==='Git')refresh();if(v==='Architecture Map')closeDrawer()},(v===ui.view?'on':'')+(v==='Architecture Map'?' arch-nav':'')),help))]));
const p=$('side');p.replaceChildren();
if(ui.view==='Git')drawGit(p);if(ui.view==='Architecture Map')drawArchSide(p);if(ui.view==='Plugin')drawPlugins(p);
if(ui.view==='Explorer'){Object.keys(S.files).sort().forEach(n=>p.append(row(el('button',n,()=>openFile(n)),Object.assign(el('button','✎',()=>renameFile(n)),{title:'Rinomina',ariaLabel:'Rinomina '+n}),el('button','×',()=>confirmBox('Eliminare '+n+'?',()=>{snapshot('Prima di eliminare '+n);delete S.files[n];S.open=S.open.filter(x=>x!==n);if(S.active===n)S.active=S.open[0]||'';render()})))));p.append(el('button','Nuovo file',newFile,'p'))}
if(ui.view==='Cerca'){const i=el('input',''),r=el('div','');i.placeholder='Cerca nel progetto';i.value=query;const go=()=>{query=i.value;emit('search:changed',query);r.replaceChildren();const q=query.toLowerCase();if(!q)return;let total=0;
for(const[n,t]of Object.entries(S.files))t.split('\n').forEach((l,k)=>{if(!l.toLowerCase().includes(q))return;if(++total<=SHOWN)r.append(el('button',`${n}:${k+1} ${l.trim().slice(0,200)}`,()=>{openFile(n);reveal(k+1,1,l.length)}))});
if(!total)r.append(el('small','Nessun risultato.'));else if(total>SHOWN)r.prepend(el('small',SHOWN+' di '+total.toLocaleString('it-IT',{useGrouping:'always'})+' risultati: scrivi di più per restringere.'))};
// Si cerca un attimo dopo l'ultimo tasto.
i.oninput=()=>{clearTimeout(typing);typing=setTimeout(go,200)};go();p.append(i,r)}
if(ui.view==='Automazioni'){S.autos.forEach((a,i)=>{const box=el('div','',null,'card');box.append(el('b',a.name),el('small',TRIG[a.trigger]+', '+(a.ext||'tutti i file')+': '+describe(a.steps)),
row(el('button',a.on?'Attiva':'In pausa',()=>{a.on=!a.on;render()},a.on?'on':''),isRunning(a)?el('button','Ferma',()=>stopAuto(a),'p'):el('button','Avvia',async()=>{if(a.ext&&!S.active.endsWith(a.ext))return emit('notice','Apri un file '+a.ext+' per avviare “'+a.name+'”.');ui.tab='Console';emit('panel');await runAuto(a)})),
row(el('button','Modifica',()=>editAuto(i)),el('button','×',()=>confirmBox('Eliminare '+a.name+'?',()=>{S.autos.splice(i,1);render()}))));p.append(box)});
p.append(el('button','Nuova automazione',()=>editAuto(S.autos.length),'p'),el('button','Registro esecuzioni',showRuns))}
if(ui.view==='Snapshot'){p.append(el('button','Crea snapshot',()=>{snapshot('Manuale');render()},'p'));S.snaps.forEach(s=>p.append(el('button',`Ripristina: ${s.label}, ${s.time}`,()=>confirmBox('Sostituire i file attuali?',async()=>{const id=S.project.id,f=await filesOf(s);if(id!==S.project.id)return;if(!f)return emit('notice','Questo snapshot non si legge più: i tuoi file non sono stati toccati.');snapshot('Prima del ripristino');S.files={...f};S.open=S.open.filter(n=>n in f);S.active=S.open[0]||Object.keys(f)[0]||'';render()}))))}
if(ui.view==='Stile'){const c=el('input',''),n=el('input','');c.type='color';c.value=S.set.accent;n.type='number';n.min=11;n.max=24;n.value=S.set.size;c.onchange=()=>{S.set.accent=c.value;render()};n.onchange=()=>{S.set.size=Math.min(24,Math.max(11,+n.value||14));render()};const opt=(text,k)=>{const l=el('label',' '+text),b=el('input','');b.type='checkbox';b.checked=k==='minimap'?S.set[k]!==false:!!S.set[k];b.onchange=()=>{S.set[k]=b.checked;render()};l.prepend(b);return l};
p.append(el('small','Colore principale'),c,el('small','Dimensione del codice'),n,opt('Minimappa','minimap'),opt('Minimappa a blocchetti (invece delle lettere)','miniBlocks'),opt('A capo automatico','wrap'))}}

export {query,drawSide};
