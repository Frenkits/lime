// Developer Studio: creare un plugin, compilarne l'intestazione, controllarlo, provarlo su una copia ed esportarlo.
// Il codice si scrive nell'editor di LIME.
import {S} from '../core/state.js';
import {el,row} from '../ui/components.js';
import {openFile} from '../editor/tabs.js';
import {emit} from '../core/event-bus.js';
import {diffNodes} from '../ai/diff-manager.js';
import {parse,PERMISSIONS,CATEGORIES} from './manifest.js';
import {tryOut,install,stop,isRunning,reportNodes} from './host.js';
import {scan} from './scanner.js';
import {missing} from './registry.js';
import {build} from './package.js';
import {STARTER} from './examples.js';
import {SDK_TYPES} from './sdk-types.js';
const HEAD=/^\s*\/\*\s*lime-plugin\s*(\{[\s\S]*?\})\s*\*\//;
const line=(tag,text)=>el(tag,text,null,'pl');
const box=(cls,...c)=>{const d=el('div','',null,cls);d.append(...c);return d};
const short=p=>PERMISSIONS[p].split(' (')[0];
const header=h=>'/* lime-plugin '+JSON.stringify(h).replace(/\*\//g,'*\\/')+' */';
const model=(name,permissions,reasons,command,body)=>n=>header({name:n,version:'1.0.0',author:'',description:name,permissions,reasons,commands:[command]})+'\nlime.command('+JSON.stringify(command)+', async () => {\n'+body+'\n});\n';
const TEMPLATES={
'Saluto (domanda e messaggio)':n=>STARTER.replace('Il mio plugin',n.replace(/["\\]/g,'')),
'Vuoto':model('Cosa fa il plugin.',[],{},'Avvia',"  await lime.ui.log('Ciao dal plugin.');"),
'Legge i file':model('Legge i file del progetto.',['files:read'],{'files:read':'per contare i file'},'Avvia',"  const file = await lime.files.list();\n  await lime.ui.log('Il progetto ha ' + file.length + ' file.');"),
'Propone una modifica':model('Aggiunge un commento al file attivo.',['files:read','files:write'],{'files:read':'per leggere il file attivo','files:write':'per proporre la modifica'},'Avvia',"  const file = await lime.editor.active();\n  if (!file) return lime.ui.notify('Apri prima un file.');\n  await lime.files.write(file.name, '// Rivisto\\n' + file.text);"),
'Usa l’AI':model('Chiede al modello di riassumere il file attivo.',['files:read','ai'],{'files:read':'per leggere il file attivo','ai':'il file viene mandato al modello scelto'},'Avvia',"  const file = await lime.editor.active();\n  if (!file) return lime.ui.notify('Apri prima un file.');\n  await lime.ui.log(await lime.ai.ask('Riassumi questo file:\\n' + file.text));"),
'Propone un comando':model('Propone di controllare la versione di Node.',['terminal'],{terminal:'per controllare la versione di Node'},'Avvia',"  const avviato = await lime.terminal.propose('node --version');\n  await lime.ui.log(avviato ? 'Comando avviato: guarda la scheda Locale.' : 'Comando non eseguito.');")};
const DOCS=`INTESTAZIONE (in cima al file, è un JSON)
/* lime-plugin {"name":"Nome","version":"1.0.0","commands":["Avvia"]} */
  name        obbligatorio, massimo 40 caratteri
  commands    obbligatorio, da 1 a 10 nomi
  version     come 1.0.0          author, description, changelog
  category    una delle categorie  icon  uno o due caratteri
  permissions files:read, files:write, ai,
              terminal, clipboard, info, git:read
              (terminal e ai non si possono chiedere insieme)
  reasons     perché chiedi ogni permesso
  requires    altri plugin necessari, per esempio ["Conta righe>=1.0.0"]
  apiVersion  versione di queste funzioni: oggi è 1

FUNZIONI
  lime.command(nome, async () => {})     definisce un comando
  lime.files.list()                      nomi dei file            files:read
  lime.files.read(nome)                  contenuto                files:read
  lime.files.write(nome, testo)          PROPONE una modifica     files:write
  lime.editor.active()                   {name, text} o null      files:read
  lime.ui.log(testo) / notify(testo)     Console / avviso
  lime.ui.ask(domanda)                   risposta, o null
  lime.ai.ask(testo)                     massimo 5 per comando    ai
  lime.storage.get(chiave) / set(chiave, valore)   50 KB in tutto
  lime.terminal.propose(comando)         PROPONE un comando       terminal
                                         risponde true o false: l’uscita non la vedi
  lime.clipboard.write(testo)            copia negli appunti      clipboard
  lime.env.info()                        {project, os, lime, app} info
  lime.git.status() / log()              null se Git non c’è      git:read

LIMITI
  Niente internet, pagina, localStorage o chiavi.
  Il terminale esiste solo nell’app, acceso da te: ogni comando (una riga,
  massimo 300 caratteri, 3 per volta) lo confermi. Mai da un’automazione,
  che non può nemmeno cambiare gli appunti.
  Un comando che non risponde viene fermato. Massimo 100 KB di codice.`;
const download=(name,text,type)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const slug=n=>n.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'plugin';
const pluginFiles=()=>Object.keys(S.files).filter(n=>HEAD.test(S.files[n])).sort();
// Ciò che si sta facendo resta anche quando la pagina si ridisegna.
const state={file:'',draft:null,check:false,results:null,trying:false,error:''};
const choose=n=>{state.file=n;state.draft=null;state.check=false;state.results=null;state.error=''};
function field(label,value,change,area){const i=el(area?'textarea':'input','');i.value=value;i.ariaLabel=label;i.oninput=()=>change(i.value);return box('pc-field',el('span',label),i)}
const list=v=>v.split(',').map(s=>s.trim()).filter(Boolean);
function form(redraw){const code=S.files[state.file],found=code.match(HEAD);let h;try{h=JSON.parse(found[1])}catch{return[line('span','L’intestazione non è un JSON valido: correggila nell’editor.')]}
if(!state.draft||state.draft.source!==code){const d=h&&typeof h==='object'?h:{};state.draft={source:code,name:d.name??'',description:d.description??'',version:d.version??'1.0.0',author:d.author??'',category:d.category??'Altro',icon:d.icon??'',
commands:[].concat(d.commands??[]).join(', '),requires:[].concat(d.requires??[]).join(', '),changelog:d.changelog??'',permissions:new Set([].concat(d.permissions??[])),reasons:{...d.reasons},rest:d}}
const d=state.draft,set=k=>v=>d[k]=v;
const category=el('select','');category.ariaLabel='Categoria del plugin';for(const c of CATEGORIES)category.append(new Option(c,c));category.value=d.category;category.onchange=()=>d.category=category.value;
const perms=Object.keys(PERMISSIONS).map(p=>{const c=el('input','');c.type='checkbox';c.checked=d.permissions.has(p);const label=el('label','');label.append(c,' '+PERMISSIONS[p]);
const why=field('Motivo per “'+short(p)+'”',d.reasons[p]??'',v=>d.reasons[p]=v);why.hidden=!c.checked;c.onchange=()=>{c.checked?d.permissions.add(p):d.permissions.delete(p);why.hidden=!c.checked};return box('card',label,why)});
const save=()=>{const out={...d.rest};for(const k of['name','description','version','author','category','icon','changelog']){const v=String(d[k]).trim();v?out[k]=v:delete out[k]}
out.commands=list(d.commands);out.permissions=[...d.permissions];out.reasons=Object.fromEntries(out.permissions.map(p=>[p,(d.reasons[p]||'').trim()]).filter(([,v])=>v));if(!Object.keys(out.reasons).length)delete out.reasons;
const needs=list(d.requires);needs.length?out.requires=needs:delete out.requires;
const next=code.replace(HEAD,()=>header(out));try{parse(next)}catch(e){state.error='Non salvata: '+e.message;return redraw()}
S.files[state.file]=next;state.draft=null;state.error='';emit('render');emit('editor:changed');emit('notice','Intestazione salvata in '+state.file);redraw()};
return[box('pc-form',field('Nome',d.name,set('name')),field('Versione',d.version,set('version')),field('Autore',d.author,set('author')),box('pc-field',el('span','Categoria'),category),field('Icona (1 o 2 caratteri)',d.icon,set('icon')),
field('Comandi (separati da virgola)',d.commands,set('commands')),field('Descrizione',d.description,set('description'),true),field('Novità di questa versione',d.changelog,set('changelog'),true),field('Plugin richiesti (separati da virgola)',d.requires,set('requires'))),
line('b','Permessi che chiede'),...perms,line('small','Se cambi il nome di un comando, cambialo anche in lime.command(...) nel codice.'),box('pc-actions',el('button','Salva l’intestazione',save,'p')),...(state.error?[line('span',state.error)]:[])]}
// Prova i comandi scelti, uno dopo l'altro, ognuno da zero.
async function tryCommands(commands,redraw){const code=S.files[state.file];state.trying=true;state.results=[];redraw();
try{for(const c of commands){const r=await tryOut(code,c);if(!r)break;state.results.push({command:c,...r});if(!state.trying)break;redraw()}}catch(e){state.error=e.message}
state.trying=false;redraw()}
function results(){return(state.results||[]).map(r=>{const out=box('card',el('b',(r.ok?'✓ ':'✗ ')+r.command+(r.ok?' — riuscito':' — non riuscito')),
line('small','Tempo di lavoro: '+r.ms+' ms · Permessi usati: '+(r.used.map(short).join(', ')||'nessuno')));
if(r.error)out.append(line('span','Errore: '+r.error));if(r.messages.length)out.append(el('pre',r.messages.join('\n'),null,'bd-text'));
for(const f of r.files){const d=el('div','',null,'bd-text');d.append(...diffNodes(f.before,f.after));out.append(line('b','Proporrebbe: '+f.name+(f.before?'':' (nuovo)')),d)}
if(r.ok&&!r.files.length)out.append(line('small','Non cambierebbe nessun file.'));return out})}
function workbench(redraw,leave){const code=S.files[state.file];let m=null,error='';try{m=parse(code)}catch(e){error=e.message}
const sign=el('input','');sign.type='checkbox';const signed=el('label','');signed.append(sign,' Firma con la mia chiave');
const out=[line('b','Intestazione'),...form(redraw),line('b','Controllo')];
if(!m)return[...out,line('span','Da correggere: '+error)];
out.push(box('pc-actions',el('button','Controlla',()=>{state.check=true;redraw()}),el('button','Anteprima dell’installazione',()=>install(code)),
el('button','Esporta pacchetto',async()=>{try{download(slug(m.name)+'-'+m.version+'.limeplugin',await build(code,{sign:sign.checked}),'application/json')}catch(e){emit('notice','Pacchetto non creato: '+e.message)}}),signed));
if(state.check)out.push(line('span','Intestazione valida.'),...reportNodes(scan(code,{missing:missing({requires:m.requires})})));
out.push(line('b','Prova'),line('small','Gira su una copia dei file, con un’AI finta e dati vuoti: nel progetto non cambia niente. File attivo: '+(S.active||'nessuno')+'.'),
box('pc-actions',...(state.trying?[el('button','Ferma la prova',()=>{state.trying=false;stop('test')},'p')]:[...m.commands.map(c=>el('button','Prova “'+c+'”',()=>tryCommands([c],redraw))),...(m.commands.length>1?[el('button','Prova tutti',()=>tryCommands(m.commands,redraw),'p')]:[])])),...results());
return out}
function studioPage({redraw,leave,importer}){const files=pluginFiles();if(!files.includes(state.file))choose(files.includes(S.active)?S.active:files[0]||'');
const kind=el('select','');kind.ariaLabel='Modello';for(const k of Object.keys(TEMPLATES))kind.append(new Option(k,k));
const name=el('input','');name.ariaLabel='Nome del nuovo plugin';name.placeholder='Nome del nuovo plugin';
const create=()=>{const n=name.value.trim().slice(0,40)||'Il mio plugin';let file=slug(n)+'.plugin.js',i=2;while(Object.hasOwn(S.files,file))file=slug(n)+'-'+i++ +'.plugin.js';
S.files[file]=TEMPLATES[kind.value](n);choose(file);emit('file:created',file);emit('render');redraw()};
const pick=el('select','');pick.ariaLabel='Plugin su cui lavori';for(const f of files)pick.append(new Option(f,f));pick.value=state.file;pick.onchange=()=>{choose(pick.value);redraw()};
return[line('b','Nuovo da un modello'),box('pc-actions',kind,name,el('button','Crea',create,'p')),
...(state.file?[line('b','Plugin su cui lavori'),box('pc-actions',pick,el('button','Apri nell’editor',()=>{leave();openFile(state.file)})),...workbench(redraw,leave)]:[line('small','Nel progetto non ci sono ancora plugin: creane uno qui sopra.')]),
line('b','Installa da un file'),importer(),
line('b','Documentazione'),el('pre',DOCS,null,'bd-text pc-docs'),box('pc-actions',el('button','Scarica le definizioni (.d.ts)',()=>download('lime-plugin.d.ts',SDK_TYPES+'\n','text/plain')))]}
export {studioPage};
