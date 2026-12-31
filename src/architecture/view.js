// Il pannello Architecture Map: unisce analisi (worker), filtri, disegno e dettagli dentro LIME.
import {S,ui,persist} from '../core/state.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {on,emit,side} from '../core/event-bus.js';
import {openFile} from '../editor/tabs.js';
import {reveal} from '../editor/monaco.js';
import {ai,cancel as cancelAI} from '../ai/ai-engine.js';
import {snapshot} from '../storage/snapshot-manager.js';
import {find,isLocal} from '../ai/core/provider-manager.js';
import {state,subscribe,update,stop,exclude,setExclude} from './store.js';
import {call} from './client.js';
import {view,MODES,emptyFilters} from './filters.js';
import {search} from './search.js';
import {Renderer} from './renderer.js';
import {inspector,PANELS} from './inspector.js';
import {TYPES,EDGES,CERTAINTY,SYMBOL,METRICS,heat,colors} from './style.js';
import {toSVG,toPNG,toJSON,toMarkdown,toMermaid,toHTML,toIssues,subset,printReport,download} from './export.js';
import {ACTIONS,ABOUT,goal,summary} from './ai.js';
import {impact} from './relations.js';
import {compare,compareMarkdown} from './compare.js';
import {checkVersions} from './npm.js';
import {menu,tip,closeDrawer} from '../ui/shell.js';
import {DEFAULT_EXCLUDE} from './config.js';
export const NAME='Architecture Map';
let root=null,panel=null,renderer=null,mode='overview',filters=emptyFilters(),positions={},choices=new Map(),current=null,drawn=null,turn=0,query='',ui_={};
let tab=null,selected=null,target=null,trail=[],at=-1,layoutKind='auto',colorBy='type';
// Ciò che i pannelli ricordano mentre cambi scheda.
const fresh=()=>({question:'',answer:null,versions:null,checking:false,comparison:null,comparing:false,pair:{},pairNames:[]});
let memo=fresh();
const div=(cls,...c)=>{const d=el('div','',null,cls);d.append(...c);return d};
const choice=(label,options,value,fn)=>{const s=el('select','');s.ariaLabel=label;for(const[v,t]of options)s.add(new Option(t,v));s.value=value;s.onchange=()=>fn(s.value,s);return s};
function build(){root=$('arch');
const modes=div('arch-modes',...Object.entries(MODES).map(([k,v])=>{const b=el('button',v,()=>{mode=k;show()});b.dataset.mode=k;b.title={overview:'Cartelle e file',files:'File e dipendenze',functions:'Funzioni, classi e chiamate',deps:'Dipendenze interne ed esterne',components:'Classi, componenti e moduli',entries:'Punti di avvio e ciò che raggiungono'}[k];return b}));
const btn=(t,label,fn)=>{const b=el('button',t,fn);b.title=b.ariaLabel=label;return b};
const head=t=>el('small',t);
const refresh=tip(el('button','Aggiorna analisi',()=>update({force:true})),'Rilegge tutti i file');refresh.id='arch-refresh';
const aiBtn=tip(el('button','Analyze with AI',()=>ask('Analyze with AI'),'p'),'Chiede al modello di analizzare la mappa');
const aiMenu=menu('AI',...Object.keys(ACTIONS).slice(1).map(a=>el('button',a,()=>ask(a))));
const exp=menu('Esporta',head('Vista corrente'),...[['png','PNG (vista)'],['svg','SVG (vista)'],['mmd','Diagramma Mermaid (vista)'],['jsonv','JSON (vista)'],['mdv','Markdown (vista)']].map(([k,t])=>kind(k,t)),head('Tutto il progetto'),...[['json','JSON (tutto)'],['md','Documentazione Markdown (tutto)']].map(([k,t])=>kind(k,t)),head('Report'),...[['html','Report HTML navigabile'],['pdf','Report PDF (stampa)'],['issues','Report criticità']].map(([k,t])=>kind(k,t)));
function kind(k,text){const b=el('button',text,()=>exportAs(k));b.dataset.export=k;return b}
ui_.back=tip(btn('◀','Indietro',()=>step(-1)),'Elemento precedente (Alt+←)');ui_.forward=tip(btn('▶','Avanti',()=>step(1)),'Elemento successivo (Alt+→)');
// Scelte a pulsanti: restano nel menu aperto, quella attiva è evidenziata.
const chips=(label,list,get,set)=>{const row_=div('menu-chips');row_.role='group';row_.ariaLabel=label;const mark=()=>{for(const b of row_.children)b.ariaPressed=String(b.dataset.value===String(get()))};
row_.append(...list.map(([v,t])=>{const b=el('button',t,()=>{set(v);mark()});b.dataset.value=v;b.dataset.keep='1';return b}));mark();return row_};
let nearRow;const setNear=v=>{filters.focus=Number(v);filters.around=marks();if(filters.focus&&!filters.around.length){emit('notice','Seleziona prima un elemento.');filters.focus=0;return}drawn=null;positions[mode]={};show()};
nearRow=chips('Mostra attorno alla selezione',[['0','Mostra tutto'],['1','Solo vicini diretti'],['2','Fino a 2 passi'],['99','Tutto il collegato']],()=>filters.focus,setNear);
ui_.syncNear=()=>{for(const b of nearRow.children)b.ariaPressed=String(b.dataset.value===String(filters.focus))};
const view_=menu('Vista',el('button','Reset',reset),head('Mostra attorno alla selezione'),nearRow,
head('Disposizione'),chips('Disposizione',[['auto','Automatica'],['force','Libera'],['layers','A colonne'],['radial','Radiale'],['grid','Griglia per cartella']],()=>layoutKind,v=>{layoutKind=v;positions={};drawn=null;show()}),
head('Colora per'),chips('Colora per',Object.entries(METRICS).map(([k,v])=>[k,v[0]]),()=>colorBy,v=>{colorBy=v;paintColors()}));
const analysis=menu('Analisi',...['health','issues','impact','compare'].map(k=>{const b=el('button',PANELS[k],()=>showPanel(tab===k?null:k));b.dataset.panel=k;b.title={health:'Punteggio e metriche',issues:'Problemi trovati e soluzioni',impact:'Cosa succede se modifichi la selezione',compare:'Differenze tra due copie'}[k];return b}),refresh);
ui_.tools=div('arch-tools',ui_.back,ui_.forward,tip(btn('−','Riduci',()=>renderer.zoom(1/1.3)),'Riduci (-)'),tip(btn('+','Ingrandisci',()=>renderer.zoom(1.3)),'Ingrandisci (+)'),tip(el('button','Adatta',()=>renderer.fit()),'Mostra tutta la mappa (0)'),
view_,analysis,aiBtn,aiMenu,exp);
ui_.stats=div('arch-stats');ui_.status=div('arch-status');
const canvas=el('canvas','');canvas.tabIndex=0;canvas.ariaLabel='Mappa del progetto. Frecce per spostare, più e meno per lo zoom, 0 per adattare. Usa la ricerca per selezionare i nodi.';
const mini=el('canvas','',null,'arch-mini');mini.ariaLabel='Mini-mappa';
ui_.note=div('arch-note');ui_.cover=div('arch-cover');ui_.details=div('arch-details');ui_.details.hidden=true;
ui_.crumbs=div('arch-crumbs');ui_.legend=el('details','',null,'arch-legend');ui_.tip=div('arch-tip');ui_.tip.hidden=true;
ui_.stage=div('arch-stage',canvas,miniBox(mini),div('arch-top',ui_.crumbs,ui_.note),ui_.legend,ui_.tip,ui_.cover);
const fold=el('button','',()=>{S.set.archStats=!S.set.archStats;persist();foldStats()},'fold');fold.id='arch-fold';ui_.fold=fold;
ui_.info=div('arch-info',fold,ui_.stats,ui_.status);
root.append(modes,ui_.tools,ui_.info,div('arch-body',ui_.stage,ui_.details));foldStats();
root.addEventListener('keydown',e=>{if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();step(-1)}else if(e.altKey&&e.key==='ArrowRight'){e.preventDefault();step(1)}else if(e.key==='Escape'){renderer.marked=new Set();renderer.mark(null);renderer.select(null)}});
renderer=new Renderer(canvas,mini,{getAccent:()=>S.set.accent,onSelect:picked,onHover:tooltip,onOpen:n=>{if(n.type==='folder'){choices.set(n.id,!n.open);show()}else if(n.path)openInEditor(n.path,n.line)}});
ui_.canvas=canvas;ui_.mini=mini;miniState()}
// Mini-mappa: tre grandezze, oppure nascosta. La scelta si ricorda.
const SIZES={s:'piccola',m:'media',l:'grande'};
function miniBox(mini){ui_.miniSize=el('button','⤢',()=>{const k=Object.keys(SIZES),now=Object.hasOwn(SIZES,S.set.archMini)?S.set.archMini:'m';S.set.archMini=k[(k.indexOf(now)+1)%k.length];persist();miniState()});
ui_.miniHide=el('button','',()=>{S.set.archMiniOff=!S.set.archMiniOff;persist();miniState()});ui_.miniBox=div('arch-minibox',div('arch-minibar',ui_.miniSize,ui_.miniHide),mini);return ui_.miniBox}
function miniState(){const size=Object.hasOwn(SIZES,S.set.archMini)?S.set.archMini:'m',off=!!S.set.archMiniOff;ui_.stage.dataset.mini=off?'off':size;ui_.mini.hidden=ui_.miniSize.hidden=off;
ui_.miniSize.ariaLabel=ui_.miniSize.title='Grandezza della mini-mappa: '+SIZES[size]+' (premi per cambiare)';
ui_.miniHide.textContent=off?'▣ Mini-mappa':'×';ui_.miniHide.ariaLabel=ui_.miniHide.title=off?'Mostra la mini-mappa':'Nascondi la mini-mappa';renderer.paint()}
// Statistiche richiuse: restano Cicli e Salute, che si possono cliccare.
function foldStats(){const min=!!S.set.archStats;ui_.info.classList.toggle('min',min);ui_.fold.textContent=min?'▸':'▾';ui_.fold.ariaLabel=ui_.fold.title=min?'Mostra tutte le statistiche':'Riduci le statistiche';ui_.fold.ariaExpanded=String(!min)}
const marks=()=>renderer.marked.size?[...renderer.marked]:selected?[selected]:[];
function reset(){positions={};filters.focus=0;ui_.syncNear();renderer.found=null;renderer.marked=new Set();renderer.highlight=null;renderer.selected=null;selected=target=null;drawn=null;showPanel(null);show()}
function picked(id){selected=id;target=null;
// "Percorso da qui": il secondo elemento scelto chiude la coppia.
if(id&&memo.pathFrom&&id!==memo.pathFrom){renderer.marked=new Set([memo.pathFrom,id]);memo.pathFrom=null;tab='details';renderer.paint()}
if(id&&trail[at]!==id){trail=[...trail.slice(0,at+1),id].slice(-60);at=trail.length-1}
if(id&&(!tab||tab==='details'))tab='details';else if(!id&&tab==='details')tab=null;drawPanel();crumbs()}
function step(d){const next=at+d;if(next<0||next>=trail.length)return;at=next;goTo(trail[at])}
// Percorso dell'elemento selezionato: cartelle, file, simbolo.
function crumbs(){ui_.back.disabled=at<=0;ui_.forward.disabled=at>=trail.length-1;const g=state.graph,n=g?.nodes.find(x=>x.id===selected),out=[];
if(n){const byId=new Map(g.nodes.map(x=>[x.id,x]));if(n.path){const p=n.path.split('/');for(let i=1;i<p.length;i++)out.push(byId.get('dir:'+p.slice(0,i).join('/')));out.push(byId.get('file:'+n.path))}
const chain=[];for(let x=n;x&&SYMBOL.test(x.type);x=byId.get(x.owner))chain.unshift(x);out.push(...chain);if(!n.path)out.push(n)}
ui_.crumbs.replaceChildren(...out.filter(Boolean).flatMap((x,i)=>[...i?[el('span','›')]:[],el('button',x.name,()=>goTo(x.id))]));ui_.crumbs.hidden=!out.length}
function tooltip(n,x,y){const t=ui_.tip;if(!n){t.hidden=true;return}
const lines=[TYPES[n.type]+(n.component?' · componente':''),n.path||n.why||'',n.type==='file'?n.lines+' righe · usato da '+n.in+' · dipende da '+n.out:'',n.type==='folder'?(n.count||0)+' file':'',n.cx&&n.type!=='file'?'complessità '+n.cx+' · usata da '+n.in:'',n.type==='external'?'usata da '+(n.in??0)+' file'+(n.installed?' · '+n.installed:''):''];
t.replaceChildren(el('b',n.name),...lines.filter(Boolean).map(l=>el('small',l)));t.hidden=false;const w=ui_.stage.clientWidth;t.style.left=Math.min(x+14,w-t.offsetWidth-4)+'px';t.style.top=(y+14)+'px'}
function drawLegend(){const c=colors(S.set.accent),open=ui_.legend.open;const chip=(text,key,value,color)=>{const b=el('button',text,()=>{filters[key]=filters[key].includes(value)?filters[key].filter(x=>x!==value):[...filters[key],value];drawSideArch();drawLegend();show()});b.ariaPressed=String(!filters[key].includes(value));if(color)b.style.setProperty('--dot',color);return b};
const present=new Set(current?.nodes.map(n=>n.type));for(const t of filters.types)present.add(t);
ui_.legend.replaceChildren(el('summary','Legenda'),div('chips',...Object.entries(TYPES).filter(([k])=>present.has(k)).map(([k,v])=>chip(v,'types',k,c.nodes[k]))),
div('chips',...Object.entries(CERTAINTY).map(([k,v])=>chip(v,'certainty',k,{verified:c.edges.import,potential:c.potential,dynamic:c.dynamic,unknown:c.muted}[k]))),
el('small',colorBy==='type'?'Linea continua: certa. Tratteggiata: probabile o non determinabile. A punti: dinamica. Alone: ingresso. Rosso: ciclo.':'Dal verde (poco) al rosso (tanto), rispetto al massimo di questa vista.'));ui_.legend.open=open}
function paintColors(){renderer.tint=heat(colorBy,current?.nodes||[]);drawLegend();renderer.paint()}
function panelContext(){return{graph:state.graph,selected,target,marked:[...renderer.marked],snaps:S.snaps,pair:memo.pair,versions:memo.versions,checking:memo.checking,comparison:memo.comparison,comparing:memo.comparing,answer:memo.answer,
get question(){return memo.question},set question(v){memo.question=v},
go:goTo,open:openInEditor,pathFrom:memo.pathFrom,startPath:id=>{memo.pathFrom=id||null;renderer.marked=new Set();drawPanel()},mark:markOnMap,show:showPanel,ask,cancelAI,review:()=>{ui.view='Explorer';ui.tab='Attività AI';side();emit('panel')},
checkVersions:async()=>{if(memo.checking)return;memo.checking=true;drawPanel();const mine=memo;try{mine.versions=await checkVersions(state.graph.nodes.filter(n=>n.type==='external'))}finally{mine.checking=false;drawPanel()}},
compare:runCompare,takeSnapshot:()=>{snapshot('Architettura');memo.pair={};emit('notice','Snapshot creato.');drawPanel()},
exportComparison:()=>download(baseName()+' confronto.md',compareMarkdown(memo.comparison,memo.pairNames),'text/markdown')}}
function showPanel(kind,id){tab=kind;if(id)target=id;drawPanel()}
function drawPanel(){const g=state.graph;for(const b of root.querySelectorAll('[data-panel]'))b.className=b.dataset.panel===tab?'on':'';
if(!g||!tab){ui_.details.hidden=true;ui_.details.replaceChildren();return}
const old=ui_.details,top=old.scrollTop,same=old.dataset.kind===tab+selected+target,open=same?[...old.querySelectorAll('details')].map(d=>d.open):[];
const head=div('arch-tabs',...Object.entries(PANELS).map(([k,v])=>{const b=el('button',v,()=>showPanel(k),k===tab?'on':'');b.dataset.tab=k;return b}),el('button','×',()=>{if(tab==='details')renderer.select(null);showPanel(null)}));head.lastChild.ariaLabel='Chiudi pannello';
old.replaceChildren(head,inspector(tab,panelContext()));old.hidden=false;old.dataset.kind=tab+selected+target;
if(same){old.querySelectorAll('details').forEach((d,i)=>{if(i in open)d.open=open[i]});old.scrollTop=top}else old.scrollTop=0}
// Evidenzia un insieme di elementi, passando alla vista che li contiene.
async function markOnMap(ids){const g=state.graph,nodes=ids.map(i=>g.nodes.find(n=>n.id===i)).filter(Boolean);if(!nodes.length)return;
if(!nodes.every(n=>current?.nodes.some(x=>x.id===n.id))){const symbols=nodes.filter(n=>SYMBOL.test(n.type)).length>nodes.length/2;mode=symbols?'functions':'files';filters=emptyFilters();ui_.syncNear();
for(const n of nodes)if(n.path){const p=n.path.split('/');for(let i=1;i<p.length;i++)choices.set('dir:'+p.slice(0,i).join('/'),true)}drawSideArch();await show()}
const shown=new Set(current.nodes.map(n=>n.id)),list=ids.map(i=>shown.has(i)?i:'file:'+g.nodes.find(n=>n.id===i)?.path).filter(i=>shown.has(i));
renderer.mark(list);if(list.length){const first=renderer.pos[list[0]];if(first&&list.length<4){renderer.tx=ui_.canvas.clientWidth/2-first[0]*renderer.k;renderer.ty=ui_.canvas.clientHeight/2-first[1]*renderer.k;renderer.moved=true;renderer.paint()}else renderer.fit()}}
async function ask(action){if(!state.graph)return;if(memo.answer?.busy)return emit('notice','C’è già una richiesta in corso.');
const g=state.graph,node=g.nodes.find(n=>n.id===selected);let focus=null;
if(node){const r=impact(g,node.id),name=i=>{const n=g.nodes.find(x=>x.id===i);return n?.path?n.type==='file'?n.path:n.name+' ('+n.path+')':n?.name};
focus={nome:node.name,tipo:node.type,file:node.path,dipendentiCerti:r.dependents.filter(d=>d.sure).slice(0,40).map(d=>name(d.id)),dipendentiIpotetici:r.dependents.filter(d=>!d.sure).slice(0,20).map(d=>name(d.id)),dipendeDa:r.dependencies.slice(0,40).map(d=>name(d.id))}}
// Un modello locale su un PC normale regge molto meno testo di uno online.
const p=find(S.ai.active),data=summary(g,p&&isLocal(p)?12000:60000,focus),mine=memo;
mine.answer={label:action,busy:true};showPanel('ai');
const r=await ai(goal(action),{task:action==='Generate Architecture Documentation'?'docs':'analysis',data,label:action});
mine.answer={label:action,...r};if(mine===memo){if(tab==='ai')drawPanel();else emit('notice','La risposta dell’AI è pronta nel pannello AI.')}}
async function runCompare(){if(memo.comparing)return;const mine=memo,pick=k=>k==='now'?{name:'Stato attuale',files:{...S.files}}:{name:S.snaps[k].label+' · '+S.snaps[k].time,files:S.snaps[k].files};
const a=pick(mine.pair.a),b=pick(mine.pair.b);mine.comparing=true;drawPanel();
try{const[x,y]=await Promise.all([a,b].map(s=>call({t:'once',files:s.files,exclude:exclude()})));mine.comparison=compare(x,y);mine.pairNames=[a.name,b.name]}catch(e){emit('notice','Confronto non riuscito: '+e.message)}
mine.comparing=false;if(mine===memo)drawPanel()}
function openInEditor(path,line){if(!Object.hasOwn(S.files,path))return emit('notice','Il file non esiste più: aggiorna l’analisi.');ui.view='Explorer';openFile(path);
if(line)requestAnimationFrame(()=>requestAnimationFrame(()=>reveal(line,1,(S.files[path].split('\n')[line-1]||'').length)))}
// Porta a un nodo anche se la vista corrente o i filtri lo nascondono.
async function goTo(id){const n=state.graph?.nodes.find(x=>x.id===id);if(!n)return;
if(!current?.nodes.some(x=>x.id===id)){mode=SYMBOL.test(n.type)?'functions':'files';filters=emptyFilters();
if(n.path){const p=n.path.split('/');for(let i=1;i<p.length;i++)choices.set('dir:'+p.slice(0,i).join('/'),true)}drawSideArch();await show()}
renderer.highlight=null;if(!renderer.focus(id)){renderer.selected=id;picked(id)}}
async function show(){if(!state.graph)return paintState();const mine=++turn,graph=state.graph;
for(const b of root.querySelectorAll('[data-mode]'))b.className=b.dataset.mode===mode?'on':'';
const v=view(graph,mode,filters,choices),cache=positions[mode]??={};if(layoutKind!=='auto'){v.kind=layoutKind;if(layoutKind!=='force'&&v.nodes.some(n=>!cache[n.id]))for(const k in cache)delete cache[k]}let pos=cache;
const missing=v.nodes.filter(n=>!cache[n.id]).length;
// Se tutti i nodi hanno già un posto (cambio di filtri) non si ricalcola nulla.
if(missing){ui_.note.textContent='Dispongo il grafo…';
try{const next=await call({t:'layout',nodes:v.nodes.map(n=>({id:n.id,type:n.type,group:n.group,count:n.count,lines:n.lines,entry:n.entry,in:n.in})),edges:v.edges.map(e=>({from:e.from,to:e.to,type:e.type})),kind:v.kind,prev:cache,center:selected});
if(mine!==turn)return;pos=positions[mode]=Object.assign(cache,next)}catch(e){state.status='error';state.error=e.message;return paintState()}}
const keep=drawn===mode&&!!current?.nodes.length;drawn=mode;current=v;renderer.set(v,pos,{keep});if(!keep)renderer.fit();
ui_.note.textContent=v.note;ui_.note.hidden=!v.note;selected=renderer.selected||(state.graph.nodes.some(n=>n.id===selected)?selected:null);paintColors();drawPanel();crumbs();paintState()}
function paintState(){if(!root)return;const g=state.graph,busy=state.status==='running';
const names=Object.keys(S.files),cover=[];const title=(t,...c)=>cover.push(el('h2',t),...c);
if(!names.length)title('Progetto vuoto',el('p','Crea o importa un file, poi torna qui.'));
else if(busy&&!g){const p=state.progress,bar=el('progress','');if(p){bar.max=p.total;bar.value=p.done}title('Analisi in corso',bar,el('p',p?p.done+' di '+p.total+' file · '+p.path:'Preparo l’analizzatore…'),el('button','Interrompi',stop))}
else if(state.status==='error')title('Errore di analisi',el('p',state.error),el('button','Riprova',()=>update(),'p'));
else if(!g)title(NAME,el('p','Visualizza e comprendi l’architettura del tuo progetto.'),el('button','Analyze Project',()=>update(),'p'),...state.error?[el('small',state.error)]:[]);
else if(g.stats.files===g.stats.unsupported)title('Nessun file supportato',el('p','Architecture Map legge JavaScript, TypeScript, Python, Vue, HTML, CSS e JSON.'));
else if(current&&!current.nodes.length)title('Niente da mostrare',el('p',current.note||'Nessun elemento in questa vista: cambia modalità o filtri.'),el('button','Azzera filtri',()=>{filters=emptyFilters();drawSideArch();show()}));
ui_.cover.replaceChildren(...cover);ui_.cover.hidden=!cover.length;ui_.miniBox.hidden=!g;if(g)miniState();ui_.tools.hidden=ui_.stats.hidden=ui_.legend.hidden=ui_.fold.hidden=!g;
if(g){const s=g.stats;ui_.stats.replaceChildren(...[['File',s.files],['Cartelle',s.folders],['Funzioni',s.functions],['Classi',s.classes],['Dipendenze',s.dependencies],['Collegamenti',s.links]].map(([k,v])=>div('stat',el('b',String(v)),el('small',k))),
(()=>{const b=el('button','',()=>{filters.cycles=!filters.cycles;if(filters.cycles)mode='files';drawSideArch();show()},'stat'+(s.cycles?' bad':'')+(filters.cycles?' on':''));b.title='Mostra solo le dipendenze circolari';b.append(el('b',String(s.cycles)),el('small','Cicli'));return b})(),
div('stat',el('b',Object.keys(s.languages).join(', ')||'—'),el('small','Linguaggi')),(()=>{const b=el('button','',()=>showPanel('health'),'stat');b.append(el('b',g.health.score===null?'—':g.health.score+'/100'),el('small','Salute'));return b})())}
const when=state.at?new Date(state.at).toLocaleTimeString('it'):'mai';
ui_.status.textContent=busy?'Aggiorno l’analisi…'+(state.progress?' '+state.progress.done+'/'+state.progress.total:''):g?'Ultima analisi: '+when+' · '+state.parsed+' file riletti, '+state.reused+' dalla cache'+(g.stats.errors?' · '+g.stats.errors+' con errori':'')+(g.stats.excluded?' · '+g.stats.excluded+' esclusi':'')+(state.error?' · '+state.error:''):'';
ui_.status.hidden=!ui_.status.textContent}
const baseName=()=>(S.project.name.replace(/[^\p{L}\p{N} _-]+/gu,'').trim()||'progetto')+' architettura';
function exportAs(kind){const g=state.graph,base=baseName(),viewName=MODES[mode],meta={project:S.project.name,analyzedAt:new Date(state.at).toLocaleString('it'),view:viewName};
const accent=S.set.accent,tint=renderer.tint;
if(kind==='json')return download(base+'.json',toJSON(g,meta),'application/json');
if(kind==='md')return download(base+'.md',toMarkdown(g,meta),'text/markdown');
if(kind==='issues')return download(base+' criticita.md',toIssues(g,meta),'text/markdown');
if(!current?.nodes.length)return emit('notice','Non c’è niente da esportare in questa vista.');
const svg=()=>toSVG(current,renderer.pos,accent,tint);
if(kind==='svg')return download(base+'.svg',svg(),'image/svg+xml');
if(kind==='mmd')return download(base+'.mmd',toMermaid(current),'text/plain');
if(kind==='jsonv')return download(base+' vista.json',toJSON(subset(g,current),meta),'application/json');
if(kind==='mdv')return download(base+' vista.md',toMarkdown(subset(g,current),meta),'text/markdown');
if(kind==='html'||kind==='pdf'){const narrowed=current.nodes.length<g.nodes.length&&(filters.folder||filters.types.length||filters.langs.length||filters.cycles||filters.focus||filters.scope!=='all'),html=toHTML(narrowed?subset(g,current):g,meta,svg(),accent);return kind==='pdf'?printReport(html):download(base+'.html',html,'text/html')}
toPNG(current,renderer.pos,accent,tint).then(b=>download(base+'.png',b)).catch(e=>emit('notice','Esportazione PNG non riuscita: '+e.message))}
// Barra laterale: ricerca, filtri, legenda ed esclusioni.
function drawSideArch(){if(!panel)panel=div('arch-side');const g=state.graph;
const input=el('input','');input.type='search';input.placeholder='Cerca file, funzione, classe…';input.ariaLabel='Cerca nella mappa';input.value=query;
const results=div('arch-results');const run=()=>{query=input.value;const hits=g?search(g,query):[];renderer.found=hits.length?new Set(hits.map(n=>n.id)):null;renderer.paint();
results.replaceChildren(...hits.map(n=>{const b=el('button','',()=>{if(tab&&tab!=='impact')tab='details';closeDrawer();goTo(n.id).then(drawPanel)});b.append(el('span',n.name),el('small',TYPES[n.type]+(n.path&&n.path!==n.name?' · '+n.path:'')));return b}),...query&&!hits.length?[el('small','Nessun risultato.')]:[])};
input.oninput=run;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}};
const checks=(title,key,entries)=>{const d=el('details','');d.dataset.k=key;d.append(el('summary',title));for(const[value,text,color]of entries){const l=el('label',' '+text),b=el('input',''),dot=el('i','');b.type='checkbox';b.checked=!filters[key].includes(value);
b.onchange=()=>{filters[key]=b.checked?filters[key].filter(x=>x!==value):[...filters[key],value];drawLegend();show()};if(color)dot.style.background=color;l.prepend(b,...color?[dot]:[]);d.append(l)}return d};
const c=colors(S.set.accent),open=new Set([...panel.querySelectorAll('details[open]')].map(d=>d.dataset.k));
const folders=g?g.nodes.filter(n=>n.type==='folder').map(n=>n.path).sort():[];
const only=el('label',' Solo dipendenze circolari'),cb=el('input','');cb.type='checkbox';cb.checked=filters.cycles;cb.onchange=()=>{filters.cycles=cb.checked;show()};only.prepend(cb);
const rules=el('details','');rules.dataset.k='exclude';const text=el('textarea','');text.value=exclude().join('\n');text.ariaLabel='File e cartelle esclusi dall’analisi';
rules.append(el('summary','Esclusioni'),el('small','Un nome per riga; * sostituisce qualsiasi testo.'),text,row(el('button','Salva',()=>{setExclude(text.value.split('\n').map(x=>x.trim()).filter(Boolean))}),el('button','Predefinite',()=>{text.value=DEFAULT_EXCLUDE.join('\n')})));
panel.replaceChildren(input,results,...g?[
checks('Tipo di nodo','types',Object.entries(TYPES).map(([k,v])=>[k,v,c.nodes[k]])),
checks('Tipo di collegamento','edges',Object.entries(EDGES).map(([k,v])=>[k,v,c.edges[k]])),
checks('Affidabilità','certainty',Object.entries(CERTAINTY)),
checks('Linguaggio','langs',Object.keys(g.stats.languages).map(l=>[l,l])),
el('small','Cartella'),choice('Cartella',[['','Tutte'],...folders.map(f=>[f,f])],folders.includes(filters.folder)?filters.folder:(filters.folder=''),v=>{filters.folder=v;show()}),
el('small','Dipendenze'),choice('Dipendenze',[['all','Interne ed esterne'],['internal','Solo interne'],['external','Solo esterne']],filters.scope,v=>{filters.scope=v;show()}),only,
el('small','Scorciatoie: Alt+← e Alt+→ per la cronologia, Esc per togliere la selezione.')]:[],rules);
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
if(!root)return;const changedGraph=state.graph!==seen;seen=state.graph;
if(!state.graph){current=drawn=null;renderer.set({nodes:[],edges:[]},{});drawPanel();crumbs()}
else if(changedGraph){memo.versions=null;renderer.highlight=null;trail=trail.filter(i=>state.graph.nodes.some(n=>n.id===i));at=trail.length-1}
if(visible()){if(changedGraph){drawSideArch();if(state.graph)show()}paintState()}else if(changedGraph&&state.graph)drawn=drawn&&'stale:'+drawn});
on('side',()=>{toggle();if(visible()&&state.graph&&current===null)show();else if(visible()&&drawn?.startsWith?.('stale:')){drawn=drawn.slice(6);show()}});
on('project:switched',()=>{positions={};filters=emptyFilters();choices=new Map();query='';current=drawn=seen=null;mode='overview';selected=target=tab=null;trail=[];at=-1;memo=fresh();if(renderer){renderer.found=null;renderer.selected=null;renderer.marked=new Set();renderer.highlight=null;ui_.syncNear()}});
