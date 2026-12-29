// ArchitectureAI: all'AI arrivano i dati dell'analizzatore, non il codice.
// Passa dal motore AI di LIME: eventuali modifiche restano da approvare.
export const ACTIONS={
'Analyze with AI':'Analizza l’architettura: spiegazione, componenti troppo collegati, dipendenze circolari, file potenzialmente inutilizzati, responsabilità da separare, problemi di manutenibilità.',
'Explain Architecture':'Spiega l’architettura del progetto: parti principali, punti di ingresso e come comunicano.',
'Find Circular Dependencies':'Esamina le dipendenze circolari rilevate: spiega perché contano e come si possono spezzare. Se non ce ne sono, dillo.',
'Analyze Project Structure':'Valuta la struttura di cartelle e file: organizzazione, accoppiamento, file troppo grandi o troppo collegati.',
'Suggest Improvements':'Proponi miglioramenti concreti alla struttura, in ordine di importanza. Non modificare file.',
'Generate Architecture Documentation':'Scrivi la documentazione dell’architettura in un nuovo file ARCHITECTURE.md.'};
const RULES=' Basati solo sui dati forniti. Scrivi le osservazioni in due elenchi separati: "VERIFICATO" (dimostrato dai dati) e "IPOTESI" (deduzioni da controllare).';
export function summary(graph,limit=60000){const byId=new Map(graph.nodes.map(n=>[n.id,n])),name=id=>byId.get(id)?.path||byId.get(id)?.name||id;
const files=graph.nodes.filter(n=>n.type==='file').sort((a,b)=>(b.in+b.out)-(a.in+a.out));
const data={statistiche:graph.stats,puntiDiIngresso:files.filter(n=>n.entry).map(n=>({file:n.path,certezza:n.entry==='verified'?'verificato':'probabile'})),
dipendenzeCircolariVerificate:graph.cycles.map(c=>c.path.map(name)),filePotenzialmenteInutilizzati:graph.unused.map(name),
dipendenzeEsterne:graph.nodes.filter(n=>n.type==='external').map(n=>({nome:n.name,tipo:n.kind,versione:n.version})),
nonRisolti:graph.nodes.filter(n=>n.type==='unresolved').map(n=>n.name),file:[]};
let size=JSON.stringify(data).length;
for(const f of files){const item={percorso:f.path,linguaggio:f.lang,righe:f.lines,usatoDa:f.in,dipendenze:graph.edges.filter(e=>e.from===f.id&&/^(import|reexport|asset)$/.test(e.type)).map(e=>name(e.to)+(e.certainty==='verified'?'':' ('+e.certainty+')')),
simboli:graph.nodes.filter(n=>n.path===f.path&&/function|method|class/.test(n.type)).map(n=>n.name).slice(0,40),errori:f.errors?.length,nonAnalizzato:f.skip};
size+=JSON.stringify(item).length;if(size>limit){data.nota='Elenco parziale: '+data.file.length+' file su '+files.length+', i più collegati.';break}data.file.push(item)}
return JSON.stringify(data)}
export const goal=action=>ACTIONS[action]+RULES;
