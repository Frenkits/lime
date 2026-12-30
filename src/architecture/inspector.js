// I pannelli a destra della mappa: dettagli, salute, problemi, impatto, confronto e assistente AI.
import {el,row} from '../ui/components.js';
import {TYPES} from './style.js';
import {details} from './details.js';
import {impact,route} from './relations.js';
import {ACTIONS,ABOUT} from './ai.js';
export const PANELS={details:'Dettagli',health:'Salute',issues:'Problemi',impact:'Impatto',compare:'Confronta',ai:'AI'};
const names=graph=>{const byId=new Map(graph.nodes.map(n=>[n.id,n]));return{byId,label:id=>{const n=byId.get(id);return!n?id:n.type==='file'||n.type==='folder'?n.path:n.path?n.name+' · '+n.path:n.name}}};
const section=(...c)=>{const d=el('div','',null,'arch-section');d.append(...c);return d};
const links=(ids,ctx,label,max=12)=>ids.slice(0,max).map(id=>el('button',label(id),()=>ctx.go(id),'link')).concat(ids.length>max?[el('small','…e altri '+(ids.length-max))]:[]);
function selectionPanel(ctx){const{graph,marked,selected}=ctx,{label}=names(graph);
if(marked.length>1){const box=section(el('h3',marked.length+' elementi selezionati'),...links(marked,ctx,label,30));
if(marked.length===2){const r=route(graph,marked[0],marked[1]);box.append(el('h4','Percorso tra i due'));
if(!r)box.append(el('p','Nessun collegamento trovato tra i due.','tag warn'));else{box.append(el('p',(r.directed?(r.reversed?'Il secondo dipende dal primo.':'Il primo dipende dal secondo.'):'Sono collegati solo passando da elementi comuni, non uno dall’altro.')+(r.sure?' Percorso certo.':' Contiene passaggi non certi.'),'tag'),...links(r.path,ctx,label,20),el('button','Mostra il percorso sulla mappa',()=>ctx.mark(r.path),'p'))}}
return box}
const card=selected&&details(graph,selected,{open:ctx.open,go:ctx.go,mark:ctx.mark,impact:id=>ctx.show('impact',id)});
if(card){if(ctx.pathFrom===selected)card.prepend(el('p','Ora scegli il secondo elemento, sulla mappa o dalla ricerca.','tag'),el('button','Annulla',()=>ctx.startPath(null)));else card.append(el('button','Percorso da qui verso…',()=>ctx.startPath(selected)))}
return card||section(el('p','Seleziona un elemento sulla mappa o dalla ricerca. Con Maiusc + clic ne selezioni due e vedi il percorso che li unisce.'))}
function healthPanel(ctx){const{graph}=ctx,h=graph.health,{label}=names(graph);
const box=section(el('h3','Architecture Health Score'),el('div',h.score===null?'—':h.score+' / 100',null,'arch-score'),el('small',h.note));
for(const m of h.metrics){const d=el('details',''),s=el('summary',''),bar=el('progress','');bar.max=100;bar.value=m.score??0;s.append(el('span',m.name),el('b',m.score===null?'n.d.':String(m.score)),bar);
d.append(s,el('div',m.value),el('small','Formula: '+m.formula),el('small','Affidabilità '+m.reliability),...links(m.items,ctx,label,8),...m.items.length?[el('button','Mostra sulla mappa',()=>ctx.mark(m.items))]:[]);box.append(d)}
const top=(title,filter)=>{const list=graph.nodes.filter(filter).sort((a,b)=>b.in-a.in).slice(0,8);if(!list.length)return;const d=el('details','');d.append(el('summary',title),...list.map(n=>el('button',label(n.id)+' · usato da '+n.in,()=>ctx.go(n.id),'link')));box.append(d)};
top('File più centrali',n=>n.type==='file'&&n.in>1);top('Funzioni più usate',n=>(n.type==='function'||n.type==='method')&&!n.component&&n.in>1);top('Componenti riutilizzati',n=>n.component&&n.in>1);
if(graph.modules.length>1){const t=el('table','');const tr=(cells,tag='td')=>{const r=el('tr','');r.append(...cells.map(c=>el(tag,String(c))));return r};t.append(tr(['Modulo','File','Righe','Dentro','Fuori'],'th'),...graph.modules.slice(0,12).map(m=>tr([m.name,m.files,m.lines,m.inside,m.in+m.out])));box.append(el('h4','Moduli'),t,el('small','"Dentro": collegamenti tra file dello stesso modulo. "Fuori": da e verso altri moduli.'))}
return box}
function issuesPanel(ctx){const{graph}=ctx,{label}=names(graph),box=section(el('h3','Architecture Insights'),el('small',graph.insights.length?graph.insights.length+' tipi di problema, dal più urgente.':'Nessun problema trovato con le regole attuali.'));
for(const i of graph.insights){const d=el('details',''),s=el('summary','');s.append(el('span',i.priority,null,'pri '+i.priority),el('span',i.title+' ('+i.count+')'));
d.append(s,el('p',i.why),el('p','Impatto: '+i.impact),el('p','Soluzione: '+i.fix),el('small',i.certainty==='verified'?'Dimostrato dal codice.':'Da verificare: è una deduzione.'),...links(i.items,ctx,label,10),
row(el('button','Mostra sulla mappa',()=>ctx.mark(i.items)),el('button','Chiedi all’AI',()=>ctx.ask('Come risolvo il problema "'+i.title+'" in: '+i.items.slice(0,8).map(label).join(', ')+'?'))));box.append(d)}
const packages=graph.nodes.filter(n=>n.kind==='pacchetto');
if(packages.length){box.append(el('h4','Librerie obsolete'),el('small','Il codice da solo non lo dice. Questo controllo invia al registro npm i nomi delle '+packages.length+' librerie, nient’altro.'),el('button',ctx.checking?'Controllo in corso…':'Controlla versioni su npm',ctx.checkVersions));
for(const v of ctx.versions||[])box.append(el('div',v.name+': '+(v.installed||v.declared||'?')+(v.latest?' → ultima '+v.latest:'')+' · '+v.status,null,'item'+(v.deprecated?' bad':'')))}
return box}
function impactPanel(ctx){const{graph,target}=ctx,{byId,label}=names(graph),n=byId.get(target||ctx.selected);
if(!n)return section(el('h3','Impact Analysis'),el('p','Seleziona un file, una funzione, una classe o un componente.'));
const r=impact(graph,n.id),sure=r.dependents.filter(d=>d.sure),maybe=r.dependents.filter(d=>!d.sure);
const box=section(el('h3','Se cambi '+n.name),el('small',TYPES[n.type]+(n.path?' · '+n.path:'')),el('p',sure.length+' elementi dipendono da qui in modo dimostrabile, '+maybe.length+' solo forse. File potenzialmente interessati: '+r.files.length+'.','tag'),
el('button','Evidenzia sulla mappa',()=>ctx.mark(n.type==='file'||n.type==='folder'?[n.id,...r.files]:[n.id,...r.dependents.map(d=>d.id)]),'p'));
const group=(title,items,open)=>{const d=el('details','');d.open=open;d.append(el('summary',title+' ('+items.length+')'));
for(const x of items.slice(0,150)){const b=el('button','',()=>ctx.go(x.id),'link');b.append(el('span',label(x.id)),el('small',(x.distance===1?'diretto':'indiretto, '+x.distance+' passi')+(x.path?' · '+[...x.path].map(i=>byId.get(i)?.name).join(' → '):'')));d.append(b)}
if(!items.length)d.append(el('small','Nessuno.'));box.append(d)};
group('Impatto dimostrabile',sure,true);group('Impatto ipotetico',maybe,maybe.length<8);group('Da cosa dipende',r.dependencies,false);
box.append(el('small','L’analisi è statica: chiamate decise in esecuzione possono non comparire.'));return box}
function comparePanel(ctx){const box=section(el('h3','Architecture Comparison'),el('small','Confronta due copie del progetto: gli snapshot di LIME o lo stato attuale.'));
const pick=(label,key,fallback)=>{const s=el('select','');s.ariaLabel=label;s.add(new Option('Stato attuale','now'));ctx.snaps.forEach((x,i)=>s.add(new Option(x.label+' · '+x.time,String(i))));s.value=ctx.pair[key]??fallback;ctx.pair[key]=s.value;s.onchange=()=>ctx.pair[key]=s.value;box.append(el('small',label),s)};
pick('Prima','a',ctx.snaps.length?'0':'now');pick('Dopo','b','now');
box.append(row(el('button',ctx.comparing?'Confronto in corso…':'Confronta ora',ctx.compare,'p'),el('button','Fotografa ora',ctx.takeSnapshot)));
if(!ctx.snaps.length)box.append(el('small','Non ci sono ancora snapshot: premi "Fotografa ora", modifica il progetto e torna qui.'));
const r=ctx.comparison;if(!r)return box;
const t=el('table','');for(const[name,a,b]of[['Metrica','Prima','Dopo'],...r.metrics]){const tr=el('tr','');tr.append(el('td',name),el('td',String(a??'—')),el('td',String(b??'—'),null,a!==b&&name!=='Metrica'?'changed':''));t.append(tr)}box.append(t);
for(const[title,items]of r.sections){if(!items.length)continue;const d=el('details','');d.append(el('summary',title+' ('+items.length+')'),...items.slice(0,100).map(x=>el('div',x,null,'item')));box.append(d)}
if(r.sections.every(([,i])=>!i.length))box.append(el('p','Nessuna differenza nell’architettura.','tag'));
box.append(el('button','Scarica il report del confronto',ctx.exportComparison));return box}
function aiPanel(ctx){const box=section(el('h3','Architecture Assistant'),el('small','Al modello vanno i dati della mappa, non il codice. Le modifiche restano da approvare.'));
const q=el('textarea','');q.placeholder='Fai una domanda sull’architettura…';q.ariaLabel='Domanda all’assistente';q.value=ctx.question;q.oninput=()=>ctx.question=q.value;
q.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&q.value.trim()){e.preventDefault();ctx.ask(q.value.trim())}};
box.append(q,el('button','Chiedi',()=>q.value.trim()&&ctx.ask(q.value.trim()),'p'));
if(ctx.answer){box.append(el('h4',ctx.answer.label));if(ctx.answer.busy)box.append(el('p','Il modello sta rispondendo…','tag'),el('button','Annulla richiesta',ctx.cancelAI));
else{box.append(el('pre',ctx.answer.error?'Richiesta non riuscita: '+ctx.answer.error:ctx.answer.text||'Nessuna risposta.'));
if(ctx.answer.proposal)box.append(el('button','Rivedi e approva le modifiche',ctx.review,'p'));
const cited=ctx.graph.nodes.filter(n=>n.type==='file'&&ctx.answer.text?.includes(n.path)).map(n=>n.id);if(cited.length)box.append(el('small','File citati'),...links(cited,ctx,names(ctx.graph).label,10))}}
const d=el('details','');d.open=!ctx.answer;d.append(el('summary','Azioni pronte'),...Object.keys(ACTIONS).map(a=>el('button',a,()=>ctx.ask(a),'link')),...ctx.selected?Object.keys(ABOUT).map(a=>el('button',a,()=>ctx.ask(a),'link')):[]);box.append(d);return box}
export function inspector(kind,ctx){return({details:selectionPanel,health:healthPanel,issues:issuesPanel,impact:impactPanel,compare:comparePanel,ai:aiPanel})[kind](ctx)}
