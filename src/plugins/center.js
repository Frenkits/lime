// Il Plugin Center: catalogo, plugin installati, permessi, attività, sviluppo e impostazioni in un'unica schermata.
import {S,persist} from '../core/state.js';
import {$,el,row,modal,close,confirmBox} from '../ui/components.js';
import {openFile} from '../editor/tabs.js';
import {on,emit} from '../core/event-bus.js';
import {redact} from '../ai/security/credentials.js';
import {KEY} from '../storage/backup.js';
import {install,remove,run,stop,restart,isRunning,reportNodes} from './host.js';
import {scan} from './scanner.js';
import {build as pack,myFingerprint} from './package.js';
import * as registry from './registry.js';
import {PERMISSIONS,RULES,CATEGORIES,parse} from './manifest.js';
import {CATALOG} from './catalog.js';
import {STARTER} from './examples.js';
const AREAS={explore:'Esplora',installed:'Installati',permissions:'Permessi',activity:'Attività',studio:'Developer Studio',settings:'Impostazioni'};
const line=(tag,text,cls)=>el(tag,text,null,cls||'pl');
const box=(cls,...c)=>{const d=el('div','',null,cls);d.append(...c);return d};
const short=p=>PERMISSIONS[p].split(' (')[0];
const when=t=>t?new Date(t).toLocaleString('it-IT'):'—';
const kb=code=>(new Blob([code]).size/1024).toFixed(1)+' KB';
const version=x=>x.version||'1.0.0';
const download=(name,text)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const shop=()=>CATALOG.map(x=>{const m=parse(x.code);return{...m,code:x.code,date:x.date,category:x.category||m.category,icon:x.icon||m.icon}});
// I plugin installati prima non hanno categoria e icona: se sono nel catalogo si prendono da lì.
const look=x=>{const s=shop().find(c=>c.code===x.code);return{category:s?.category||x.category||'Altro',icon:s?.icon||x.icon||[...x.name][0].toUpperCase()}};
const icon=t=>box('pc-icon',el('span',t));
function state(id){const x=S.plugins[id];if(isRunning(id))return'In esecuzione';if(!x.enabled)return'Disattivato';if(registry.missing(x).length)return'Mancano dipendenze';return x.stats?.lastError?'Con errori':'Attivo'}
const badge=t=>el('span',t,null,'pc-badge '+({'In esecuzione':'on',Attivo:'on',Disattivato:'off','Mancano dipendenze':'bad','Con errori':'bad'}[t]||''));
let root,main,area='explore',open=null;
const filter={explore:{text:'',category:'',sort:'name'},installed:{text:'',category:'',sort:'name',state:''}};
function select(label,options,value,change){const s=el('select','');s.ariaLabel=label;for(const[v,t]of options)s.append(new Option(t,v));s.value=value;s.onchange=()=>change(s.value);return s}
function create(){let n='mio-plugin.js',i=2;while(Object.hasOwn(S.files,n))n='mio-plugin-'+i++ +'.js';S.files[n]=STARTER;closeCenter();openFile(n);emit('file:created',n)}
function importer(){const f=el('input','');f.type='file';f.accept='.js,.limeplugin';f.ariaLabel='Importa un plugin';f.onchange=async()=>{const x=f.files[0];if(x)install(await x.text());f.value=''};return f}
function askRemove(id,x){const c=el('input','');c.type='checkbox';const label=el('label','');label.append(c,' Elimina anche i suoi dati');
modal(el('p','Rimuovere il plugin “'+x.name+'”?'),line('small','Se non spunti la casella, i dati restano da parte e puoi recuperarli reinstallandolo.'),label,
row(el('button','Annulla',close),el('button','Conferma',()=>{close();if(open===id)open=null;remove(id,{erase:c.checked})},'p')))}
const toggle=id=>{const x=S.plugins[id];x.enabled=!x.enabled;if(!x.enabled)stop(id);registry.log(x,x.enabled?'attivato':'disattivato');persist();emit('plugins:changed')};
// Quando un plugin parte si torna al lavoro: lì si vedono messaggi e modifiche proposte.
const start=(id,c)=>{closeCenter();run(id,c)};
const rule=(id,p)=>select('Permesso: '+short(p)+' · '+S.plugins[id].name,Object.entries(RULES),registry.ruleOf(S.plugins[id],p),v=>registry.setRule(id,p,v));
function controls(id){const x=S.plugins[id],out=[];
if(isRunning(id))out.push(el('button','Ferma',()=>stop(id),'p'),el('button','Riavvia',()=>restart(id)));else if(x.enabled)for(const c of x.commands)out.push(el('button','▶ '+c,()=>start(id,c),'p'));
out.push(el('button',x.enabled?'Disattiva':'Attiva',()=>toggle(id)),el('button','Rimuovi',()=>askRemove(id,x)));return box('pc-actions',...out)}
// --- Esplora ---
function entry(x){const id=registry.find(x).mine,mine=id&&S.plugins[id],update=mine&&registry.newer(x.version,version(mine));
return{id,mine,update,button:el('button',update?'Aggiorna':mine?'Installato ✓':'Installa',()=>install(x.code,{origin:'catalog'}),mine&&!update?'':'p')}}
function explore(){const f=filter.explore,list=el('div','',null,'pc-grid');
const paint=()=>{const found=shop().filter(x=>(!f.category||x.category===f.category)&&(x.name+' '+x.description).toLowerCase().includes(f.text.toLowerCase()))
.sort((a,b)=>f.sort==='name'?a.name.localeCompare(b.name,'it'):a.category.localeCompare(b.category,'it')||a.name.localeCompare(b.name,'it'));
list.replaceChildren(...found.map(x=>{const e=entry(x);if(e.mine&&!e.update)e.button.disabled=true;
return box('card pc-card',box('pc-head',icon(x.icon),box('',el('b',x.name),line('small',x.category+' · '+x.version))),line('small',x.description),
line('small',x.permissions.length?'Chiede: '+x.permissions.map(short).join('; '):'Non chiede permessi'),box('pc-actions',e.button,el('button','Scheda',()=>show('explore',x.name))))}));
if(!found.length)list.append(line('small','Nessun plugin con questi filtri.'))};
const search=el('input','');search.type='search';search.placeholder='Cerca nel catalogo';search.ariaLabel='Cerca nel catalogo';search.value=f.text;search.oninput=()=>{f.text=search.value;paint()};
paint();return[line('small','Catalogo incluso nell’app: non scarica niente da internet. Non ci sono ancora recensioni né un negozio online.'),
box('pc-filters',search,select('Categoria',[['','Tutte le categorie'],...CATEGORIES.filter(c=>shop().some(x=>x.category===c)).map(c=>[c,c])],f.category,v=>{f.category=v;paint()}),
select('Ordina',[['name','Per nome'],['category','Per categoria']],f.sort,v=>{f.sort=v;paint()})),list,line('b','Da un file del computer'),importer()]}
function catalogPage(name){const x=shop().find(c=>c.name===name);if(!x){open=null;return explore()}const e=entry(x);if(e.mine&&!e.update)e.button.disabled=true;
const code=el('pre',x.code,null,'bd-text pc-code');
return[el('button','← Catalogo',()=>show('explore')),box('pc-head',icon(x.icon),box('',el('h3',x.name),line('small',x.description))),
facts([['Autore',x.author||'non dichiarato'],['Versione',x.version],['Categoria',x.category],['Compatibilità','funzioni di LIME versione 1'],['Aggiornato il',new Date(x.date).toLocaleDateString('it-IT')],['Dimensione',kb(x.code)],['Dipendenze',x.requires.join(', ')||'nessuna'],['Novità',x.changelog||'—'],['Recensioni','non disponibili']]),
line('b','Permessi richiesti'),...(x.permissions.length?x.permissions.map(p=>line('span','• '+PERMISSIONS[p]+(x.reasons[p]?' — '+x.reasons[p]:''))):[line('small','Nessuno.')]),
box('pc-actions',e.button,...(e.mine?[el('button','Vai al plugin installato',()=>show('installed',e.id))]:[])),line('b','Codice'),code]}
const facts=pairs=>{const t=el('dl','',null,'pc-facts');for(const[k,v]of pairs)t.append(el('dt',k),el('dd',String(v)));return t};
// --- Installati ---
function installed(){const f=filter.installed,list=el('div','',null,'pc-grid');
const paint=()=>{const found=Object.entries(S.plugins).filter(([id,x])=>(!f.category||look(x).category===f.category)&&(!f.state||state(id)===f.state)&&(x.name+' '+x.description).toLowerCase().includes(f.text.toLowerCase()))
.sort(([a,x],[b,y])=>f.sort==='date'?(y.date||0)-(x.date||0):f.sort==='state'?state(a).localeCompare(state(b),'it'):x.name.localeCompare(y.name,'it'));
list.replaceChildren(...found.map(([id,x])=>box('card pc-card',box('pc-head',icon(look(x).icon),box('',el('b',x.name),line('small',look(x).category+' · '+version(x)))),badge(state(id)),line('small',x.description),
box('pc-actions',el('button','Dettagli',()=>show('installed',id))),controls(id))));
if(!found.length)list.append(line('small',Object.keys(S.plugins).length?'Nessun plugin con questi filtri.':'Non hai ancora plugin: guarda in Esplora.'))};
const search=el('input','');search.type='search';search.placeholder='Cerca tra i tuoi plugin';search.ariaLabel='Cerca tra i tuoi plugin';search.value=f.text;search.oninput=()=>{f.text=search.value;paint()};
paint();return[box('pc-filters',search,select('Stato',[['','Tutti gli stati'],...['Attivo','Disattivato','In esecuzione','Con errori','Mancano dipendenze'].map(s=>[s,s])],f.state,v=>{f.state=v;paint()}),
select('Categoria',[['','Tutte le categorie'],...CATEGORIES.map(c=>[c,c])],f.category,v=>{f.category=v;paint()}),select('Ordina',[['name','Per nome'],['date','Più recenti'],['state','Per stato']],f.sort,v=>{f.sort=v;paint()})),list]}
// L'esito resta aperto sulla pagina finché non si cambia plugin.
let analysed=null;
const safeName=x=>x.name.replace(/[^\p{L}\p{N}]+/gu,'-');
function security(id,x){const sign=el('input','');sign.type='checkbox';const label=el('label','');label.append(sign,' Firma con la mia chiave');
const origin=shop().some(c=>c.code===x.code)?'catalog':'file';
return[line('b','Sicurezza'),line('small',x.signer?'Firmato con la chiave '+x.signer.slice(0,16)+': si aggiorna solo con la stessa firma.':'Non firmato.'),
box('pc-actions',el('button','Analizza',()=>{analysed=id;draw()}),el('button','Esporta pacchetto',async()=>{try{download(safeName(x)+'-'+version(x)+'.limeplugin',await pack(x.code,{sign:sign.checked}))}catch(e){emit('notice','Pacchetto non creato: '+e.message)}}),label),
...(analysed===id?reportNodes(scan(x.code,{origin,installed:true,missing:registry.missing(x)})):[])]}
function detail(id){const x=S.plugins[id];if(!x){open=null;return installed()}
const file=el('input','');file.type='file';file.accept='.json';file.ariaLabel='Ripristina configurazione';
file.onchange=async()=>{const f=file.files[0];if(!f)return;let c;try{c=JSON.parse(await f.text())}catch{c=null}file.value='';
confirmBox('Sostituire dati e permessi di “'+x.name+'” con quelli del file?',()=>{try{registry.restoreConfig(id,c);emit('notice','Configurazione ripristinata.')}catch(e){emit('notice','Non ripristinata: '+e.message)}})};
const s=x.stats,lacking=registry.missing(x),update=shop().find(c=>registry.find(c).mine===id&&registry.newer(c.version,version(x)));
return[el('button','← Installati',()=>show('installed')),box('pc-head',icon(look(x).icon),box('',el('h3',x.name),line('small',x.description))),badge(state(id)),controls(id),
facts([['Autore',(x.author||'non dichiarato')+(x.author?' (non verificato)':'')],['Versione',version(x)],['Categoria',look(x).category],['Compatibilità','funzioni di LIME versione 1'],['Installato o aggiornato',when(x.date)],['Dimensione del codice',kb(x.code)],['Dati salvati',JSON.stringify(x.data||{}).length+' byte'],
['Dipendenze',(x.requires||[]).join(', ')||'nessuna'],...(lacking.length?[['Mancano',lacking.join(', ')]]:[]),['Comandi',x.commands.join(', ')],['Novità',x.changelog||'—']]),
...(update?[line('b','È disponibile la versione '+update.version),el('button','Vedi e aggiorna',()=>install(update.code,{origin:'catalog'}),'p')]:[]),
line('b','Permessi'),...(x.permissions.length?x.permissions.map(p=>box('card',line('span','• '+PERMISSIONS[p]),...(x.reasons?.[p]?[line('small','Motivo dichiarato: '+x.reasons[p])]:[]),rule(id,p))):[line('small','Non chiede permessi.')]),
...security(id,x),line('b','Prestazioni ed errori'),s?facts([['Avvii',s.runs],['Errori',s.errors],['Ultimo avvio pronto in',s.start+' ms'],['Ultimo lavoro',s.last+' ms'],['Lavoro medio',Math.round(s.total/s.runs)+' ms'],['Ultimo errore',s.lastError||'nessuno']]):line('small','Non è ancora stato avviato.'),
line('b','Versioni precedenti'),...(x.history?.length?x.history.map((h,i)=>row(el('span',h.version+' · sostituita il '+when(h.date)),el('button','Torna alla '+h.version,()=>confirmBox('Tornare alla versione '+h.version+'? I dati restano.',()=>{stop(id);registry.rollback(id,i)})))):[line('small','Nessuna: si conservano le ultime 3 quando aggiorni.')]),
line('b','Attività recenti'),el('pre',(x.log||[]).map(l=>when(l.t)+'  '+l.text).join('\n')||'Ancora niente.',null,'bd-text'),
line('b','Configurazione'),box('pc-actions',el('button','Salva configurazione',()=>download(id.slice(2)+'.config.json',JSON.stringify(registry.config(id),null,1))),el('button','Apri il codice',()=>{const n=id.slice(2)+'.plugin.js';if(!Object.hasOwn(S.files,n))S.files[n]=x.code;closeCenter();openFile(n)})),
line('small','Ripristina da file'),file]}
// --- Permessi, attività, sviluppo, impostazioni ---
function permissions(){const all=Object.entries(S.plugins);if(!all.length)return[line('small','Nessun plugin installato.')];
const table=el('table','',null,'pc-table'),head=el('tr','');head.append(el('th','Plugin'),...Object.keys(PERMISSIONS).map(p=>el('th',short(p))),el('th',''));table.append(head);
for(const[id,x]of all){const tr=el('tr','');tr.append(el('td',x.name),...Object.keys(PERMISSIONS).map(p=>{const td=el('td','');td.append(x.permissions.includes(p)?rule(id,p):el('span','non chiesto',null,'pc-dim'));return td}));
const td=el('td','');if(x.permissions.length)td.append(el('button','Revoca tutti',()=>x.permissions.forEach(p=>registry.setRule(id,p,'deny'))));tr.append(td);table.append(tr)}
return[line('small','Le scelte valgono subito. I plugin non possono cambiarle.'),box('pc-scroll',table),line('small','Internet, terminale, Git e appunti non sono disponibili ai plugin.')]}
const scrub=t=>redact(String(t)).replace(new RegExp(KEY.source,'g'),'***');
// Il rapporto non contiene codice, dati dei plugin, chiavi o token.
const report=()=>({limeDiagnostics:1,date:new Date().toISOString(),app:!!window.limeDesktop,plugins:Object.entries(S.plugins).map(([id,x])=>({name:x.name,version:version(x),author:x.author||'',state:state(id),permissions:x.rules||{},missing:registry.missing(x),
stats:x.stats?{...x.stats,lastError:scrub(x.stats.lastError)}:null,log:(x.log||[]).map(l=>({time:new Date(l.t).toISOString(),text:scrub(l.text)}))}))});
function activity(){const all=Object.entries(S.plugins),events=all.flatMap(([,x])=>(x.log||[]).map(l=>({...l,name:x.name}))).sort((a,b)=>b.t-a.t).slice(0,100);
const problems=all.flatMap(([,x])=>[...(x.stats?.lastError?[x.name+': ultimo errore — '+x.stats.lastError]:[]),...registry.missing(x).map(m=>x.name+': manca il plugin “'+m+'”')]);
const table=el('table','',null,'pc-table'),head=el('tr','');head.append(...['Plugin','Avvii','Errori','Pronto in','Ultimo lavoro'].map(t=>el('th',t)));table.append(head);
for(const[,x]of all){const s=x.stats,tr=el('tr','');tr.append(...[x.name,s?.runs??0,s?.errors??0,s?s.start+' ms':'—',s?s.last+' ms':'—'].map(t=>el('td',String(t))));table.append(tr)}
return[box('pc-actions',el('button','Esporta rapporto diagnostico',()=>download('lime-diagnostica-plugin.json',JSON.stringify(report(),null,1)),'p')),line('small','Il rapporto non contiene codice, dati, chiavi o token. La memoria usata da un singolo plugin non si può misurare.'),
line('b','Problemi'),...(problems.length?problems.map(p=>line('span','• '+p)):[line('small','Nessun problema rilevato.')]),line('b','Tempi'),all.length?box('pc-scroll',table):line('small','Nessun plugin installato.'),
line('b','Attività recenti'),el('pre',events.map(l=>when(l.t)+'  '+l.name+': '+l.text).join('\n')||'Ancora niente.',null,'bd-text')]}
function studio(){return[line('small','Per ora puoi creare un plugin da un modello, scriverlo nell’editor e installarlo dalla scheda Plugin con “Installa il file attivo”. L’ambiente di sviluppo completo (modelli, prova, validazione, esportazione, documentazione) arriva con il blocco D.'),
box('pc-actions',el('button','Nuovo plugin',create,'p')),line('b','Installa da un file'),importer(),line('b','Funzioni disponibili ai plugin'),
el('pre','lime.command(nome, funzione)\nlime.files.list() / read(nome) / write(nome, testo)\nlime.editor.active()\nlime.ui.log(testo) / notify(testo) / ask(domanda)\nlime.ai.ask(testo)\nlime.storage.get(chiave) / set(chiave, valore)',null,'bd-text')]}
function mine(){const s=line('small','…');myFingerprint().then(f=>s.textContent=f?'Impronta: '+f.slice(0,16)+'. Sta solo in questo computer: se cancelli i dati di LIME la perdi.':'Non ancora creata: nasce la prima volta che esporti un pacchetto firmato.').catch(()=>s.textContent='Non disponibile.');return s}
function settings(){const trash=Object.keys(S.pluginTrash||{}).length;
return[line('b','Scelta di partenza per i nuovi plugin'),line('small','La puoi sempre cambiare quando installi.'),
...Object.keys(PERMISSIONS).map(p=>box('pc-setting',el('span',short(p)),select('Di partenza: '+short(p),Object.entries(RULES),registry.defaultRule(p),v=>registry.settings({defaults:{...S.pluginSettings.defaults,[p]:v}})))),
line('b','Tempo massimo'),box('pc-setting',el('span','Fermare un plugin che non risponde dopo'),select('Tempo massimo',[10,20,60,120].map(s=>[String(s),s+' secondi']),String(registry.seconds()),v=>registry.settings({seconds:+v}))),
line('b','La tua chiave di firma'),mine(),
line('b','Pulizia'),box('pc-actions',el('button','Svuota registro e tempi',()=>confirmBox('Cancellare il registro delle attività e i tempi di tutti i plugin?',registry.clearLogs)),
el('button','Elimina i dati dei plugin rimossi ('+trash+')',()=>confirmBox('Eliminare per sempre i dati lasciati da '+trash+' plugin rimossi?',registry.clearTrash)))]}
const PAGES={explore,installed,permissions,activity,studio,settings};
function draw(){if(!root||root.hidden)return;const y=main.scrollTop;
for(const b of root.querySelectorAll('.pc-nav button')){const on=b.dataset.area===area;b.classList.toggle('on',on);b.ariaCurrent=on?'page':null}
main.replaceChildren(line('h2',AREAS[area]),...(open&&area==='explore'?catalogPage(open):open&&area==='installed'?detail(open):PAGES[area]()));main.scrollTop=y}
function show(next,what=null){if(what!==open)analysed=null;area=next;open=what;draw();if(main)main.scrollTop=0}
function build(){root=el('div','');root.id='pcenter';root.role='dialog';root.ariaLabel='Plugin Center';root.hidden=true;
const nav=box('pc-nav',...Object.entries(AREAS).map(([k,t])=>{const b=el('button',t,()=>show(k));b.dataset.area=k;return b}));nav.role='navigation';
main=el('div','',null,'pc-main');root.append(box('pc-bar',el('b','Plugin Center'),el('button','Chiudi',closeCenter)),box('pc-body',nav,main));document.body.append(root);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!root.hidden&&!$('dlg').open)closeCenter()})}
function openCenter(next='explore',what=null){if(!root)build();root.hidden=false;show(next,what);root.querySelector('.pc-nav button.on')?.focus()}
function closeCenter(){if(root)root.hidden=true}
on('plugins:changed',draw);on('plugins:proposal',closeCenter);
export {openCenter,closeCenter,create,askRemove,report};
