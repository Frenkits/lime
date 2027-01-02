import {S,ui,persist} from '../core/state.js';
import {el,row,modal,close,confirmBox} from '../ui/components.js';
import {openFile} from '../editor/tabs.js';
import {on,emit,side} from '../core/event-bus.js';
import {PERMISSIONS,RULES,parse,install,remove,run,stop,isRunning} from './host.js';
import {rollback,setRule,config,restoreConfig,ruleOf} from './registry.js';
import {EXAMPLES,STARTER} from './examples.js';
function create(){let n='mio-plugin.js',i=2;while(Object.hasOwn(S.files,n))n='mio-plugin-'+i++ +'.js';S.files[n]=STARTER;openFile(n);emit('file:created',n)}
const installable=()=>{try{return parse(S.files[S.active]??'')}catch{return null}};
function examples(){modal(el('p','Plugin di esempio'),...Object.entries(EXAMPLES).map(([n,code])=>row(el('button',n,()=>{close();install(code)}))),row(el('button','Chiudi',close)))}
const line=(tag,text)=>el(tag,text,null,'pl');
const when=t=>new Date(t).toLocaleString('it-IT');
const download=(name,text)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
function askRemove(id,x){const box=el('input','');box.type='checkbox';const label=el('label','');label.append(box,' Elimina anche i suoi dati');
modal(el('p','Rimuovere il plugin “'+x.name+'”?'),line('small','Se non spunti la casella, i dati restano da parte e puoi recuperarli reinstallandolo.'),label,
row(el('button','Annulla',close),el('button','Conferma',()=>{close();remove(id,{erase:box.checked})},'p')))}
function details(id){const x=S.plugins[id];if(!x)return close();
const file=el('input','');file.type='file';file.accept='.json';file.ariaLabel='Ripristina configurazione';
file.onchange=async()=>{const f=file.files[0];if(!f)return;let c;try{c=JSON.parse(await f.text())}catch{c=null}
confirmBox('Sostituire dati e permessi di “'+x.name+'” con quelli del file?',()=>{try{restoreConfig(id,c);emit('notice','Configurazione ripristinata.')}catch(e){emit('notice','Non ripristinata: '+e.message)}details(id)})};
const rules=x.permissions.map(q=>{const s=el('select','');s.ariaLabel='Permesso: '+PERMISSIONS[q].split(' (')[0];for(const[v,l]of Object.entries(RULES))s.append(new Option(l,v));
s.value=ruleOf(x,q);s.onchange=()=>setRule(id,q,s.value);const b=el('div','',null,'card');b.append(el('span','• '+PERMISSIONS[q]),...(x.reasons?.[q]?[line('small','Motivo dichiarato: '+x.reasons[q])]:[]),s);return b});
modal(el('p',x.name),line('small',x.description),line('small','Versione '+(x.version||'1.0.0')+' · Autore: '+(x.author||'non dichiarato')+' · '+(x.enabled?'Attivo':'Disattivato')+' · Dati salvati: '+JSON.stringify(x.data||{}).length+' byte'),
line('b','Permessi'),...(rules.length?rules:[line('small','Non chiede permessi.')]),
line('b','Versioni precedenti'),...(x.history?.length?x.history.map((h,i)=>row(el('span',h.version+' · sostituita il '+when(h.date)),el('button','Torna alla '+h.version,()=>confirmBox('Tornare alla versione '+h.version+'? I dati restano.',()=>{stop(id);rollback(id,i);details(id)})))):[line('small','Nessuna: si conservano le ultime 3 quando aggiorni.')]),
line('b','Attività recenti'),el('pre',(x.log||[]).map(l=>when(l.t)+'  '+l.text).join('\n')||'Ancora niente.',null,'bd-text'),
line('b','Configurazione'),row(el('button','Salva configurazione',()=>download(id.slice(2)+'.config.json',JSON.stringify(config(id),null,1)))),line('small','Ripristina da file'),file,
row(el('button','Chiudi',close)))}
function draw(p){const file=el('input','');file.type='file';file.accept='.js';file.ariaLabel='Importa plugin';file.onchange=async()=>{const f=file.files[0];if(f)install(await f.text())};
for(const[id,x]of Object.entries(S.plugins)){const box=el('div','',null,'card');
box.append(el('b',x.name),el('small',x.description),el('small','Versione '+(x.version||'1.0.0')+(x.author?' · '+x.author:'')),el('small',x.permissions.length?'Permessi: '+x.permissions.map(q=>PERMISSIONS[q].split(' (')[0]).join('; '):'Nessun permesso'));
if(isRunning(id))box.append(el('button','Ferma',()=>stop(id),'p'));else if(x.enabled)for(const c of x.commands)box.append(el('button','▶ '+c,()=>run(id,c),'p'));
box.append(row(el('button',x.enabled?'Attivo':'Disattivato',()=>{x.enabled=!x.enabled;if(!x.enabled)stop(id);persist();emit('plugins:changed')},x.enabled?'on':''),
el('button','Codice',()=>{const n=id.slice(2)+'.plugin.js';if(!Object.hasOwn(S.files,n))S.files[n]=x.code;openFile(n)}),
el('button','Dettagli',()=>details(id)),el('button','×',()=>askRemove(id,x))));p.append(box)}
if(!Object.keys(S.plugins).length)p.append(el('small','I plugin aggiungono comandi a LIME. Prova un esempio.'));
if(installable())p.append(el('button','Installa il file attivo',()=>install(S.files[S.active]),'p'));
p.append(el('button','Esempi',examples),el('button','Nuovo plugin',create),el('small','Importa un file .js'),file)}
on('plugins:changed',()=>{if(ui.view==='Plugin')side()});
export {draw as drawPlugins};
