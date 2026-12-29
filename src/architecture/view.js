// Il pannello Architecture Map: unisce analisi (worker), filtri, disegno e dettagli dentro LIME.
import {S,ui,persist} from '../core/state.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {on,emit,side} from '../core/event-bus.js';
import {openFile} from '../editor/tabs.js';
import {reveal} from '../editor/monaco.js';
import {ai} from '../ai/ai-engine.js';
import {find,isLocal} from '../ai/core/provider-manager.js';
import {state,subscribe,update,stop,exclude,setExclude} from './store.js';
import {call} from './client.js';
import {view,MODES,emptyFilters} from './filters.js';
import {search} from './search.js';
import {Renderer} from './renderer.js';
import {details} from './details.js';
import {TYPES,EDGES,colors} from './style.js';
import {toSVG,toPNG,toJSON,toMarkdown,download} from './export.js';
import {ACTIONS,goal,summary} from './ai.js';
import {DEFAULT_EXCLUDE} from './config.js';
export const NAME='Architecture Map';
let root=null,panel=null,renderer=null,mode='overview',filters=emptyFilters(),positions={},choices=new Map(),current=null,drawn=null,turn=0,query='',ui_={};
const div=(cls,...c)=>{const d=el('div','',null,cls);d.append(...c);return d};
const choice=(label,options,value,fn)=>{const s=el('select','');s.ariaLabel=label;for(const[v,t]of options)s.add(new Option(t,v));s.value=value;s.onchange=()=>fn(s.value,s);return s};
function build(){root=$('arch');
const modes=div('arch-modes',...Object.entries(MODES).map(([k,v])=>{const b=el('button',v,()=>{mode=k;show()});b.dataset.mode=k;return b}));
const btn=(t,label,fn)=>{const b=el('button',t,fn);b.title=b.ariaLabel=label;return b};
const refresh=el('button','Aggiorna analisi',()=>update({force:true}));refresh.id='arch-refresh';
const ask=a=>{if(!state.graph)return;// Un modello locale su un PC normale regge molto meno testo di uno online.
const p=find(S.ai.active),data=summary(state.graph,p&&isLocal(p)?12000:60000);ui.view='Explorer';ui.tab='Attività AI';side();emit('panel');ai(goal(a),{task:a==='Generate Architecture Documentation'?'docs':'analysis',data,label:a})};
const aiBtn=el('button','Analyze with AI',()=>ask('Analyze with AI'),'p');
const actions=choice('Azioni AI',[['','Azioni AI…'],...Object.keys(ACTIONS).slice(1).map(a=>[a,a])],'',(v,s)=>{s.value='';if(v)ask(v)});
const exp=choice('Esporta',[['','Esporta…'],['png','PNG (vista)'],['svg','SVG (vista)'],['json','JSON (tutto)'],['md','Markdown (tutto)']],'',(v,s)=>{s.value='';if(v)exportAs(v)});
ui_.tools=div('arch-tools',btn('−','Riduci',()=>renderer.zoom(1/1.3)),btn('+','Ingrandisci',()=>renderer.zoom(1.3)),el('button','Adatta',()=>renderer.fit()),el('button','Reset',()=>{positions={};renderer.found=null;renderer.selected=null;openDetails(null);show()}),refresh,aiBtn,actions,exp);
ui_.stats=div('arch-stats');ui_.status=div('arch-status');
const canvas=el('canvas','');canvas.tabIndex=0;canvas.ariaLabel='Mappa del progetto. Frecce per spostare, più e meno per lo zoom, 0 per adattare. Usa la ricerca per selezionare i nodi.';
const mini=el('canvas','',null,'arch-mini');mini.ariaLabel='Mini-mappa';
ui_.note=div('arch-note');ui_.cover=div('arch-cover');ui_.details=div('arch-details');ui_.details.hidden=true;
ui_.stage=div('arch-stage',canvas,mini,ui_.note,ui_.cover);
root.append(modes,ui_.tools,ui_.stats,ui_.status,div('arch-body',ui_.stage,ui_.details));
renderer=new Renderer(canvas,mini,{getAccent:()=>S.set.accent,onSelect:openDetails,onOpen:n=>{if(n.type==='folder'){choices.set(n.id,!n.open);show()}else if(n.path)openInEditor(n.path,n.line)}});
ui_.canvas=canvas;ui_.mini=mini}
function openInEditor(path,line){if(!Object.hasOwn(S.files,path))return emit('notice','Il file non esiste più: aggiorna l’analisi.');ui.view='Explorer';openFile(path);
if(line)requestAnimationFrame(()=>requestAnimationFrame(()=>reveal(line,1,(S.files[path].split('\n')[line-1]||'').length)))}
function openDetails(id){const box=id&&state.graph&&details(state.graph,id,{open:openInEditor,go:goTo,close:()=>renderer.select(null)});ui_.details.hidden=!box;ui_.details.replaceChildren(...box?box.childNodes:[])}
// Porta a un nodo anche se la vista corrente o i filtri lo nascondono.
async function goTo(id){const n=state.graph?.nodes.find(x=>x.id===id);if(!n)return;
if(!current?.nodes.some(x=>x.id===id)){mode=/function|method|class/.test(n.type)?'functions':'files';filters=emptyFilters();
if(n.path){const p=n.path.split('/');for(let i=1;i<p.length;i++)choices.set('dir:'+p.slice(0,i).join('/'),true)}drawSideArch();await show()}
if(!renderer.focus(id)){renderer.selected=id;openDetails(id)}}
async function show(){if(!state.graph)return paintState();const mine=++turn,graph=state.graph;
for(const b of root.querySelectorAll('[data-mode]'))b.className=b.dataset.mode===mode?'on':'';
const v=view(graph,mode,filters,choices),cache=positions[mode]??={};let pos=cache;
const missing=v.nodes.filter(n=>!cache[n.id]).length;
// Se tutti i nodi hanno già un posto (cambio di filtri) non si ricalcola nulla.
if(missing){ui_.note.textContent='Dispongo il grafo…';
try{const next=await call({t:'layout',nodes:v.nodes.map(n=>({id:n.id,type:n.type,group:n.group,count:n.count,lines:n.lines,entry:n.entry})),edges:v.edges.map(e=>({from:e.from,to:e.to,type:e.type})),kind:v.kind,prev:cache});
if(mine!==turn)return;pos=positions[mode]=Object.assign(cache,next)}catch(e){state.status='error';state.error=e.message;return paintState()}}
const keep=drawn===mode&&!!current?.nodes.length;drawn=mode;current=v;renderer.set(v,pos,{keep});if(!keep)renderer.fit();
ui_.note.textContent=v.note;ui_.note.hidden=!v.note;openDetails(renderer.selected);paintState()}
function paintState(){if(!root)return;const g=state.graph,busy=state.status==='running';
const names=Object.keys(S.files),cover=[];const title=(t,...c)=>cover.push(el('h2',t),...c);
if(!names.length)title('Progetto vuoto',el('p','Crea o importa un file, poi torna qui.'));
else if(busy&&!g){const p=state.progress,bar=el('progress','');if(p){bar.max=p.total;bar.value=p.done}title('Analisi in corso',bar,el('p',p?p.done+' di '+p.total+' file · '+p.path:'Preparo l’analizzatore…'),el('button','Interrompi',stop))}
else if(state.status==='error')title('Errore di analisi',el('p',state.error),el('button','Riprova',()=>update(),'p'));
else if(!g)title(NAME,el('p','Visualizza e comprendi l’architettura del tuo progetto.'),el('button','Analyze Project',()=>update(),'p'),...state.error?[el('small',state.error)]:[]);
else if(g.stats.files===g.stats.unsupported)title('Nessun file supportato',el('p','Architecture Map legge JavaScript, TypeScript, HTML, CSS e JSON.'));
else if(current&&!current.nodes.length)title('Niente da mostrare',el('p',current.note||'Nessun elemento in questa vista: cambia modalità o filtri.'),el('button','Azzera filtri',()=>{filters=emptyFilters();drawSideArch();show()}));
ui_.cover.replaceChildren(...cover);ui_.cover.hidden=!cover.length;ui_.tools.hidden=ui_.stats.hidden=!g;
if(g){const s=g.stats;ui_.stats.replaceChildren(...[['File',s.files],['Cartelle',s.folders],['Funzioni',s.functions],['Classi',s.classes],['Dipendenze',s.dependencies],['Collegamenti',s.links]].map(([k,v])=>div('stat',el('b',String(v)),el('small',k))),
(()=>{const b=el('button','',()=>{filters.cycles=!filters.cycles;if(filters.cycles)mode='files';drawSideArch();show()},'stat'+(s.cycles?' bad':'')+(filters.cycles?' on':''));b.title='Mostra solo le dipendenze circolari';b.append(el('b',String(s.cycles)),el('small','Cicli'));return b})(),
div('stat',el('b',Object.keys(s.languages).join(', ')||'—'),el('small','Linguaggi')))}
const when=state.at?new Date(state.at).toLocaleTimeString('it'):'mai';
ui_.status.textContent=busy?'Aggiorno l’analisi…'+(state.progress?' '+state.progress.done+'/'+state.progress.total:''):g?'Ultima analisi: '+when+' · '+state.parsed+' file riletti, '+state.reused+' dalla cache'+(g.stats.errors?' · '+g.stats.errors+' con errori':'')+(g.stats.excluded?' · '+g.stats.excluded+' esclusi':'')+(state.error?' · '+state.error:''):'';
ui_.status.hidden=!ui_.status.textContent}
function exportAs(kind){const g=state.graph,base=(S.project.name.replace(/[^\p{L}\p{N} _-]+/gu,'').trim()||'progetto')+' architettura',meta={project:S.project.name,analyzedAt:new Date(state.at).toLocaleString('it')};
if(kind==='json')return download(base+'.json',toJSON(g,meta),'application/json');
if(kind==='md')return download(base+'.md',toMarkdown(g,meta),'text/markdown');
if(!current?.nodes.length)return emit('notice','Non c’è niente da esportare in questa vista.');
if(kind==='svg')return download(base+'.svg',toSVG(current,renderer.pos,S.set.accent),'image/svg+xml');
toPNG(current,renderer.pos,S.set.accent).then(b=>download(base+'.png',b)).catch(e=>emit('notice','Esportazione PNG non riuscita: '+e.message))}
// Barra laterale: ricerca, filtri, legenda ed esclusioni.
function drawSideArch(){if(!panel)panel=div('arch-side');const g=state.graph;
const input=el('input','');input.type='search';input.placeholder='Cerca file, funzione, classe…';input.ariaLabel='Cerca nella mappa';input.value=query;
const results=div('arch-results');const run=()=>{query=input.value;const hits=g?search(g,query):[];renderer.found=hits.length?new Set(hits.map(n=>n.id)):null;renderer.paint();
results.replaceChildren(...hits.map(n=>{const b=el('button','',()=>goTo(n.id));b.append(el('span',n.name),el('small',TYPES[n.type]+(n.path&&n.path!==n.name?' · '+n.path:'')));return b}),...query&&!hits.length?[el('small','Nessun risultato.')]:[])};
input.oninput=run;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}};
const checks=(title,key,entries)=>{const d=el('details','');d.dataset.k=key;d.append(el('summary',title));for(const[value,text,color]of entries){const l=el('label',' '+text),b=el('input',''),dot=el('i','');b.type='checkbox';b.checked=!filters[key].includes(value);
b.onchange=()=>{filters[key]=b.checked?filters[key].filter(x=>x!==value):[...filters[key],value];show()};if(color)dot.style.background=color;l.prepend(b,...color?[dot]:[]);d.append(l)}return d};
const c=colors(S.set.accent),open=new Set([...panel.querySelectorAll('details[open]')].map(d=>d.dataset.k));
const folders=g?g.nodes.filter(n=>n.type==='folder').map(n=>n.path).sort():[];
const only=el('label',' Solo dipendenze circolari'),cb=el('input','');cb.type='checkbox';cb.checked=filters.cycles;cb.onchange=()=>{filters.cycles=cb.checked;show()};only.prepend(cb);
const rules=el('details','');rules.dataset.k='exclude';const text=el('textarea','');text.value=exclude().join('\n');text.ariaLabel='File e cartelle esclusi dall’analisi';
rules.append(el('summary','Esclusioni'),el('small','Un nome per riga; * sostituisce qualsiasi testo.'),text,row(el('button','Salva',()=>{setExclude(text.value.split('\n').map(x=>x.trim()).filter(Boolean))}),el('button','Predefinite',()=>{text.value=DEFAULT_EXCLUDE.join('\n')})));
panel.replaceChildren(input,results,...g?[
checks('Tipo di nodo','types',Object.entries(TYPES).map(([k,v])=>[k,v,c.nodes[k]])),
checks('Tipo di collegamento','edges',Object.entries(EDGES).map(([k,v])=>[k,v,c.edges[k]])),
checks('Linguaggio','langs',Object.keys(g.stats.languages).map(l=>[l,l])),
el('small','Cartella'),choice('Cartella',[['','Tutte'],...folders.map(f=>[f,f])],folders.includes(filters.folder)?filters.folder:(filters.folder=''),v=>{filters.folder=v;show()}),
el('small','Dipendenze'),choice('Dipendenze',[['all','Interne ed esterne'],['internal','Solo interne'],['external','Solo esterne']],filters.scope,v=>{filters.scope=v;show()}),only,
el('small','Linea tratteggiata: collegamento potenziale o non determinabile. Alone: punto di ingresso. Rosso: ciclo.')]:[],rules);
for(const d of panel.querySelectorAll('details'))d.open=open.has(d.dataset.k);if(query)run()}
export function drawArchSide(p){if(!root)build();drawSideArch();p.append(panel)}
const visible=()=>ui.view===NAME;
function toggle(){const on_=visible();$('arch').hidden=!on_;document.querySelector('#work>section').hidden=on_;document.querySelector('#work').classList.toggle('mapping',on_);
if(!on_)return;if(!root)build();
if(state.project&&state.project!==S.project.id){state.graph=null}
// Già analizzato in passato: si riparte da solo, usando la cache.
if(!state.graph&&state.status==='idle'&&!state.error&&S.set.archDone&&Object.keys(S.files).length)update();
paintState();renderer.paint()}
let seen=null;
subscribe(()=>{if(state.status==='ready'&&state.graph&&!S.set.archDone){S.set={...S.set,archDone:true};persist()}
if(!root)return;const fresh=state.graph!==seen;seen=state.graph;
if(!state.graph){current=drawn=null;renderer.set({nodes:[],edges:[]},{});openDetails(null)}
if(visible()){if(fresh){drawSideArch();if(state.graph)show()}paintState()}else if(fresh&&state.graph)drawn=drawn&&'stale:'+drawn});
on('side',()=>{toggle();if(visible()&&state.graph&&current===null)show();else if(visible()&&drawn?.startsWith?.('stale:')){drawn=drawn.slice(6);show()}});
on('project:switched',()=>{positions={};filters=emptyFilters();choices=new Map();query='';current=drawn=seen=null;mode='overview';if(renderer){renderer.found=null;renderer.selected=null}});
