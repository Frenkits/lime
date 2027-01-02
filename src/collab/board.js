// La lavagna delle AI: blocchi, collegamenti, controlli e conti. Qui non c'è interfaccia.
const ROLES={reason:{label:'Ragiona',icon:'💡',color:'#5fd4ff'},code:{label:'Programma',icon:'⌨',color:'#B7FF35'},check:{label:'Controlla',icon:'🔍',color:'#ffb454'},answer:{label:'Risponde',icon:'💬',color:'#d59bff'},custom:{label:'Personalizzato',icon:'⚙',color:'#9fb0a3'}};
const LINKS={pass:{label:'passa il lavoro',color:'#8ea393'},check:{label:'controllato da',color:'#ffb454'},consult:{label:'consulta',color:'#5fd4ff'}};
const START='start',MAX=8,NODE={w:190,h:86};
const has=(o,k)=>Object.hasOwn(o,k);
const newId=board=>{let i=1;while(board.nodes.some(n=>n.id==='n'+i))i++;return'n'+i};
const empty=()=>({request:'',pos:{x:40,y:160},nodes:[],edges:[]});
const newNode=(board,role,x,y,m='')=>({id:newId(board),role,name:ROLES[role].label,m,note:'',see:'all',files:[],edit:role==='code',x,y});
// Gli schemi pronti: le lettere sono i blocchi, nell'ordine in cui compaiono.
const TEMPLATES={
'Ragiona → Programma → Controlla → Risponde':{nodes:[['reason',360,160],['code',680,160],['check',1000,160],['answer',1320,160]],edges:[[START,0,'pass'],[0,1,'pass'],[1,2,'check'],[2,3,'pass']]},
'Due proposte e un giudice':{nodes:[['reason',360,60,'Proposta A'],['reason',360,260,'Proposta B'],['answer',720,160,'Giudice']],edges:[[START,0,'pass'],[START,1,'pass'],[0,2,'pass'],[1,2,'pass']]},
'Programmatore e revisore':{nodes:[['code',360,160],['check',680,40,'Revisore'],['answer',1000,160]],edges:[[START,0,'pass'],[0,1,'check'],[1,2,'pass']]}};
function fromTemplate(name,models=[]){const t=TEMPLATES[name],board=empty(),ids=[];
t.nodes.forEach(([role,x,y,label],i)=>{const n=newNode(board,role,x,y,models.length?models[i%models.length]:'');if(label)n.name=label;board.nodes.push(n);ids.push(n.id)});
board.edges=t.edges.map(([a,b,type])=>({from:a===START?START:ids[a],to:ids[b],type,rounds:2}));return board}
// Perché un collegamento non si può fare (stringa vuota: si può).
function refuse(board,from,to,type){const known=id=>id===START||board.nodes.some(n=>n.id===id);
if(!has(LINKS,type)||!known(from)||!known(to))return'Collegamento non valido.';
if(from===to)return'Un blocco non si collega a se stesso.';
if(to===START)return'Nella Richiesta non entra nessuna freccia.';
if(from===START&&type!=='pass')return'Dalla Richiesta parte solo “passa il lavoro”.';
if(board.edges.some(e=>e.from===from&&e.to===to))return'Questi due blocchi sono già collegati in questo verso.';
if(type==='pass'&&board.nodes.find(n=>n.id===from)?.role==='answer')return'Chi risponde è l’ultimo: non passa il lavoro ad altri.';
return''}
// Si raggiunge "to" partendo da "from" seguendo questi collegamenti?
function reaches(edges,from,to){const seen=new Set(),todo=[from];while(todo.length){const at=todo.pop();for(const e of edges)if(e.from===at){if(e.to===to)return true;if(!seen.has(e.to)){seen.add(e.to);todo.push(e.to)}}}return false}
// L'ordine di lavoro: i blocchi dello stesso passo possono lavorare insieme.
function flowOf(board){const flow=board.edges.filter(e=>e.type==='pass');
// Un controllo che torna indietro (chi ragiona controlla chi programma) non cambia l'ordine.
for(const e of board.edges)if(e.type==='check'&&!reaches(flow,e.to,e.from))flow.push(e);
return flow}
// Il blocco scrive un suo lavoro, oppure controlla o consiglia soltanto.
const works=(board,n)=>n.role==='answer'||board.edges.some(e=>e.to===n.id&&e.type==='pass')||!board.edges.some(e=>e.to===n.id);
function order(board){const flow=flowOf(board);
const level=new Map([[START,0]]);
for(let i=0;i<=board.nodes.length;i++)for(const e of flow)if(level.has(e.from)&&(level.get(e.to)||0)<level.get(e.from)+1)level.set(e.to,Math.min(level.get(e.from)+1,board.nodes.length));
const steps=[];for(const n of board.nodes)if(level.has(n.id))(steps[level.get(n.id)-1]??=[]).push(n);
return steps.filter(Boolean)}
// available(m): il modello è pronto adesso?
function inspect(board,available){const errors=[],warnings=[],say=(list,text,node)=>list.push({text,node});
const{nodes,edges}=board,name=id=>id===START?'Richiesta':nodes.find(n=>n.id===id)?.name||id;
if(!nodes.length)say(errors,'La lavagna è vuota: aggiungi dei blocchi o parti da uno schema pronto.');
if(!board.request.trim())say(errors,'La Richiesta è vuota: scrivi cosa vuoi.',START);
if(nodes.length&&!edges.some(e=>e.from===START))say(errors,'Manca chi inizia: collega la Richiesta a un blocco.',START);
const answers=nodes.filter(n=>n.role==='answer');
if(nodes.length&&!answers.length)say(errors,'Manca chi risponde: serve un blocco con il ruolo “Risponde”.');
if(answers.length>1)say(errors,'C’è più di un blocco “Risponde”: ne serve uno solo.',answers[1].id);
const pass=edges.filter(e=>e.type==='pass'),loop=nodes.find(n=>reaches(pass,n.id,n.id));
if(loop)say(errors,'C’è un cerchio di “passa il lavoro” che non finisce mai (passa per “'+loop.name+'”). Usa “controllato da”, che ha un limite di giri.',loop.id);
const forward=edges.filter(e=>e.type!=='consult');
for(const n of nodes){const mine=edges.filter(e=>e.from===n.id||e.to===n.id);
const consultant=edges.some(e=>e.type==='consult'&&e.to===n.id),works=forward.some(e=>e.from===n.id||e.to===n.id);
if(!mine.length){say(errors,'“'+n.name+'” è scollegato.',n.id);continue}
if(!(consultant&&!works)){
if(!reaches(forward,START,n.id))say(errors,'A “'+n.name+'” il lavoro non arriva mai.',n.id);
// Un revisore che rimanda indietro soltanto non deve per forza portare alla risposta.
const reviewsBack=edges.some(e=>e.type==='check'&&e.to===n.id&&reaches(pass,n.id,e.from));
if(answers.length===1&&n.role!=='answer'&&!reviewsBack&&!reaches(forward,n.id,answers[0].id))say(errors,'Il lavoro di “'+n.name+'” non arriva a chi risponde.',n.id)}
if(!n.m)say(errors,'“'+n.name+'” non ha un modello.',n.id);else if(!available(n.m))say(errors,'Il modello di “'+n.name+'” non è disponibile: controlla il collegamento in “AI”.',n.id);
if(n.role==='check'&&!edges.some(e=>e.type==='check'&&e.to===n.id))say(warnings,'“'+n.name+'” ha il ruolo Controlla ma non controlla nessuno: collega un blocco a lui con “controllato da”.',n.id);
if(n.edit&&n.see==='none')say(warnings,'“'+n.name+'” può proporre modifiche ma non vede nessun file.',n.id)}
for(const e of edges){if(e.type==='check'&&e.from===START)say(errors,'La Richiesta non si controlla.',name(e.to));
const from=nodes.find(n=>n.id===e.from);if(e.type==='check'&&from&&!works(board,from))say(errors,'“'+from.name+'” non produce un lavoro suo (controlla o consiglia soltanto), quindi non può essere “controllato da” un altro.',from.id)}
return{errors,warnings}}
// Quante volte al massimo lavora ogni blocco.
function calls(board){const count=new Map(board.nodes.map(n=>[n.id,0])),add=(id,n)=>count.has(id)&&count.set(id,count.get(id)+n);
// Chi può modificare ha una richiesta in più, se la sua modifica non combacia.
for(const n of board.nodes)if(works(board,n))add(n.id,n.edit?2:1);
for(const e of board.edges){if(e.type==='check'){add(e.to,e.rounds+1);add(e.from,e.rounds)}if(e.type==='consult'){add(e.to,1);add(e.from,1)}}
return count}
// I file che un blocco vede, tra quelli che LIME manderebbe comunque all'AI.
const visible=(node,seen,active)=>Object.keys(seen).filter(f=>node.see==='all'||node.see==='active'&&f===active||node.see==='some'&&node.files.includes(f));
// Stima grossolana dei token (entrata + uscita) di un blocco.
function estimate(board,node,chars,count){const base=Math.ceil((chars+board.request.length)/3.5)+400,out=1500,inputs=board.edges.filter(e=>e.to===node.id&&e.from!==START).length;return Math.round(count*(base+inputs*out+out))}
// Uno schema che arriva da fuori (file, copia): si tiene solo ciò che ha la forma giusta.
function cleanBoard(raw,scrub=t=>t){const text=(v,max)=>typeof v==='string'?scrub(v).slice(0,max):'',num=v=>Number.isFinite(v)?Math.max(-20000,Math.min(20000,Math.round(v))):0;
const board=empty(),ids=new Map();board.request=text(raw?.request,4000);if(raw?.pos)board.pos={x:num(raw.pos.x),y:num(raw.pos.y)};
for(const n of Array.isArray(raw?.nodes)?raw.nodes:[]){if(board.nodes.length>=MAX||!n||!has(ROLES,n.role))continue;const id=newId(board);if(typeof n.id==='string')ids.set(n.id,id);
board.nodes.push({id,role:n.role,name:text(n.name,40)||ROLES[n.role].label,m:text(n.m,200),note:text(n.note,2000),see:['all','active','none','some'].includes(n.see)?n.see:'all',
files:(Array.isArray(n.files)?n.files:[]).filter(f=>typeof f==='string').slice(0,200),edit:n.edit===true,x:num(n.x),y:num(n.y)})}
ids.set(START,START);
for(const e of Array.isArray(raw?.edges)?raw.edges:[]){const from=ids.get(e?.from),to=ids.get(e?.to);if(from&&to&&!refuse(board,from,to,e.type))board.edges.push({from,to,type:e.type,rounds:[1,2,3].includes(e.rounds)?e.rounds:2})}
return board}
function cleanBoards(raw,scrub){const all={};for(const[name,b]of Object.entries(raw?.all&&typeof raw.all==='object'?raw.all:{}).slice(0,30)){const n=(scrub?scrub(name):name).trim().slice(0,40);if(n&&n!=='__proto__')all[n]=cleanBoard(b,scrub)}
const names=Object.keys(all);return names.length?{now:Object.hasOwn(all,raw.now)?raw.now:names[0],all}:null}
export {ROLES,LINKS,TEMPLATES,START,MAX,NODE,empty,newNode,fromTemplate,refuse,order,flowOf,works,reaches,inspect,calls,visible,estimate,cleanBoard,cleanBoards};
