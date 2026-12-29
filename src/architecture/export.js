// ArchitectureExport: crea file da scaricare, senza toccare il progetto.
import {SHAPE,EDGES,TYPES,colors,radius,dashed,edgeColor,outline} from './style.js';
import {draw,bounds} from './renderer.js';
const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function toSVG(view,pos,accent){const c=colors(accent),b=bounds(view.nodes,pos),w=b[2]-b[0],h=b[3]-b[1],out=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b[0]} ${b[1]} ${w} ${h}" width="${Math.round(w)}" height="${Math.round(h)}" font-family="sans-serif" font-size="12">`,`<rect x="${b[0]}" y="${b[1]}" width="${w}" height="${h}" fill="${c.bg}"/>`];
for(const e of view.edges){const p=pos[e.from],q=pos[e.to];if(p&&q&&e.from!==e.to)out.push(`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${edgeColor(e,c)}"${dashed(e)?' stroke-dasharray="6 5"':''}><title>${x(EDGES[e.type])}</title></line>`)}
for(const n of view.nodes){const p=pos[n.id];if(!p)continue;const r=radius(n),pts=outline(SHAPE[n.type],r),color=n.cycle?c.cycle:c.nodes[n.type],style=`fill="${c.panel}" stroke="${color}" stroke-width="${n.entry?4:1.6}"`;
out.push(pts?`<polygon points="${pts.map(([a,d])=>(p[0]+a).toFixed(1)+','+(p[1]+d).toFixed(1)).join(' ')}" ${style}/>`:`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" ${style}/>`,`<text x="${p[0]}" y="${p[1]+r+14}" text-anchor="middle" fill="${c.text}">${x(n.name)}</text>`)}
return out.join('\n')+'\n</svg>\n'}
export function toPNG(view,pos,accent){const c=colors(accent),b=bounds(view.nodes,pos),w=b[2]-b[0],h=b[3]-b[1],s=Math.min(2,8000/w,8000/h,Math.sqrt(24e6/(w*h)));
const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*s));cv.height=Math.max(1,Math.round(h*s));const g=cv.getContext('2d');g.fillStyle=c.bg;g.fillRect(0,0,cv.width,cv.height);g.setTransform(s,0,0,s,-b[0]*s,-b[1]*s);
draw(g,{...view,pos,c,scale:1});return new Promise((ok,no)=>cv.toBlob(o=>o?ok(o):no(new Error('immagine troppo grande: filtra la mappa e riprova.')),'image/png'))}
export const toJSON=(graph,meta)=>JSON.stringify({format:'lime-architecture',version:1,...meta,stats:graph.stats,nodes:graph.nodes,edges:graph.edges,cycles:graph.cycles,unused:graph.unused},null,2);
export function toMarkdown(graph,meta){const byId=new Map(graph.nodes.map(n=>[n.id,n])),s=graph.stats,m=['# Architettura di '+meta.project,'','Analisi del '+meta.analyzedAt+', generata da LIME Architecture Map.',''];
const sec=(t,lines,none)=>{m.push('## '+t,'',...(lines.length?lines:[none]),'')};const code=t=>'`'+String(t).replace(/`/g,'')+'`';const name=id=>code(byId.get(id)?.path||byId.get(id)?.name||id);
sec('Numeri',[`- File: ${s.files} in ${s.folders} cartelle`,`- Funzioni e metodi: ${s.functions}, classi: ${s.classes}`,`- Dipendenze esterne: ${s.dependencies}, collegamenti: ${s.links}`,`- Dipendenze circolari: ${s.cycles}`,'- Linguaggi: '+Object.entries(s.languages).map(([l,n])=>l+' ('+n+')').join(', ')]);
sec('Punti di ingresso',graph.nodes.filter(n=>n.entry).map(n=>`- ${code(n.path)}: ${n.why}${n.entry==='probable'?' (probabile)':''}`),'Nessuno riconosciuto.');
const files=graph.nodes.filter(n=>n.type==='file').sort((a,b)=>a.path.localeCompare(b.path));
m.push('## File','');for(const f of files){const id=f.id,deps=graph.edges.filter(e=>e.from===id&&/^(import|reexport|asset)$/.test(e.type)),syms=graph.nodes.filter(n=>n.path===f.path&&/function|method|class/.test(n.type));
m.push('### '+f.path,'',`${f.lang||'Non supportato'}, ${f.lines} righe.${f.skip?' Non analizzato: '+f.skip+'.':''}`);
if(syms.length)m.push('- Definisce: '+syms.map(n=>code(n.name)).join(', '));
if(deps.length)m.push('- Dipende da: '+deps.map(e=>name(e.to)+(e.certainty==='verified'?'':e.certainty==='potential'?' (potenziale)':' (non determinabile)')).join(', '));m.push('')}
sec('Dipendenze esterne',graph.nodes.filter(n=>n.type==='external').map(n=>`- ${code(n.name)}${n.version?' '+n.version:''}: ${n.kind}${n.dep?', '+n.dep:''}`),'Nessuna.');
sec('Dipendenze circolari (verificate)',graph.cycles.map(c=>'- '+c.path.map(name).join(' → ')),'Nessuna.');
sec('File potenzialmente inutilizzati',graph.unused.map(id=>'- '+name(id)),'Nessuno.');
sec('Limiti dell’analisi',['- Le chiamate risolte solo durante l’esecuzione (callback, nomi calcolati, oggetti passati come parametro) non compaiono.','- I collegamenti "potenziali" sono probabili, non dimostrati.']);
return m.join('\n')}
export function download(name,data,type){const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
