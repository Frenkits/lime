// ArchitectureSearch: nome, percorso, più parole insieme e iniziali (ds → drawSide). I migliori per primi.
const initials=name=>(name.match(/^[a-z0-9]|[A-Z]|(?<=[_\-.])[a-z0-9]/g)||[]).join('').toLowerCase();
export function search(graph,query,limit=40){const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);if(!words.length)return[];const q=words.join(' ');
const score=n=>{const name=n.name.toLowerCase(),all=name+' '+(n.path||'').toLowerCase();
if(name===q)return 0;if(name.startsWith(q))return 1;if(name.includes(q))return 2;if(words.every(w=>all.includes(w)))return 3;if(words.length===1&&q.length>1&&initials(n.name).startsWith(q))return 4;return 9};
return graph.nodes.map(n=>[score(n),n]).filter(([s])=>s<9).sort((a,b)=>a[0]-b[0]||(b[1].in||0)-(a[1].in||0)||a[1].name.localeCompare(b[1].name)).slice(0,limit).map(x=>x[1])}
