// ArchitectureDetails: il pannello di ciò che è selezionato.
import {el,row} from '../ui/components.js';
import {TYPES} from './style.js';
const size=b=>b<1024?b+' byte':(b/1024).toFixed(1)+' KB';
export function details(graph,id,{open,go,close}){const byId=new Map(graph.nodes.map(n=>[n.id,n])),n=byId.get(id);if(!n)return null;
const box=el('div','');const info=(k,v)=>v!==undefined&&v!==''&&box.append(row(el('small',k),el('span',String(v))));
const list=(title,items,none)=>{if(!items.length&&!none)return;const d=el('details','');d.open=items.length<=12;d.append(el('summary',title+' ('+items.length+')'));
for(const it of items.slice(0,200))d.append(it.id&&byId.has(it.id)?el('button',it.text,()=>go(it.id),'link'):el('div',it.text,null,'item'));
if(!items.length)d.append(el('small',none));box.append(d)};
const label=x=>x.type==='file'?x.path:x.type==='external'||x.type==='unresolved'?x.name:x.name+' · '+x.path;
const out=types=>graph.edges.filter(e=>e.from===id&&types.test(e.type)),into=types=>graph.edges.filter(e=>e.to===id&&types.test(e.type));
const mark=e=>(e.certainty==='potential'?' (potenziale)':e.certainty==='unknown'?' (non determinabile)':'')+(e.cycle?' ⟳':'');
const from=(es,side='to')=>es.map(e=>({id:e[side],text:label(byId.get(e[side]))+(e.lines[0]?':'+e.lines[0]:'')+mark(e)}));
box.append(row(el('h3',n.name),el('button','×',close)),el('small',(n.component?'Componente · ':'')+TYPES[n.type]));
if(n.entry)box.append(el('p',(n.entry==='verified'?'Punto di ingresso':'Probabile punto di ingresso')+': '+n.why+'.','tag'));
if(n.cycle)box.append(el('p','Fa parte di una dipendenza circolare.','tag bad'));
if(n.unused)box.append(el('p','Potenzialmente inutilizzato: nessun percorso dai punti di ingresso arriva qui (un caricamento dinamico non si può escludere).','tag warn'));
if(n.path&&(n.type==='file'||n.line))box.append(el('button','Apri nell’Editor',()=>open(n.path,n.line),'p'));
if(n.type==='file'){info('Percorso',n.path);info('Linguaggio',n.lang||'non supportato');info('Dimensione',size(n.size));info('Righe',n.lines);
if(n.skip)box.append(el('p','Non analizzato: '+n.skip+'.','tag warn'));for(const e of(n.errors||[]).slice(0,5))box.append(el('p','Errore riga '+e.line+': '+e.message,'tag bad'));
list('Funzioni e classi',graph.nodes.filter(x=>x.path===n.path&&/function|method|class/.test(x.type)).map(x=>({id:x.id,text:x.name+':'+x.line})),'Nessuna.');
list('Import',from(out(/^(import|asset)$/)),'Nessuno.');
list('Export',n.exports.map(text=>({text})),'Nessuno.');
list('Usato da',from(into(/^(import|reexport|asset)$/),'from'),'Nessun file lo importa.')}
else if(/function|method|class/.test(n.type)){info('File',n.path);info('Riga',n.line+(n.endLine>n.line?'–'+n.endLine:''));
if(n.type!=='class')info('Parametri',n.params.join(', ')||'nessuno');if(n.base)info('Estende',n.base);
if(n.type==='class')list('Metodi',from(out(/^defines$/)),'Nessuno.');
list('Chiama',from(out(/^(call|render)$/)),'Nessuna chiamata determinabile.');
list('Chiamata o usata da',from(into(/^(call|use|render|extends)$/),'from'),'Nessun uso determinabile.')}
else if(n.type==='external'){info('Tipo',n.kind+(n.dep?' ('+n.dep+')':''));info('Versione',n.version||'non indicata');list('Usata da',from(into(/^(import|reexport|asset)$/),'from'),'Dichiarata ma nessun import trovato.')}
else if(n.type==='unresolved'){box.append(el('p',n.why,'tag warn'));list('Richiesto da',from(into(/./),'from'))}
else if(n.type==='folder'){info('Percorso',n.path);list('Contenuto',from(out(/^contains$/)))}
if(n.unknown)list('Non determinabili',n.unknown.map(text=>({text})));
return box}
