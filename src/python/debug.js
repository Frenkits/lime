// La scheda Debug e i comandi: avvia, continua, passi, variabili, call stack e watch.
import {S,ui,out,persist} from '../core/state.js';
import {$,el,row} from '../ui/components.js';
import {on,emit,bottom} from '../core/event-bus.js';
import {openFile} from '../editor/tabs.js';
import {showLine} from '../editor/monaco.js';
import {register} from '../ui/palette.js';
import {runPython} from './run.js';
import {cfg,lines,toggle,current,setCurrent} from './breakpoints.js';
let live=null,draft='',before=null;
// Durante la pausa il pannello si alza, per leggere le variabili. Se lo ridimensioni tu, resta come lo metti.
const TALL='46vh';
function grow(){const r=document.documentElement.style;if(before===null&&$('bot').offsetHeight<innerHeight*.4){before=r.getPropertyValue('--bh');r.setProperty('--bh',TALL)}}
function shrink(){const r=document.documentElement.style;if(before!==null&&r.getPropertyValue('--bh')===TALL)r.setProperty('--bh',before);before=null}
const opened=new Set();
const config=()=>({bp:Object.fromEntries(Object.entries(cfg().bp).filter(([n])=>Object.hasOwn(S.files,n))),watch:cfg().watch,uncaught:cfg().uncaught,all:cfg().all});
const redraw=()=>{if(ui.tab==='Debug')bottom()};
function show(){ui.tab='Debug';S.set.noBot=false;persist();bottom()}
function goTo(f){if(!Object.hasOwn(S.files,f.f))return;if(S.active!==f.f)openFile(f.f);showLine(f.line)}
function start(){const n=S.active;if(!n.endsWith('.py')||!Object.hasOwn(S.files,n))return emit('notice','Il debugger funziona con i file Python: apri un file .py.');
let mine;const session={files:{...S.files},state:null,send:null,config,
paused(state,send){if(live!==mine)return;mine.state=state;mine.send=send;const f=state.stack[state.i]||state.stack[0];
show();grow();goTo(f);setCurrent({file:f.f,line:f.line})},
end(){if(live!==mine)return;live=null;shrink();setCurrent(null);redraw()}};
out.frame?.limeStop?.();mine=live=session;
runPython(n,{debug:session});show()}
// Un comando vale solo se il programma è in pausa.
function command(order){if(!live?.state)return;const {send}=live;
if(order.do!=='frame'&&order.do!=='refresh'){live.state=null;setCurrent(null)}
send({...order,cfg:config()});redraw()}
const step=name=>()=>command({do:name});
const stop=()=>out.frame?.limeStop?.();
function change(){persist();live?.state?command({do:'refresh'}):redraw()}
function variable(v,key){if(v.e)return el('pre',v.n+' → '+v.e,null,'del');
const text=v.n+' = '+v.v+'  ('+v.t+')';if(!v.k)return el('pre',text);
const d=el('details',''),s=el('summary',text);d.open=opened.has(key);
// Si ricorda cosa hai aperto, così resta aperto al passo successivo.
s.onclick=()=>d.open?opened.delete(key):opened.add(key);
d.append(s,...v.k.map(x=>variable(x,key+'/'+x.n)));return d}
function column(title,...items){const c=el('div','',null,'dbg-col');c.append(el('b',title),...items);return c}
function watchColumn(values){const i=el('input','');i.placeholder='es. totale * 2';i.ariaLabel='Nuova espressione da controllare';i.value=draft;i.oninput=()=>draft=i.value;
const add=()=>{const x=draft.trim();if(!x)return;draft='';if(!cfg().watch.includes(x))cfg().watch.push(x);change()};i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}};
const items=cfg().watch.map((x,n)=>{const v=values?.find(w=>w.n===x.slice(0,80));
const r=row(v?variable(v,'watch/'+x):el('pre',x),el('button','×',()=>{cfg().watch.splice(n,1);change()}));r.lastChild.ariaLabel='Togli '+x;return r});
const c=column('Watch',...items,i,el('button','Aggiungi',add));c.title='Le espressioni vengono calcolate a ogni pausa: una che modifica i dati li modifica davvero.';return c}
function options(){const box=el('div','',null,'dbg-opts');
for(const[key,label]of[['uncaught','Fermati sugli errori non gestiti'],['all','Fermati anche sugli errori gestiti']]){const l=el('label',''),i=el('input','');i.type='checkbox';i.checked=cfg()[key];i.onchange=()=>{cfg()[key]=i.checked;change()};l.append(i,document.createTextNode(' '+label));box.append(l)}
return box}
function draw(o){if(ui.tab!=='Debug')return;const s=live?.state;
const bar=el('div','',null,'dbg-bar');
if(s){const b=(label,name,key,cls)=>{const x=el('button',label,step(name),cls);x.title=key;return x};
if(s.after)bar.append(el('button','Termina',step('continue'),'p'));
else bar.append(b('Continua','continue','F5','p'),b('Step Over','over','F10'),b('Step Into','into','F11'),b('Step Out','out','Shift+F11'),el('button','Ferma',stop));
}else if(live)bar.append(el('span','In esecuzione: aspetto il prossimo breakpoint…'),el('button','Ferma',stop));
else bar.append(el('button','Avvia debug',start,'p'));
o.append(bar);
if(s){const why=el('p',s.why,null,s.why.startsWith('Errore')?'tag bad':'tag');o.append(why);
const f=s.stack[s.i];if(live.files[f.f]!==S.files[f.f])o.append(el('p','Hai modificato '+f.f+' dopo l’avvio: le righe mostrate si riferiscono alla versione in esecuzione.',null,'tag warn'));
const grid=el('div','',null,'dbg-grid');
grid.append(column('Call stack',...s.stack.map((x,n)=>el('button',(x.name==='<module>'?'programma':x.name)+' — '+x.f+':'+x.line,()=>{goTo(x);setCurrent({file:x.f,line:x.line});command({do:'frame',i:n})},n===s.i?'on':''))),
column('Variabili',...(s.locals.length?s.locals.map(v=>variable(v,'local/'+v.n)):[el('small','Nessuna variabile ancora.')]),
...(s.globals.length?[el('b','Globali'),...s.globals.map(v=>variable(v,'global/'+v.n))]:[])),
watchColumn(s.watch));
o.append(grid)}
else{const all=Object.entries(config().bp);const grid=el('div','',null,'dbg-grid');
grid.append(column('Breakpoint',...(all.length?all.flatMap(([n,l])=>l.map(line=>{const r=row(el('button',n+':'+line,()=>goTo({f:n,line})),el('button','×',()=>toggle(n,line)));r.lastChild.ariaLabel='Togli il breakpoint '+n+':'+line;return r})):[el('small','Clic a sinistra del numero di riga (o F9). Senza breakpoint il debug si ferma alla prima riga.')])),
watchColumn(null));o.append(grid)}
o.append(options());
if(live&&out.Console.length)o.append(el('small','Ultime righe della Console'),...out.Console.slice(-4).map(m=>el('pre',m)))}
function startDebug(){on('panel:extra',draw);
const button=$('bdebug'),shown=()=>button.hidden=!S.active.endsWith('.py');button.onclick=start;on('render',shown);shown();
on('debug:changed',redraw);
on('project:switched',()=>{opened.clear();draft='';current.at=null});
addEventListener('keydown',e=>{if($('dlg').open)return;const k=(e.shiftKey?'Shift+':'')+e.key,s=live?.state;
const run=s&&{'F5':step('continue'),'F10':step('over'),'F11':step('into'),'Shift+F11':step('out'),'Shift+F5':stop}[k]
||k==='F9'&&S.active.endsWith('.py')&&emit.bind(null,'debug:toggle');
if(run){e.preventDefault();e.stopPropagation();run()}},true);
register('Debug','Avvia debug Python',start);
register('Debug','Metti o togli breakpoint sulla riga (F9)',()=>emit('debug:toggle'));}
export {startDebug,start};
