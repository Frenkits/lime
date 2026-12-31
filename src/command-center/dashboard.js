import {S,persist,ui,out} from '../core/state.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {newFile} from '../editor/editor.js';
import {editAuto} from '../automation/workflow-builder.js';
import {pending} from '../ai/ai-engine.js';
import {ask} from '../collab/room.js';
import {on,bottom} from '../core/event-bus.js';
const count=e=>S.activity.filter(a=>a.e===e).length;
const last=(f,n=5)=>S.activity.filter(a=>f(a.e)).slice(0,n).map(a=>new Date(a.t).toLocaleTimeString('it')+' '+a.text);
const W={
project:['Progetto attivo',()=>[S.project.name+(Object.keys(S.projects).length?' (uno di '+(Object.keys(S.projects).length+1)+')':''),Object.keys(S.files).length+' file, aperti: '+(S.open.join(', ')||'nessuno'),...last(e=>e.startsWith('file'),3)]],
ai:['Attività AI',()=>[pending()?'1 proposta in attesa di approvazione':'Nessuna proposta in attesa',...last(e=>e.startsWith('ai'))]],
auto:['Automazioni',()=>[...S.autos.map(a=>a.name+': '+(a.on?'attiva':'in pausa')),...last(e=>e.startsWith('automation'))]],
system:['Sistema',()=>['File attivo: '+(S.active||'nessuno'),'Problemi in questa sessione: '+out.Problemi.length,'Snapshot: '+S.snaps.length]],
recent:['Attività recente',()=>last(()=>true,8)],
actions:['Azioni rapide',()=>[]],
stats:['Statistiche (ultimi 200 eventi)',()=>['Salvataggi: '+count('file:saved'),'Automazioni eseguite: '+count('automation:completed'),'Richieste AI: '+count('ai:started')]]};
const layout=()=>S.dash??=Object.keys(W).map(id=>({id,wide:false,hidden:false}));
const change=f=>{f();persist();draw()};
function draw(){const c=$('center');if(c.hidden)return;const d=layout();
c.replaceChildren(row(el('h2','Command Center'),el('button','Ripristina layout',()=>change(()=>delete S.dash)),el('button','Apri editor',()=>show(false),'p')),...d.map((w,i)=>{
const box=el('article','',null,'card'+(w.wide?' wide':''));if(w.hidden){box.className='card off';box.append(el('button','Mostra '+W[w.id][0],()=>change(()=>w.hidden=false)));return box}
const move=(a,b)=>change(()=>d.splice(b,0,...d.splice(a,1)));const up=el('button','↑',()=>move(i,i-1));up.disabled=!i;up.ariaLabel='Sposta prima';
box.draggable=true;box.ondragstart=e=>e.dataTransfer.setData('text',i);box.ondragover=e=>e.preventDefault();box.ondrop=e=>{e.preventDefault();const a=e.dataTransfer.getData('text');if(a!=='')move(+a,i)};
box.append(row(el('h3',W[w.id][0]),up,el('button',w.wide?'Stringi':'Allarga',()=>change(()=>w.wide=!w.wide)),el('button','Nascondi',()=>change(()=>w.hidden=true))),...W[w.id][1]().map(t=>el('pre',t)));
if(w.id==='actions')box.append(...quick().map(([n,f])=>el('button',n,f)));return box}))}
function show(v){$('aiview').hidden=true;$('center').hidden=!v;$('work').hidden=v;draw()}
const go=f=>()=>{show(false);f()};
const quick=()=>[['Nuovo file',go(newFile)],['Apri terminale',go(()=>{ui.tab='Terminale';bottom();$('cli').focus()})],['Avvia AI Agent',go(()=>{const i=el('input','');i.placeholder='Obiettivo';modal(i,el('button','Avvia',()=>{close();ask(i.value)},'p'))})],['Crea automazione',go(()=>editAuto(S.autos.length))]];
for(const e of ['project:updated','render','panel'])on(e,draw);

export {draw,count,last,W,layout,change,show,go,quick};
