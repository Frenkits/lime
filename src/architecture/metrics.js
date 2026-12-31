// Metriche, punteggio di salute e problemi trovati. Ogni numero ha una formula e gli elementi che la spiegano.
import {SYMBOL} from './style.js';
export const LIMITS={fileLines:300,bigFile:600,fnLines:60,complexity:10,fanOut:10,fanIn:10};
const DEP=/^(import|reexport|asset)$/,USE=/^(call|use|render|extends|implements)$/;
const CODE=/^(JavaScript|TypeScript|Vue|Python)$/;
const clamp=x=>Math.max(0,Math.min(100,Math.round(x)));
const folderOf=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'.';
const push=(map,k,v)=>(map.get(k)||map.set(k,[]).get(k)).push(v);
export function addMetrics(graph,{locks=[]}={}){
const{nodes,edges}=graph,byId=new Map(nodes.map(n=>[n.id,n]));
const files=nodes.filter(n=>n.type==='file'),code=files.filter(n=>CODE.test(n.lang)&&!n.skip),symbols=nodes.filter(n=>SYMBOL.test(n.type));
const fns=symbols.filter(n=>n.cx);
const incoming=new Map(),outgoing=new Map();for(const e of edges)if(e.type!=='contains'&&e.type!=='defines'){push(incoming,e.to,e);push(outgoing,e.from,e)}
// Complessità (ciclomatica) e collegamenti di ogni file.
for(const f of files){f.cx=0;f.maxCx=0}
for(const s of fns){s.length=s.endLine-s.line+1;const f=byId.get('file:'+s.path);f.cx+=s.cx;f.maxCx=Math.max(f.maxCx,s.cx)}
for(const n of[...files,...symbols]){const types=n.type==='file'?DEP:USE;
n.in=new Set((incoming.get(n.id)||[]).filter(e=>types.test(e.type)).map(e=>e.from)).size;n.out=new Set((outgoing.get(n.id)||[]).filter(e=>types.test(e.type)).map(e=>e.to)).size}
// File isolati: nessuna relazione, né propria né dei simboli che contengono.
const linked=new Set();for(const e of edges)if(e.type!=='contains'&&e.type!=='defines'&&e.type!=='declares'){const a=byId.get(e.from),b=byId.get(e.to);if(a?.path&&b?.path&&a.path===b.path)continue;if(a?.path)linked.add(a.path);if(a)linked.add(a.id);if(b?.path)linked.add(b.path)}
for(const f of code)if(!linked.has(f.path)&&!f.entry)f.isolated=true;
// Funzioni che nessun collegamento statico raggiunge (le esportate e i metodi restano fuori: si usano in modi non visibili).
const unresolvedNames=new Set();for(const n of nodes)for(const u of n.unknown||[]){const m=u.match(/([\w$#]+)\(\)$/);if(m)unresolvedNames.add(m[1])}
for(const s of symbols)if(s.type==='function'&&!s.exported&&!s.component&&!s.hook&&!s.name.startsWith('default')&&!(incoming.get(s.id)||[]).length&&!unresolvedNames.has(s.name))s.uncalled=true;
// Copie: file identici e funzioni con lo stesso corpo.
const groups=(list,key,min=2)=>{const m=new Map();for(const x of list)if(x[key])push(m,x[key],x.id);return[...m.values()].filter(g=>g.length>=min)};
const duplicates={files:groups(code.filter(f=>f.size>80),'hash'),functions:groups(fns,'fp')};
for(const g of[...duplicates.files,...duplicates.functions])for(const id of g)byId.get(id).duplicate=true;
// Dipendenze: versioni installate, dipendenze transitive, mai importate.
const lock={};for(const l of locks)for(const[n,p]of Object.entries(l.packages))lock[n]??=p;
const externals=nodes.filter(n=>n.type==='external'&&n.kind==='pacchetto');
for(const x of externals){const p=lock[x.name];if(p){x.installed=p.version;x.versions=p.versions.length>1?p.versions:undefined;
const seen=new Set(),queue=[...p.deps||[]];while(queue.length){const d=queue.pop();if(!seen.has(d)&&d!==x.name){seen.add(d);queue.push(...lock[d]?.deps||[])}}x.transitive=[...seen].sort()}
const users=new Set((incoming.get(x.id)||[]).filter(e=>DEP.test(e.type)).map(e=>e.from));x.in=users.size;
if(!users.size&&x.dep==='runtime')x.unusedDep=true}
// Quanta parte del codice dipende da librerie esterne.
for(const f of files)f.external=(outgoing.get(f.id)||[]).filter(e=>DEP.test(e.type)&&byId.get(e.to)?.kind==='pacchetto').length;
// Moduli = cartelle: dimensione, complessità e quanto i collegamenti restano dentro.
const modules=new Map();for(const f of code){const k=folderOf(f.path),m=modules.get(k)||modules.set(k,{name:k,files:0,lines:0,cx:0,inside:0,out:0,in:0}).get(k);m.files++;m.lines+=f.lines;m.cx+=f.cx}
for(const e of edges)if(DEP.test(e.type)&&e.certainty==='verified'){const a=byId.get(e.from),b=byId.get(e.to);if(a?.type!=='file'||b?.type!=='file')continue;const x=modules.get(folderOf(a.path)),y=modules.get(folderOf(b.path));if(!x||!y)continue;if(x===y)x.inside++;else{x.out++;y.in++}}
graph.modules=[...modules.values()].sort((a,b)=>b.lines-a.lines);graph.duplicates=duplicates;
graph.stats.duplicates=duplicates.files.length+duplicates.functions.length;graph.stats.uncalled=symbols.filter(s=>s.uncalled).length;
graph.health=health(graph,{code,fns});graph.insights=insights(graph,{byId,code,fns,externals})}

function health(graph,{code,fns}){const metrics=[],add=(name,score,formula,value,reliability,items=[])=>metrics.push({name,score:score===null?null:clamp(score),formula,value,reliability,items:items.slice(0,30)});
const share=(a,b)=>b?a.length/b:0,pct=x=>Math.round(x*100)+'%',ids=a=>a.map(n=>n.id),n=code.length;
if(!n)return{score:null,metrics:[],note:'Nessun file di codice da valutare.'};
const inCycle=code.filter(f=>f.cycle);add('Dipendenze circolari',100-share(inCycle,n)*200,'100 − 2 × percentuale di file di codice dentro un ciclo',inCycle.length+' file su '+n+' in un ciclo','alta: cicli dimostrati dal codice',ids(inCycle));
const wide=code.filter(f=>f.out>LIMITS.fanOut),avg=code.reduce((s,f)=>s+f.out,0)/n;
add('Accoppiamento',100-Math.max(0,avg-3)*10-share(wide,n)*100,'100 − 10 × (dipendenze medie oltre 3) − percentuale di file con più di '+LIMITS.fanOut+' dipendenze','media '+avg.toFixed(1)+' dipendenze per file, '+wide.length+' oltre il limite','alta sugli import scritti nel codice',ids(wide));
const mods=graph.modules.filter(m=>m.inside+m.out>0&&m.files>1),coh=mods.length>1?mods.reduce((s,m)=>s+m.inside/(m.inside+m.out),0)/mods.length:null;
add('Coesione',coh===null?null:40+coh*60,'40 + 60 × quota media di dipendenze che restano nella stessa cartella (solo cartelle con 2 o più file)',coh===null?'servono almeno 2 cartelle con collegamenti':pct(coh)+' interne in media','bassa: suppone che le cartelle siano i moduli');
const complex=fns.filter(f=>f.cx>LIMITS.complexity);add('Complessità',fns.length?100-share(complex,fns.length)*300:null,'100 − 3 × percentuale di funzioni con complessità ciclomatica oltre '+LIMITS.complexity,complex.length+' funzioni su '+fns.length,'alta: conta rami e cicli nel codice',ids(complex));
const big=code.filter(f=>f.lines>LIMITS.fileLines);add('Modularità',100-share(big,n)*200,'100 − 2 × percentuale di file oltre '+LIMITS.fileLines+' righe',big.length+' file su '+n,'media: le righe molto lunghe falsano il conteggio',ids(big));
const long=fns.filter(f=>f.length>LIMITS.fnLines),broken=code.filter(f=>f.errors);
add('Manutenibilità',100-share(long,fns.length||1)*300-share(broken,n)*100,'100 − 3 × percentuale di funzioni oltre '+LIMITS.fnLines+' righe − percentuale di file con errori di sintassi',long.length+' funzioni lunghe, '+broken.length+' file con errori','media',ids([...long,...broken]));
const imported=code.filter(f=>f.in>0),shared=imported.filter(f=>f.in>1);
add('Riutilizzabilità',imported.length>2?40+share(shared,imported.length)*120:null,'40 + 120 × quota dei file importati che sono usati da almeno 2 file',imported.length>2?shared.length+' file condivisi su '+imported.length:'troppo pochi file importati','bassa: poco riuso può essere una scelta corretta',ids(shared));
const sizes=code.map(f=>f.lines).sort((a,b)=>b-a),total=sizes.reduce((a,b)=>a+b,0),top=Math.max(1,Math.ceil(n/10)),part=total?sizes.slice(0,top).reduce((a,b)=>a+b,0)/total:0;
add('Distribuzione delle responsabilità',n>=5?100-Math.max(0,part-.25)*150:null,'100 − 1,5 × quanto il 10% dei file più grandi supera il 25% delle righe totali',n>=5?'il 10% più grande ha il '+pct(part)+' delle righe':'servono almeno 5 file','media',ids([...code].sort((a,b)=>b.lines-a.lines).slice(0,top)));
const valid=metrics.filter(m=>m.score!==null);
return{score:Math.round(valid.reduce((s,m)=>s+m.score,0)/valid.length),metrics,note:'Media delle metriche disponibili ('+valid.length+' su '+metrics.length+'). È un indicatore per confrontare il progetto con sé stesso nel tempo, non un voto assoluto.'}}

function insights(graph,{byId,code,fns,externals}){const list=[],add=(priority,title,items,why,impact,fix,certainty='verified')=>items.length&&list.push({priority,title,items:items.map(x=>x.id??x).slice(0,40),count:items.length,why,impact,fix,certainty});
add('Alta','Dipendenze circolari',graph.cycles.flatMap(c=>c.files),'Questi file si importano a vicenda, direttamente o passando da altri.','Ordine di caricamento fragile, moduli difficili da provare e da spostare.','Sposta la parte condivisa in un terzo file che non importa nessuno dei due, oppure passa la funzione come parametro.');
add('Alta','Errori di sintassi',code.filter(f=>f.errors),'L’analizzatore non riesce a leggere bene questi file.','La mappa può essere incompleta e il codice può non funzionare.','Correggi gli errori indicati nel pannello del file.');
add('Media','Funzioni troppo articolate',fns.filter(f=>f.cx>LIMITS.complexity).sort((a,b)=>b.cx-a.cx),'Hanno più di '+LIMITS.complexity+' percorsi possibili (complessità ciclomatica).','Difficili da capire e da provare: ogni modifica rischia di rompere un ramo.','Estrai i rami in funzioni con un nome chiaro.');
add('Media','Funzioni molto lunghe',fns.filter(f=>f.length>LIMITS.fnLines&&f.type!=='class').sort((a,b)=>b.length-a.length),'Superano '+LIMITS.fnLines+' righe.','Fanno probabilmente più cose insieme.','Dividi per passaggi logici.');
add('Media','File troppo grandi',code.filter(f=>f.lines>LIMITS.bigFile).sort((a,b)=>b.lines-a.lines),'Superano '+LIMITS.bigFile+' righe.','Conflitti frequenti e responsabilità mescolate.','Separa in file per argomento.');
add('Media','File con troppe dipendenze',code.filter(f=>f.out>LIMITS.fanOut).sort((a,b)=>b.out-a.out),'Importano più di '+LIMITS.fanOut+' file o librerie.','Cambiano spesso perché cambia qualcosa che usano.','Raggruppa gli import dietro un modulo, o dividi il file. Un file di avvio può essere un’eccezione normale.','potential');
add('Media','File centrali',code.filter(f=>f.in>LIMITS.fanIn).sort((a,b)=>b.in-a.in),'Più di '+LIMITS.fanIn+' file dipendono da ognuno di loro.','Una modifica qui si propaga a molte parti.','Tieni stabile la loro interfaccia e coprili con test.');
add('Media','Possibile mescolanza di responsabilità',code.filter(f=>f.lines>LIMITS.fileLines&&f.out>5&&f.in>5),'Sono insieme grandi, molto usati e con molte dipendenze.','Sono candidati al refactoring.','Separa la logica riusata da quella che coordina gli altri moduli.','potential');
add('Media','Funzioni copiate',graph.duplicates.functions.flat(),'Hanno lo stesso identico corpo (spazi e commenti esclusi).','Una correzione fatta in una copia manca nelle altre.','Tienine una sola ed esportala.');
add('Bassa','File identici',graph.duplicates.files.flat(),'Hanno esattamente lo stesso contenuto.','Modifiche da ripetere due volte.','Tieni un solo file e importalo.');
add('Bassa','File potenzialmente inutilizzati',graph.unused,'Nessun percorso dai punti di ingresso li raggiunge.','Codice che si mantiene senza che serva.','Controlla che non siano caricati in altro modo prima di eliminarli.','potential');
add('Bassa','Funzioni mai richiamate',fns.filter(f=>f.uncalled),'Non esportate e senza chiamate o riferimenti visibili nel codice.','Probabile codice morto.','Controlla che non siano richiamate per nome durante l’esecuzione, poi eliminale.','potential');
add('Bassa','Componenti e file isolati',code.filter(f=>f.isolated),'Non importano e non sono importati.','Possono essere residui o strumenti a parte.','Verifica a cosa servono.','potential');
add('Media','Dipendenze dichiarate ma mai importate',externals.filter(x=>x.unusedDep),'Sono in "dependencies" ma nessun file le importa.','Peso inutile e rischi di sicurezza in più.','Controlla che non servano a strumenti o configurazioni, poi rimuovile.','potential');
add('Media','Dipendenze usate ma non dichiarate',graph.nodes.filter(x=>x.type==='external'&&x.dep==='non dichiarata'),'Sono importate ma mancano in package.json.','Su un altro computer l’installazione può fallire.','Aggiungile a package.json.','potential');
add('Bassa','Più versioni della stessa libreria',externals.filter(x=>x.versions),'Il file di lock ne installa più di una.','Più peso e comportamenti diversi.','Aggiorna le librerie che richiedono la versione vecchia.');
const rank={Alta:0,Media:1,Bassa:2};return list.sort((a,b)=>rank[a.priority]-rank[b.priority])}
