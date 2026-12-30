// ArchitectureExport: crea file da scaricare, senza toccare il progetto.
import {SHAPE,EDGES,TYPES,CERTAINTY,SYMBOL,colors,radius,dashed,edgeColor,outline} from './style.js';
import {draw,bounds} from './renderer.js';
const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function toSVG(view,pos,accent,tint){const c=colors(accent),b=bounds(view.nodes,pos),w=b[2]-b[0],h=b[3]-b[1],out=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b[0]} ${b[1]} ${w} ${h}" width="${Math.round(w)}" height="${Math.round(h)}" font-family="sans-serif" font-size="12">`,`<rect x="${b[0]}" y="${b[1]}" width="${w}" height="${h}" fill="${c.bg}"/>`];
for(const e of view.edges){const p=pos[e.from],q=pos[e.to];if(p&&q&&e.from!==e.to)out.push(`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${edgeColor(e,c)}"${dashed(e)?' stroke-dasharray="6 5"':''}><title>${x(EDGES[e.type])}: ${CERTAINTY[e.certainty]}</title></line>`)}
for(const n of view.nodes){const p=pos[n.id];if(!p)continue;const r=radius(n),pts=outline(SHAPE[n.type],r),color=tint?tint(n):n.cycle?c.cycle:c.nodes[n.type],style=`fill="${c.panel}" stroke="${color}" stroke-width="${n.entry?4:1.6}"`;
out.push(pts?`<polygon points="${pts.map(([a,d])=>(p[0]+a).toFixed(1)+','+(p[1]+d).toFixed(1)).join(' ')}" ${style}/>`:`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" ${style}/>`,`<text x="${p[0]}" y="${p[1]+r+14}" text-anchor="middle" fill="${c.text}">${x(n.name)}</text>`)}
return out.join('\n')+'\n</svg>\n'}
export function toPNG(view,pos,accent,tint){const c=colors(accent),b=bounds(view.nodes,pos),w=b[2]-b[0],h=b[3]-b[1],s=Math.min(2,8000/w,8000/h,Math.sqrt(24e6/(w*h)));
const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*s));cv.height=Math.max(1,Math.round(h*s));const g=cv.getContext('2d');g.fillStyle=c.bg;g.fillRect(0,0,cv.width,cv.height);g.setTransform(s,0,0,s,-b[0]*s,-b[1]*s);
draw(g,{...view,pos,c,scale:1,tint});return new Promise((ok,no)=>cv.toBlob(o=>o?ok(o):no(new Error('immagine troppo grande: filtra la mappa e riprova.')),'image/png'))}
// Il grafo ridotto a ciò che si vede (modalità e filtri compresi).
export const subset=(graph,view)=>{const ids=new Set(view.nodes.map(n=>n.id)),nodes=graph.nodes.filter(n=>ids.has(n.id)),count=t=>nodes.filter(t).length;
return{...graph,nodes,edges:view.edges.map(({r,...e})=>e),cycles:graph.cycles.filter(c=>c.files.some(f=>ids.has(f))),unused:graph.unused.filter(i=>ids.has(i)),filtered:true,
stats:{...graph.stats,files:count(n=>n.type==='file'),folders:count(n=>n.type==='folder'),functions:count(n=>n.type==='function'||n.type==='method'),classes:count(n=>n.type==='class'),dependencies:count(n=>n.type==='external'),links:view.edges.filter(e=>e.type!=='contains'&&e.type!=='defines').length}}};
export const toJSON=(graph,meta)=>JSON.stringify({format:'lime-architecture',version:2,...meta,filtered:!!graph.filtered,stats:graph.stats,health:graph.health,insights:graph.insights,modules:graph.modules,nodes:graph.nodes,edges:graph.edges,cycles:graph.cycles,unused:graph.unused},null,2);
export function toMermaid(view,limit=250){const id=new Map(),name=n=>{if(!id.has(n))id.set(n,'n'+id.size);return id.get(n)},text=s=>String(s).replace(/["\[\]{}()<>|`]/g,' ').trim()||'?';
const byId=new Map(view.nodes.map(n=>[n.id,n])),edges=view.edges.filter(e=>e.type!=='contains'&&byId.has(e.from)&&byId.has(e.to)),shown=edges.slice(0,limit),out=['flowchart LR'];
const used=new Set(shown.flatMap(e=>[e.from,e.to]));for(const n of view.nodes)if(used.has(n.id)||!edges.length&&id.size<limit)out.push('  '+name(n.id)+'["'+text(n.type==='file'?n.path:n.name)+'"]');
for(const e of shown)out.push('  '+name(e.from)+(e.certainty==='verified'?' --> ':' -.-> ')+name(e.to));
if(edges.length>shown.length)out.push('%% Mostrati '+shown.length+' collegamenti su '+edges.length+': filtra la mappa per un diagramma completo.');return out.join('\n')+'\n'}
const limits=['Le chiamate risolte solo durante l’esecuzione (callback, nomi calcolati, oggetti passati come parametro) non compaiono.','I collegamenti "probabili" e "dinamici" non sono dimostrati.'];
const head=(graph,meta)=>[`File: ${graph.stats.files} in ${graph.stats.folders} cartelle`,`Funzioni e metodi: ${graph.stats.functions}, classi: ${graph.stats.classes}`,`Dipendenze esterne: ${graph.stats.dependencies}, collegamenti: ${graph.stats.links}`,`Dipendenze circolari: ${graph.stats.cycles}`,'Linguaggi: '+Object.entries(graph.stats.languages).map(([l,n])=>l+' ('+n+')').join(', '),...graph.health.score===null?[]:[`Punteggio di salute (intero progetto): ${graph.health.score}/100`]];
export function toMarkdown(graph,meta){const byId=new Map(graph.nodes.map(n=>[n.id,n])),m=['# Architettura di '+meta.project,'','Analisi del '+meta.analyzedAt+', generata da LIME Architecture Map.'+(graph.filtered?' Contiene solo la vista filtrata.':''),''];
const sec=(t,lines,none)=>{m.push('## '+t,'',...(lines.length?lines:[none]),'')};const code=t=>'`'+String(t).replace(/`/g,'')+'`';const name=id=>code(byId.get(id)?.path||byId.get(id)?.name||id);
sec('Numeri',head(graph).map(l=>'- '+l));
sec('Punti di ingresso',graph.nodes.filter(n=>n.entry).map(n=>`- ${code(n.path)}: ${n.why}${n.entry==='probable'?' (probabile)':''}`),'Nessuno riconosciuto.');
sec('Moduli',graph.modules.map(x=>`- ${code(x.name)}: ${x.files} file, ${x.lines} righe, ${x.inside} collegamenti interni, ${x.out} verso altri moduli, ${x.in} da altri moduli`),'Nessuno.');
const files=graph.nodes.filter(n=>n.type==='file').sort((a,b)=>a.path.localeCompare(b.path));
m.push('## File','');for(const f of files){const deps=graph.edges.filter(e=>e.from===f.id&&/^(import|reexport|asset)$/.test(e.type)),syms=graph.nodes.filter(n=>n.path===f.path&&SYMBOL.test(n.type));
m.push('### '+f.path,'',`${f.lang||'Non supportato'}, ${f.lines} righe.${f.skip?' Non analizzato: '+f.skip+'.':''}`);
if(syms.length)m.push('- Definisce: '+syms.map(n=>code(n.name)).join(', '));
if(deps.length)m.push('- Dipende da: '+deps.map(e=>name(e.to)+(e.certainty==='verified'?'':' ('+CERTAINTY[e.certainty].toLowerCase()+')')).join(', '));m.push('')}
sec('Dipendenze esterne',graph.nodes.filter(n=>n.type==='external').map(n=>`- ${code(n.name)}${n.version?' '+n.version:''}${n.installed?' (installata '+n.installed+')':''}: ${n.kind}${n.dep?', '+n.dep:''}`),'Nessuna.');
sec('Dipendenze circolari (verificate)',graph.cycles.map(c=>'- '+c.path.map(name).join(' → ')),'Nessuna.');
sec('File potenzialmente inutilizzati',graph.unused.map(id=>'- '+name(id)),'Nessuno.');
sec('Limiti dell’analisi',limits.map(l=>'- '+l));return m.join('\n')}
export function toIssues(graph,meta){const byId=new Map(graph.nodes.map(n=>[n.id,n])),name=id=>{const n=byId.get(id);return n?(n.path&&n.type!=='file'?n.name+' ('+n.path+')':n.path||n.name):id};
const m=['# Criticità architetturali di '+meta.project,'','Analisi del '+meta.analyzedAt+'.',''];
for(const i of graph.insights)m.push('## '+i.priority+': '+i.title+' ('+i.count+')','','- Perché: '+i.why,'- Impatto: '+i.impact,'- Soluzione: '+i.fix,'- Certezza: '+(i.certainty==='verified'?'dimostrato dal codice':'da verificare'),'- Elementi: '+i.items.map(x=>'`'+name(x)+'`').join(', '),'');
if(!graph.insights.length)m.push('Nessun problema trovato con le regole attuali.','');m.push('## Metriche','',...graph.health.metrics.map(x=>'- '+x.name+': '+(x.score??'n.d.')+' — '+x.value+'. Formula: '+x.formula+'.'),'');return m.join('\n')}
// Report in una sola pagina HTML: mappa, salute, problemi e tabella dei file con ricerca. Nessuna risorsa esterna.
export function toHTML(graph,meta,svg,accent){const byId=new Map(graph.nodes.map(n=>[n.id,n])),name=id=>byId.get(id)?.path||byId.get(id)?.name||id;
const list=items=>items.length?'<ul>'+items.map(i=>'<li>'+i+'</li>').join('')+'</ul>':'<p>Nessuno.</p>';
const files=graph.nodes.filter(n=>n.type==='file').sort((a,b)=>a.path.localeCompare(b.path));
return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Architettura di ${x(meta.project)}</title><style>
body{font:15px/1.5 system-ui,sans-serif;margin:0 auto;max-width:1000px;padding:24px;color:#101411}h1,h2{line-height:1.2}h1{border-bottom:4px solid ${x(accent)};padding-bottom:8px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccd3cc;padding:4px 8px;text-align:left;vertical-align:top}svg{width:100%;height:auto;border-radius:8px}input{width:100%;padding:8px;margin:8px 0;box-sizing:border-box}nav a{margin-right:14px}.map{break-inside:avoid}
@media print{input,nav{display:none}body{padding:0}}</style></head><body>
<h1>Architettura di ${x(meta.project)}</h1><p>Analisi del ${x(meta.analyzedAt)}, generata da LIME Architecture Map.${graph.filtered?' Contiene la vista filtrata: '+x(meta.view)+'.':''}</p>
<nav><a href="#mappa">Mappa</a><a href="#salute">Salute</a><a href="#problemi">Criticità</a><a href="#moduli">Moduli</a><a href="#file">File</a></nav>
<h2>Numeri</h2>${list(head(graph).map(x))}
<h2 id="mappa">Mappa: ${x(meta.view)}</h2><div class="map">${svg||'<p>Nessun diagramma.</p>'}</div>
<h2 id="salute">Salute${graph.health.score===null?'':': '+graph.health.score+'/100'}</h2><p>${x(graph.health.note)}</p><table><tr><th>Metrica</th><th>Punteggio</th><th>Dato</th><th>Formula</th><th>Affidabilità</th></tr>${graph.health.metrics.map(m=>`<tr><td>${x(m.name)}</td><td>${m.score??'n.d.'}</td><td>${x(m.value)}</td><td>${x(m.formula)}</td><td>${x(m.reliability)}</td></tr>`).join('')}</table>
<h2 id="problemi">Criticità</h2>${graph.insights.map(i=>`<h3>${x(i.priority)}: ${x(i.title)} (${i.count})</h3><p>${x(i.why)} <b>Impatto:</b> ${x(i.impact)} <b>Soluzione:</b> ${x(i.fix)} <i>${i.certainty==='verified'?'Dimostrato.':'Da verificare.'}</i></p>${list(i.items.map(v=>x(name(v))))}`).join('')||'<p>Nessuna.</p>'}
<h2 id="moduli">Moduli</h2><table><tr><th>Modulo</th><th>File</th><th>Righe</th><th>Interni</th><th>Uscenti</th><th>Entranti</th></tr>${graph.modules.map(m=>`<tr><td>${x(m.name)}</td><td>${m.files}</td><td>${m.lines}</td><td>${m.inside}</td><td>${m.out}</td><td>${m.in}</td></tr>`).join('')}</table>
<h2 id="file">File</h2><input id="q" placeholder="Filtra i file…" aria-label="Filtra i file"><table id="t"><tr><th>File</th><th>Righe</th><th>Dipende da</th><th>Usato da</th></tr>${files.map(f=>`<tr><td>${x(f.path)}</td><td>${f.lines}</td><td>${graph.edges.filter(e=>e.from===f.id&&/^(import|reexport|asset)$/.test(e.type)).map(e=>x(name(e.to))+(e.certainty==='verified'?'':' ('+CERTAINTY[e.certainty].toLowerCase()+')')).join('<br>')}</td><td>${f.in}</td></tr>`).join('')}</table>
<h2>Limiti dell’analisi</h2>${list(limits.map(x))}
<script>document.getElementById('q').oninput=e=>{const q=e.target.value.toLowerCase();for(const r of[...document.getElementById('t').rows].slice(1))r.hidden=!r.textContent.toLowerCase().includes(q)}</script></body></html>`}
// PDF: si stampa il report, e nella finestra di stampa si sceglie "Salva come PDF".
export function printReport(html){const f=document.createElement('iframe');f.title='Stampa del report';f.setAttribute('sandbox','allow-same-origin allow-modals');f.style.cssText='position:fixed;width:0;height:0;border:0';
f.onload=()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000)};f.srcdoc=html;document.body.append(f)}
export function download(name,data,type){const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
