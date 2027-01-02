// La scheda "Locale": il Terminale Locale dell'app desktop. Niente qui è collegato ad AI o automazioni. Un plugin può solo proporre un comando, confermato da una finestra di sistema.
import {ui} from '../core/state.js';
import {$,el,row} from '../ui/components.js';
import {on,bottom} from '../core/event-bus.js';
import {desktop} from '../core/hosted.js';
let info=null,box=null,message='',active=1,show='',tools=null;
const tabs=new Map();
const tab=n=>tabs.get(n)||tabs.set(n,{text:'',past:[],at:0,draft:'',cwd:''}).get(n);
const api=()=>desktop()?.terminal;
const busy=n=>info?.running.find(p=>p.tab===n);
const clean=text=>text.replace(/\u001b\][^\u0007]*(\u0007|\u001b\\)/g,'').replace(/\u001b\[[0-?]*[ -\/]*[@-~]/g,'').replace(/\u001b./g,'');
function write(n,data){const t=tab(n);
// Un "torna a capo" senza nuova riga (barre di avanzamento) sostituisce la riga.
t.text=(t.text+clean(data)).replace(/\r\n/g,'\n').replace(/[^\n]*\r(?!\n|$)/g,'').slice(-200000);
const out=box?.querySelector('.loc-out');
if(n===active&&out){const stick=out.scrollTop+out.clientHeight>=out.scrollHeight-30;out.textContent=t.text;if(stick)out.scrollTop=out.scrollHeight}}
const errorText=e=>String(e.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'');
async function call(work){message='';try{const r=await work();if(r&&'enabled'in r)info=r}catch(e){message=errorText(e)}draw()}
async function refresh(){info=await api().status();draw()}
async function submit(value){const n=active,t=tab(n),p=busy(n);
if(p){write(n,value+'\n');await api().input(p.id,value);return}
const command=value.trim();if(!command)return;if(t.past.at(-1)!==command)t.past.push(command);t.past=t.past.slice(-50);t.at=t.past.length;
if(command==='clear'||command==='cls'){t.text='';return draw()}
message='';try{const r=await api().run(n,command);if(r.cwd)t.cwd=r.cwd;
if(r.cancelled)write(n,'> '+command+'\nAnnullato: non è stato eseguito niente.\n');else write(n,'> '+command+'\n'+(r.id?'':'Cartella: '+r.cwd+'\n'))}
catch(e){write(n,'> '+command+'\n'+errorText(e)+'\n')}await refresh()}
// Un plugin propone: la conferma la chiede il sistema, e l'uscita resta qui (il plugin non la vede).
async function proposeLocal(name,command){if(!api())throw new Error('il Terminale Locale esiste solo nell’app desktop di LIME.');
info=await api().status();if(!info.enabled)throw new Error('il Terminale Locale è spento: accendilo dalla scheda Locale e riprova.');
let r;try{r=await api().propose(name,command)}catch(e){throw new Error(errorText(e))}
if(r.cancelled)return false;tab(r.tab).cwd=r.cwd;write(r.tab,'> '+command+'   (proposto dal plugin “'+name+'”)\n');active=r.tab;ui.tab='Locale';bottom();await refresh();return true}
function input(){const t=tab(active),p=busy(active),i=el('input','');i.className='loc-in';i.value=t.draft;i.autocomplete='off';i.spellcheck=false;
i.ariaLabel='Comando del terminale locale';i.placeholder=p?'Il programma è in esecuzione: scrivi la risposta e premi Invio':'Comando, es. npm install (Invio)';
i.oninput=()=>t.draft=i.value;
i.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const v=i.value;i.value=t.draft='';submit(v)}
else if(e.ctrlKey&&e.key.toLowerCase()==='c'&&busy(active)&&i.selectionStart===i.selectionEnd){e.preventDefault();api().stop(busy(active).id)}
else if((e.key==='ArrowUp'||e.key==='ArrowDown')&&t.past.length){e.preventDefault();t.at=Math.max(0,Math.min(t.past.length,t.at+(e.key==='ArrowUp'?-1:1)));i.value=t.draft=t.past[t.at]??''}};
return i}
function panel(){
if(!api())return[el('p','Il Terminale Locale esiste solo nell’app desktop di LIME.'),el('small','Il browser non può avviare programmi sul tuo computer. Qui puoi usare la scheda Terminale (Sandbox), che lavora solo sui file del progetto.')];
if(!info)return[el('small','Carico…')];
if(!info.enabled)return[el('p','Terminale Locale spento.'),el('small','Esegue comandi veri sul tuo computer (npm, pip, git…). Non è isolato come il terminale Sandbox. Ogni comando chiede conferma.'),el('button','Attiva il Terminale Locale',()=>call(()=>api().enable()),'p'),...(message?[el('small',message,null,'del')]:[])];
const t=tab(active),p=busy(active);
const head=el('div','',null,'loc-bar loc-head');head.append(el('b','LOCALE · comandi veri sul tuo computer'),el('span',t.cwd||info.folder,null,'loc-dir'),
el('button','Scegli cartella',()=>call(async()=>{const r=await api().folder();for(const x of tabs.values())x.cwd='';return r})),
el('button','Strumenti',async()=>{if(show==='tools'){show='';return draw()}show='tools';tools=null;draw();try{tools=await api().tools()}catch(e){message=errorText(e);show=''}draw()}),
el('button','Permessi ('+info.allowed.length+')',()=>{show=show==='allowed'?'':'allowed';draw()}),
el('button','Spegni',()=>call(()=>api().disable())));
const extra=[];
if(show==='tools')extra.push(...(tools?tools.map(x=>el('pre',x.version?'✓ '+x.name+': '+x.version:'✗ '+x.name+': non trovato. Installalo sul computer e riapri LIME.',null,x.version?'':'del')):[el('small','Controllo gli strumenti…')]));
if(show==='allowed')extra.push(...(info.allowed.length?info.allowed.map(a=>row(el('pre',a.command+'   —   '+a.cwd),el('button','Revoca',()=>call(()=>api().revoke(a.id))))):[el('small','Nessun comando consentito: ognuno chiede conferma.')]));
const numbers=[...new Set([1,active,...tabs.keys(),...info.running.map(x=>x.tab)])].sort((a,b)=>a-b);
const bar=el('div','',null,'loc-bar');bar.append(...numbers.map(n=>el('button','Terminale '+n+(busy(n)?' ●':''),()=>{active=n;draw(true)},n===active?'on':'')),el('button','+',()=>{let n=1;while(numbers.includes(n))n++;if(n<=20){tab(n);active=n;draw(true)}}));
bar.lastChild.ariaLabel='Nuovo terminale';
if(active>1&&!p){const x=el('button','Chiudi questo',()=>{tabs.delete(active);active=1;draw(true)});bar.append(x)}
const out=el('pre',t.text,null,'loc-out');
const line=el('div','',null,'loc-line');line.append(input(),...(p?[el('button','Ferma',()=>api().stop(p.id))]:[]));
const processes=info.running.length?[el('small','Processi attivi'),...info.running.map(x=>row(el('pre','● Terminale '+x.tab+': '+x.command),el('button','Ferma',()=>api().stop(x.id))))]:[];
return[head,...extra,bar,out,line,...(message?[el('small',message,null,'del')]:[]),...processes]}
// Acceso, il pannello si alza per vedere comandi e risposte; se lo ridimensioni tu, resta come lo metti.
let before=null;
function size(){const r=document.documentElement.style,want=ui.tab==='Locale'&&info?.enabled;
if(want&&before===null&&$('bot').offsetHeight<innerHeight*.4){before=r.getPropertyValue('--bh');r.setProperty('--bh','46vh')}
else if(!want&&before!==null){if(r.getPropertyValue('--bh')==='46vh')r.setProperty('--bh',before);before=null}}
function draw(focus){size();if(ui.tab!=='Locale'||!box?.isConnected)return;const had=focus||box.contains(document.activeElement);
box.replaceChildren(...panel());const out=box.querySelector('.loc-out');if(out)out.scrollTop=out.scrollHeight;if(had)box.querySelector('.loc-in')?.focus()}
function onEvent(e){if(e.type==='out')return write(e.tab,e.data);
if(e.type==='exit'){write(e.tab,(e.missing?'“'+e.missing+'” non è installato o non è nel PATH di questo computer.\n':'')+(e.error?'Non avviato: '+e.error+'\n':'[finito, codice '+(e.code??'—')+']\n'));refresh()}}
function startLocal(){api()?.listen(onEvent);
on('panel:extra',o=>{size();if(ui.tab!=='Locale')return;box??=el('div','',null,'loc');o.append(box);box.replaceChildren(...panel());if(api())refresh()})}
export {startLocal,proposeLocal};
