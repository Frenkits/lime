// ArchitectureSearch: per nome o percorso, con i risultati migliori per primi.
export function search(graph,query,limit=40){const q=query.trim().toLowerCase();if(!q)return[];
const score=n=>{const name=n.name.toLowerCase();return name===q?0:name.startsWith(q)?1:name.includes(q)?2:n.path?.toLowerCase().includes(q)?3:9};
return graph.nodes.map(n=>[score(n),n]).filter(([s])=>s<9).sort((a,b)=>a[0]-b[0]||a[1].name.localeCompare(b[1].name)).slice(0,limit).map(x=>x[1])}
