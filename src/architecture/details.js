// ArchitectureDetails: il pannello di ciò che è selezionato.
import {el,row} from '../ui/components.js';
import {TYPES,SYMBOL,CERTAINTY} from './style.js';
import {callDepth,startup} from './relations.js';
const size=b=>b<1024?b+' byte':(b/1024).toFixed(1)+' KB';
export function details(graph,id,{open,go,mark,impact}){const byId=new Map(graph.nodes.map(n=>[n.id,n])),n=byId.get(id);if(!n)return null;
const box=el('div','',null,'arch-section');const info=(k,v)=>v!==undefined&&v!==''&&box.append(row(el('small',k),el('span',String(v))));
const list=(title,items,none)=>{if(!items.length&&!none)return;const d=el('details','');d.open=items.length<=12;d.append(el('summary',title+' ('+items.length+')'));
for(const it of items.slice(0,200))d.append(it.id&&byId.has(it.id)?el('button',it.text,()=>go(it.id),'link'):el('div',it.text,null,'item'));
if(items.length>200)d.append(el('small','…e altri '+(items.length-200)));if(!items.length)d.append(el('small',none));box.append(d)};
const label=x=>x.type==='file'||x.type==='folder'?x.path:x.path?x.name+' · '+x.path:x.name;
const out=types=>graph.edges.filter(e=>e.from===id&&types.test(e.type)),into=types=>graph.edges.filter(e=>e.to===id&&types.test(e.type));
const marks=e=>(e.certainty!=='verified'?' ('+CERTAINTY[e.certainty].toLowerCase()+')':'')+(e.lazy?' · caricato su richiesta':'')+(e.conditional?' · condizionale':'')+(e.typeOnly?' · solo tipi':'')+(e.cycle?' ⟳':'');
const from=(es,side='to')=>es.map(e=>({id:e[side],text:label(byId.get(e[side]))+(e.lines[0]?':'+e.lines[0]:'')+marks(e)}));
const ids=list_=>list_.map(x=>({id:x,text:label(byId.get(x))}));
box.append(el('h3',n.name),el('small',(n.component?'Componente · ':n.hook?'Hook · ':'')+TYPES[n.type]));
if(n.entry)box.append(el('p',(n.entry==='verified'?'Punto di ingresso':'Probabile punto di ingresso')+': '+n.why+'.','tag'));
if(n.cycle)box.append(el('p','Fa parte di una dipendenza circolare.','tag bad'));
if(n.unused)box.append(el('p','Potenzialmente inutilizzato: nessun percorso dai punti di ingresso arriva qui (un caricamento dinamico non si può escludere).','tag warn'));
if(n.isolated)box.append(el('p','Isolato: non importa nulla e nessuno lo importa.','tag warn'));
if(n.uncalled)box.append(el('p','Mai richiamata nel codice analizzato (probabile, non certo).','tag warn'));
if(n.duplicate)box.append(el('p',n.type==='file'?'Esiste un altro file identico.':'Esiste un’altra funzione con lo stesso corpo.','tag warn'));
const actions=row();if(n.path&&(n.type==='file'||n.line))actions.append(el('button','Apri nell’Editor',()=>open(n.path,n.line),'p'));actions.append(el('button','Analizza impatto',()=>impact(n.id)));box.append(actions);
if(n.type==='file'){info('Percorso',n.path);info('Linguaggio',n.lang||'non supportato');info('Dimensione',size(n.size));info('Righe',n.lines);if(n.maxCx){info('Complessità massima',n.maxCx);info('Complessità totale',n.cx)}info('Usato da',n.in+' file');info('Dipende da',n.out);
if(n.skip)box.append(el('p','Non analizzato: '+n.skip+'.','tag warn'));for(const e of(n.errors||[]).slice(0,5))box.append(el('p','Errore riga '+e.line+': '+e.message,'tag bad'));
list('Funzioni e classi',graph.nodes.filter(x=>x.path===n.path&&SYMBOL.test(x.type)).map(x=>({id:x.id,text:x.name+':'+x.line})),'Nessuna.');
list('Import',from(out(/^(import|asset)$/)),'Nessuno.');
list('Export',n.exports.map(text=>({text})),'Nessuno.');
list('Usato da',from(into(/^(import|reexport|asset)$/),'from'),'Nessun file lo importa.');
if(n.entry){const s=startup(graph,id);list('Caricati all’avvio',ids(s.eager),'Nessuno.');list('Caricati dopo, su richiesta',ids(s.later));
if(s.path.length>2){box.append(el('button','Mostra il percorso di avvio più lungo ('+s.path.length+' passi)',()=>mark(s.path)))}}}
else if(SYMBOL.test(n.type)){info('File',n.path);info('Riga',n.line+(n.endLine>n.line?'–'+n.endLine:''));
if(n.cx){info('Parametri',n.params.join(', ')||'nessuno');info('Complessità ciclomatica',n.cx)}if(n.base)info('Estende',n.base);info('Usata da',n.in);info('Usa',n.out);
if(n.type!=='function')list('Contiene',from(out(/^defines$/)));
list('Chiama',from(out(/^(call|render)$/)),'Nessuna chiamata determinabile.');
list('Chiamata o usata da',from(into(/^(call|use|render)$/),'from'),'Nessun uso determinabile.');
list('Eredita o implementa',from(out(/^(extends|implements)$/)));list('Ereditata o implementata da',from(into(/^(extends|implements)$/),'from'));
const chain=callDepth(graph,id);if(chain.length){list('Catena di chiamate più lunga (profondità '+chain.length+')',ids(chain));box.append(el('button','Mostra la catena sulla mappa',()=>mark([id,...chain])))}}
else if(n.type==='external'){info('Tipo',n.kind+(n.dep?' ('+n.dep+')':''));info('Versione dichiarata',n.version||'non indicata');if(n.kind==='pacchetto')info('Versione installata',n.installed||'non disponibile (serve package-lock.json)');if(n.versions)info('Versioni presenti',n.versions.join(', '));
if(n.unusedDep)box.append(el('p','Dichiarata in "dependencies" ma nessun file la importa (può servire a strumenti o configurazioni).','tag warn'));
list('Usata da',from(into(/^(import|reexport|asset)$/),'from'),'Nessun import trovato.');if(n.transitive)list('Dipendenze transitive',n.transitive.map(text=>({text})),'Nessuna.')}
else if(n.type==='unresolved'){box.append(el('p',n.why,'tag warn'));list('Richiesto da',from(into(/./),'from'))}
else if(n.type==='folder'){info('Percorso',n.path);const m=graph.modules.find(m=>m.name===n.path);if(m){info('File di codice',m.files);info('Righe',m.lines);info('Complessità totale',m.cx);info('Collegamenti interni',m.inside);info('Verso altri moduli',m.out);info('Da altri moduli',m.in)}list('Contenuto',from(out(/^contains$/)))}
if(n.unknown)list('Non determinabili',n.unknown.map(text=>({text})));
return box}
