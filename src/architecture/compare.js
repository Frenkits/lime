// Confronto tra due analisi: cosa è cambiato tra una copia dei file e un'altra.
import {SYMBOL} from './style.js';
export function compare(before,after){
const index=g=>{const byId=new Map(g.nodes.map(n=>[n.id,n]));const label=id=>{const n=byId.get(id);return!n?id:n.type==='file'||n.type==='folder'?n.path:n.path?n.name+' · '+n.path:n.name};
return{byId,label,files:new Map(g.nodes.filter(n=>n.type==='file').map(n=>[n.path,n])),symbols:new Set(g.nodes.filter(n=>SYMBOL.test(n.type)).map(n=>n.id)),
deps:new Set(g.nodes.filter(n=>n.type==='external').map(n=>n.name)),links:new Map(g.edges.filter(e=>e.type!=='contains'&&e.type!=='defines').map(e=>[label(e.from)+' → '+label(e.to)+' ('+e.type+')',e])),
cycles:new Set(g.cycles.map(c=>c.files.map(label).sort().join(' ↔ ')))}};
const a=index(before),b=index(after),only=(x,y)=>[...x.keys()].filter(k=>!y.has(k)).sort();
const metrics=[['File',before.stats.files,after.stats.files],['Funzioni',before.stats.functions,after.stats.functions],['Classi',before.stats.classes,after.stats.classes],['Dipendenze esterne',before.stats.dependencies,after.stats.dependencies],['Collegamenti',before.stats.links,after.stats.links],['Cicli',before.stats.cycles,after.stats.cycles],
['Punteggio di salute',before.health.score,after.health.score],...after.health.metrics.map(m=>[m.name,before.health.metrics.find(x=>x.name===m.name)?.score??null,m.score])];
return{sections:[
['File aggiunti',only(b.files,a.files)],['File eliminati',only(a.files,b.files)],['File modificati',[...b.files].filter(([p,n])=>a.files.has(p)&&a.files.get(p).hash!==n.hash).map(x=>x[0]).sort()],
['Dipendenze esterne aggiunte',only(b.deps,a.deps)],['Dipendenze esterne rimosse',only(a.deps,b.deps)],
['Funzioni e classi nuove',only(b.symbols,a.symbols).map(b.label)],['Funzioni e classi rimosse',only(a.symbols,b.symbols).map(a.label)],
['Relazioni aggiunte',only(b.links,a.links)],['Relazioni rimosse',only(a.links,b.links)],
['Nuovi cicli',only(b.cycles,a.cycles)],['Cicli risolti',only(a.cycles,b.cycles)]],metrics}}
export function compareMarkdown(result,names){const m=['# Confronto dell’architettura','','Da **'+names[0]+'** a **'+names[1]+'**.','','## Metriche','','| Metrica | Prima | Dopo |','| --- | --- | --- |',...result.metrics.map(([n,a,b])=>'| '+n+' | '+(a??'—')+' | '+(b??'—')+' |'),''];
for(const[title,items]of result.sections)m.push('## '+title+' ('+items.length+')','',...(items.length?items.map(x=>'- `'+String(x).replace(/`/g,'')+'`'):['Nessuno.']),'');return m.join('\n')}
