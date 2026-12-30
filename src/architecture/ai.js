// ArchitectureAI: all'AI arrivano i dati dell'analizzatore, non il codice.
// Passa dal motore AI di LIME: eventuali modifiche restano da approvare.
import {SYMBOL} from './style.js';
export const ACTIONS={
'Analyze with AI':'Analizza l’architettura: spiegazione, componenti troppo collegati, dipendenze circolari, file potenzialmente inutilizzati, responsabilità da separare, problemi di manutenibilità.',
'Explain Architecture':'Spiega l’architettura del progetto: parti principali, punti di ingresso e come comunicano.',
'Find Circular Dependencies':'Esamina le dipendenze circolari rilevate: spiega perché contano e come si possono spezzare. Se non ce ne sono, dillo.',
'Analyze Project Structure':'Valuta la struttura di cartelle e file: organizzazione, accoppiamento, file troppo grandi o troppo collegati.',
'Suggest Improvements':'Proponi miglioramenti concreti alla struttura, in ordine di importanza. Non modificare file.',
'Generate Architecture Documentation':'Scrivi la documentazione dell’architettura in un nuovo file ARCHITECTURE.md.',
'Find Bottlenecks':'Individua i colli di bottiglia architetturali: elementi da cui passa troppo, e cosa rischia chi li modifica.',
'Check SOLID Principles':'Cerca violazioni dei principi SOLID. Segnala solo quelle che i dati dimostrano; per le altre scrivi quali informazioni servirebbero.',
'Suggest Refactoring':'Proponi una strategia di refactoring e una migliore separazione delle responsabilità, partendo dai problemi rilevati. Per ogni proposta: descrizione, file interessati, motivazione, modifiche proposte, possibili conseguenze. Non modificare file.'};
export const ABOUT={'Spiega il percorso di esecuzione':'Spiega il percorso di esecuzione che parte dall’elemento selezionato o passa da esso, usando chiamate e import nei dati.',
'Analizza l’impatto di una modifica':'Analizza cosa potrebbe succedere modificando l’elemento selezionato. Distingui impatto certo e ipotetico.'};
const RULES=' Se proponi modifiche, per ognuna scrivi nella nota: descrizione, file interessati, motivazione, modifiche proposte, possibili conseguenze. Basati solo sui dati forniti. Scrivi le osservazioni in due elenchi separati: "VERIFICATO" (dimostrato dai dati) e "IPOTESI" (deduzioni da controllare).';
export function summary(graph,limit=60000,focus=null){const byId=new Map(graph.nodes.map(n=>[n.id,n])),name=id=>byId.get(id)?.path||byId.get(id)?.name||id;
const files=graph.nodes.filter(n=>n.type==='file').sort((a,b)=>(b.in+b.out)-(a.in+a.out));
const data={statistiche:graph.stats,puntiDiIngresso:files.filter(n=>n.entry).map(n=>({file:n.path,certezza:n.entry==='verified'?'verificato':'probabile'})),
dipendenzeCircolariVerificate:graph.cycles.map(c=>c.path.map(name)),filePotenzialmenteInutilizzati:graph.unused.map(name),
dipendenzeEsterne:graph.nodes.filter(n=>n.type==='external').map(n=>({nome:n.name,tipo:n.kind,versione:n.version})),
nonRisolti:graph.nodes.filter(n=>n.type==='unresolved').map(n=>n.name),
salute:{punteggio:graph.health.score,metriche:graph.health.metrics.filter(m=>m.score!==null).map(m=>({nome:m.name,punteggio:m.score,dato:m.value,affidabilita:m.reliability}))},
problemi:graph.insights.map(i=>({priorita:i.priority,problema:i.title,quanti:i.count,certezza:i.certainty==='verified'?'dimostrato':'da verificare',elementi:i.items.slice(0,6).map(name)})),
...focus?{elementoSelezionato:focus}:{},file:[]};
let size=JSON.stringify(data).length;
for(const f of files){const item={percorso:f.path,linguaggio:f.lang,righe:f.lines,usatoDa:f.in,dipendenze:graph.edges.filter(e=>e.from===f.id&&/^(import|reexport|asset)$/.test(e.type)).map(e=>name(e.to)+(e.certainty==='verified'?'':' ('+e.certainty+')')),
simboli:graph.nodes.filter(n=>n.path===f.path&&SYMBOL.test(n.type)).map(n=>n.name).slice(0,40),errori:f.errors?.length,nonAnalizzato:f.skip};
size+=JSON.stringify(item).length;if(size>limit){data.nota='Elenco parziale: '+data.file.length+' file su '+files.length+', i più collegati.';break}data.file.push(item)}
return JSON.stringify(data)}
export const goal=action=>(ACTIONS[action]||ABOUT[action]||'Rispondi a questa domanda sull’architettura: '+action)+RULES;
