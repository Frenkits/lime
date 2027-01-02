// La lavagna delle AI a schermo: griglia, blocchi, collegamenti, minimappa e pannello.
// Quando si preme Avvia, le AI lavorano seguendo le frecce (il motore è in board-engine.js).
import {S,persist} from '../core/state.js';
import {on,emit} from '../core/event-bus.js';
import {$,el,row,modal,close,confirmBox} from '../ui/components.js';
import {find,list,ready,isLocal,complete} from '../ai/core/provider-manager.js';
import {parse,taskOf} from '../ai/core/router.js';
import {choose,tokens} from '../ai/context.js';
import {claim,release,propose,pending,isBusy,cancel} from '../ai/ai-engine.js';
import {month} from '../ai/usage/usage.js';
import {note} from '../ui/notifications.js';
import {runBoard} from './board-engine.js';
import {redact} from '../ai/security/credentials.js';
import {KEY} from '../storage/backup.js';
import {ROLES,LINKS,TEMPLATES,START,MAX,NODE,empty,newNode,fromTemplate,refuse,order,inspect,calls,visible,estimate,works,cleanBoard} from './board.js';
const GRID=20,START_H=70;
const STATUS={waiting:'in attesa',working:'sta lavorando…',review:'lo stanno controllando…',done:'✓ finito',failed:'✗ non risponde',skipped:'saltato'};
let root=null,ui={},sel=null,view={x:0,y:0,k:1},undo=[],redo=[],drag=null,draft=null,run=null,chat=null;
const running=()=>!!run&&!run.over;
// L'esecuzione che si sta guardando, se è quella dello schema aperto.
const shown=()=>run&&run.project===S.project.id&&run.name===S.boards?.now?run:null;
const locked=()=>running()&&(emit('notice','Le AI stanno lavorando: per modificare lo schema aspetta la fine o premi “Ferma”.'),true);
const scrub=t=>redact(String(t)).replace(new RegExp(KEY.source,'g'),'***');
const div=(cls,...c)=>{const d=el('div','',null,cls);d.append(...c);return d};
const SVG=(tag,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e};
const button=(text,fn,label,cls)=>{const b=el('button',text,fn,cls);if(label){b.title=label;b.ariaLabel=label}return b};
const picker=(options,value,fn,label)=>{const s=el('select','');s.ariaLabel=label;for(const[v,t]of options)s.add(new Option(t,v));s.value=value;s.onchange=()=>fn(s.value);return s};
const field=(label,control)=>{const l=el('label','',null,'bd-field');l.append(el('small',label),control);return l};
// Gli schemi stanno nel progetto.
function store(){if(!S.boards||!Object.keys(S.boards.all||{}).length)S.boards={now:'Il mio schema',all:{'Il mio schema':fromTemplate(Object.keys(TEMPLATES)[0])}};
if(!Object.hasOwn(S.boards.all,S.boards.now))S.boards.now=Object.keys(S.boards.all)[0];return S.boards}
const board=()=>store().all[S.boards.now];
const models=()=>list().filter(p=>p.status==='ok').flatMap(p=>p.models.filter(m=>ready({...p,model:m.id})).map(m=>({value:p.id+'|'+m.id,name:p.name+' · '+m.id,local:isLocal(p)})));
const info=m=>{const at=m&&parse(m),p=at&&find(at.id);return p?{name:p.name+' · '+at.model,local:isLocal(p)}:null};
const available=m=>models().some(x=>x.value===m);
const node=id=>board().nodes.find(n=>n.id===id);
const place=id=>id===START?board().pos:node(id);
const height=id=>id===START?START_H:NODE.h;
const title=id=>id===START?'Richiesta':node(id)?.name||id;
// --- modifiche, con Annulla e Ripeti ---
function remember(){undo.push(JSON.stringify(board()));if(undo.length>100)undo.shift();redo=[]}
function change(fn){if(locked())return;remember();fn(board());persist();draw()}
function step(from,to){if(!from.length||locked())return;to.push(JSON.stringify(board()));S.boards.all[S.boards.now]=JSON.parse(from.pop());if(sel?.node&&sel.node!==START&&!node(sel.node))sel=null;if(sel?.edge&&!edgeOf(sel.edge))sel=null;persist();draw()}
const reset=()=>{undo=[];redo=[];sel=null};
const key=e=>e.from+'>'+e.to;
const edgeOf=k=>board().edges.find(e=>key(e)===k);
function freeSpot(x,y){const b=board();x=Math.round(x/GRID)*GRID;y=Math.round(y/GRID)*GRID;
while(b.nodes.some(n=>Math.abs(n.x-x)<NODE.w&&Math.abs(n.y-y)<NODE.h)||Math.abs(b.pos.x-x)<NODE.w&&Math.abs(b.pos.y-y)<NODE.h)y+=NODE.h+GRID;return{x,y}}
function add(role){if(locked())return;if(board().nodes.length>=MAX)return emit('notice','Al massimo '+MAX+' blocchi AI per schema.');
const r=ui.stage.getBoundingClientRect(),at=freeSpot((r.width/2-view.x)/view.k-NODE.w/2,(r.height/2-view.y)/view.k-NODE.h/2);
change(b=>{const n=newNode(b,role,at.x,at.y);b.nodes.push(n);sel={node:n.id}})}
function duplicate(){const n=sel?.node&&node(sel.node);if(!n)return emit('notice','Seleziona un blocco da duplicare.');
if(board().nodes.length>=MAX)return emit('notice','Al massimo '+MAX+' blocchi AI per schema.');
change(b=>{const at=freeSpot(n.x+GRID*2,n.y+GRID*2),copy={...structuredClone(n),id:newNode(b,n.role,0,0).id,name:(n.name+' 2').slice(0,40),...at};b.nodes.push(copy);sel={node:copy.id}})}
function removeSelected(){if(sel?.edge)return change(b=>{b.edges=b.edges.filter(e=>key(e)!==sel.edge);sel=null});
if(!sel?.node||sel.node===START)return emit('notice','Seleziona un blocco o una freccia da eliminare. La Richiesta resta sempre.');
change(b=>{b.nodes=b.nodes.filter(n=>n.id!==sel.node);b.edges=b.edges.filter(e=>e.from!==sel.node&&e.to!==sel.node);sel=null})}
function link(from,to,type){const no=refuse(board(),from,to,type);if(no)return emit('notice',no);change(b=>{b.edges.push({from,to,type,rounds:2});sel={edge:from+'>'+to}})}
function askLink(from,to){if(locked())return;const types=Object.entries(LINKS).map(([k,v])=>[k,v,refuse(board(),from,to,k)]);
if(types.every(t=>t[2]))return emit('notice',types[0][2]);
const what={pass:'“'+title(to)+'” riceve il risultato di “'+title(from)+'”.',check:'“'+title(to)+'” controlla “'+title(from)+'” e può rimandargli il lavoro.',consult:'“'+title(from)+'” può chiedere un parere a “'+title(to)+'”.'};
modal(el('b',title(from)+' → '+title(to)),...types.filter(t=>!t[2]).map(([k,v])=>{const b=el('button','',()=>{close();link(from,to,k)},'bd-choice');b.style.borderLeftColor=v.color;b.append(el('b',v.label),el('small',what[k]));return b}),row(el('button','Annulla',close)))}
// Mette i blocchi in colonne, secondo l'ordine di lavoro.
function arrange(){change(b=>{const steps=order(b),placed=new Set(steps.flat());const rest=b.nodes.filter(n=>!placed.has(n));if(rest.length)steps.push(rest);
const tall=Math.max(1,...steps.map(s=>s.length)),dy=NODE.h+GRID*3,mid=GRID*2+(tall-1)*dy/2;b.pos={x:40,y:Math.round((mid+8)/GRID)*GRID};
steps.forEach((s,i)=>s.forEach((n,j)=>{n.x=40+(i+1)*(NODE.w+GRID*6);n.y=Math.round((mid+(j-(s.length-1)/2)*dy)/GRID)*GRID}))});fit()}
// --- vista ---
function bounds(){const b=board(),all=[{...b.pos,h:START_H},...b.nodes.map(n=>({x:n.x,y:n.y,h:NODE.h}))];
const x=Math.min(...all.map(a=>a.x)),y=Math.min(...all.map(a=>a.y));return{x,y,w:Math.max(...all.map(a=>a.x+NODE.w))-x,h:Math.max(...all.map(a=>a.y+a.h))-y}}
function transform(){ui.world.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.k+')';ui.stage.style.backgroundSize=GRID*view.k+'px '+GRID*view.k+'px';ui.stage.style.backgroundPosition=view.x+'px '+view.y+'px';minimap()}
function zoom(f,cx,cy){const r=ui.stage.getBoundingClientRect();cx??=r.width/2;cy??=r.height/2;const k=Math.max(.25,Math.min(2,view.k*f));
view.x=cx-(cx-view.x)*k/view.k;view.y=cy-(cy-view.y)*k/view.k;view.k=k;transform()}
function fit(){const r=ui.stage.getBoundingClientRect(),b=bounds();if(!r.width)return;view.k=Math.max(.25,Math.min(1,(r.width-60)/b.w,(r.height-60)/b.h));
view.x=(r.width-b.w*view.k)/2-b.x*view.k;view.y=(r.height-b.h*view.k)/2-b.y*view.k;transform()}
function minimap(){const c=ui.mini,g=c.getContext('2d'),b=bounds(),r=ui.stage.getBoundingClientRect();if(!r.width)return;
const seen={x:-view.x/view.k,y:-view.y/view.k,w:r.width/view.k,h:r.height/view.k},x=Math.min(b.x,seen.x),y=Math.min(b.y,seen.y),w=Math.max(b.x+b.w,seen.x+seen.w)-x,h=Math.max(b.y+b.h,seen.y+seen.h)-y;
const k=Math.min(c.width/w,c.height/h),ox=(c.width-w*k)/2-x*k,oy=(c.height-h*k)/2-y*k;c.map={k,ox,oy};g.clearRect(0,0,c.width,c.height);
const box=(a,h,color)=>{g.fillStyle=color;g.fillRect(ox+a.x*k,oy+a.y*k,NODE.w*k,h*k)};box(board().pos,START_H,'#F1F5EF');for(const n of board().nodes)box(n,NODE.h,ROLES[n.role].color);
g.strokeStyle='#B7FF35';g.strokeRect(ox+seen.x*k,oy+seen.y*k,seen.w*k,seen.h*k)}
// --- disegno ---
function curve(a,ah,b,bh){
// Uno sopra l'altro: la freccia esce dal basso (o dall'alto) ed entra dal lato di fronte.
if(Math.abs(b.x-a.x)<NODE.w&&(b.y>=a.y+ah||a.y>=b.y+bh)){const down=b.y>a.y,x1=a.x+NODE.w/2,y1=down?a.y+ah:a.y,x2=b.x+NODE.w/2,y2=down?b.y:b.y+bh,mid=(y1+y2)/2;return{d:'M'+x1+' '+y1+'C'+x1+' '+mid+' '+x2+' '+mid+' '+x2+' '+y2,x:(x1+x2)/2,y:mid+10}}const x1=a.x+NODE.w,y1=a.y+ah/2,x2=b.x,y2=b.y+bh/2;
// All'indietro la freccia passa sotto, per non coprire quella che va avanti.
if(x2<x1-10){const low=Math.max(a.y+ah,b.y+bh)+50;return{d:'M'+x1+' '+y1+'C'+(x1+90)+' '+low+' '+(x2-90)+' '+low+' '+x2+' '+y2,x:(x1+x2)/2,y:(y1+y2)/8+low*.75}}
const dx=Math.max(40,(x2-x1)/2);return{d:'M'+x1+' '+y1+'C'+(x1+dx)+' '+y1+' '+(x2-dx)+' '+y2+' '+x2+' '+y2,x:(x1+x2)/2,y:(y1+y2)/2}}
function drawEdges(){ui.svg.replaceChildren();const defs=SVG('defs',{});
for(const[k,v]of Object.entries(LINKS)){const m=SVG('marker',{id:'bd-'+k,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto'});m.append(SVG('path',{d:'M0 0L10 5L0 10z',fill:v.color}));defs.append(m)}
ui.svg.append(defs);
for(const e of board().edges){const a=place(e.from),b=place(e.to);if(!a||!b)continue;const c=curve(a,height(e.from),b,height(e.to)),v=LINKS[e.type],picked=sel?.edge===key(e);
const g=SVG('g',{class:'bd-edge'+(picked?' on':''),'data-edge':key(e),tabindex:0,role:'button','aria-label':title(e.from)+' → '+title(e.to)+': '+v.label});
const line=SVG('path',{d:c.d,class:'bd-line',stroke:v.color,'marker-end':'url(#bd-'+e.type+')'});if(e.type!=='pass')line.setAttribute('stroke-dasharray',e.type==='check'?'8 5':'2 5');
const text=SVG('text',{x:c.x,y:c.y-6,fill:v.color});text.textContent=v.label+(e.type==='check'?' · max '+e.rounds:'');
g.append(SVG('path',{d:c.d,class:'bd-hit'}),line,text);ui.svg.append(g)}
if(draft){const a=place(draft.from);ui.svg.append(SVG('path',{d:'M'+(a.x+NODE.w)+' '+(a.y+height(draft.from)/2)+'L'+draft.x+' '+draft.y,class:'bd-draft'}))}}
function card(id){const b=board(),n=id===START?null:node(id),at=place(id),box=div('bd-node'+(sel?.node===id?' on':'')+(n?'':' start'));
box.dataset.id=id;box.tabIndex=0;box.style.left=at.x+'px';box.style.top=at.y+'px';box.style.width=NODE.w+'px';box.style.height=height(id)+'px';
if(n){const role=ROLES[n.role],m=info(n.m);box.style.borderColor=role.color;
const head=div('bd-role',el('span',role.icon+' '+role.label));head.style.color=role.color;
if(m)head.append(el('span',m.local?'LOCALE':'ONLINE',null,'bd-badge'+(m.local?'':' cloud')));
box.append(head,el('b',n.name),el('small',m?m.name:n.m?'modello non disponibile':'scegli un modello',null,m&&available(n.m)?'':'del'))}
else box.append(el('b','▶ Richiesta'),el('small',b.request.trim()||'scrivi cosa vuoi'));
box.ariaLabel=n?n.name+', '+ROLES[n.role].label:'Richiesta';
const r=shown()?.nodes.get(id);if(r){box.classList.add('st-'+r.status);box.append(el('span',STATUS[r.status],null,'bd-state'));box.ariaLabel+=', '+STATUS[r.status]}
const port=button('',null,'Trascina su un altro blocco per collegarlo','bd-port');port.tabIndex=-1;box.append(port);return box}
function canvas(){const had=document.activeElement?.closest?.('.bd-node')?.dataset.id;ui.nodes.replaceChildren(card(START),...board().nodes.map(n=>card(n.id)));drawEdges();minimap();
if(had)ui.nodes.querySelector('[data-id="'+had+'"]')?.focus({preventScroll:true})}
function select(next){sel=next;for(const c of ui.nodes.children)c.classList.toggle('on',sel?.node===c.dataset.id);drawEdges();panel()}
// --- pannello ---
// Nei campi di testo si salva mentre scrivi, senza ridisegnare il pannello sotto il cursore.
function typed(control,apply,max){let first=true;control.maxLength=max;control.onfocus=()=>first=true;control.oninput=()=>{if(first){remember();first=false}apply(control.value);persist();canvas()};
control.onchange=()=>{const clean=scrub(control.value);if(clean!==control.value){control.value=clean;apply(clean);persist();canvas();emit('notice','Ho nascosto ciò che sembrava una chiave o un token: negli schemi non si salvano.')}};return control}
function linker(from){const others=[...board().nodes.map(n=>n.id)].filter(id=>id!==from);if(!others.length)return[];
const to=picker(others.map(id=>[id,title(id)]),others[0],()=>{},'Collega a'),type=picker(from===START?[['pass',LINKS.pass.label]]:Object.entries(LINKS).map(([k,v])=>[k,v.label]),'pass',()=>{},'Tipo di collegamento');
const mine=board().edges.filter(e=>e.from===from||e.to===from);
return[el('b','Collegamenti'),...mine.map(e=>row(el('button',title(e.from)+' → '+title(e.to)+' · '+LINKS[e.type].label,()=>select({edge:key(e)})))),field('Nuovo collegamento verso',to),row(type,el('button','Collega',()=>link(from,to.value,type.value)))]}
function nodePanel(n){const name=el('input','');name.value=n.name;name.ariaLabel='Nome del blocco';
const note=el('textarea','');note.rows=5;note.value=n.note;note.ariaLabel='Istruzioni per questo blocco';note.placeholder='Es. Scrivi codice semplice, senza librerie.';
const opts=models(),list_=[['','Scegli un modello…'],...opts.map(o=>[o.value,o.name+(o.local?' (LOCALE)':' (ONLINE)')])];
if(n.m&&!opts.some(o=>o.value===n.m))list_.push([n.m,(info(n.m)?.name||n.m)+' (non disponibile)']);
const edit=el('input','');edit.type='checkbox';edit.checked=n.edit;edit.onchange=()=>change(()=>{n.edit=edit.checked});
const allowed=el('label','',null,'bd-check');allowed.append(edit,el('span','Può proporre modifiche al codice (le approvi sempre tu)'));
const files=n.see==='some'?[div('bd-files',...(Object.keys(S.files).length?Object.keys(S.files).map(f=>{const c=el('input','');c.type='checkbox';c.checked=n.files.includes(f);c.onchange=()=>change(()=>{n.files=c.checked?[...n.files,f]:n.files.filter(x=>x!==f)});const l=el('label','',null,'bd-check');l.append(c,el('span',f));return l}):[el('small','Il progetto non ha file.')]))]:[];
return[el('b',ROLES[n.role].icon+' Blocco'),field('Nome',typed(name,v=>{n.name=v.slice(0,40)||ROLES[n.role].label},40)),
field('Modello',picker(list_,n.m,v=>change(()=>{n.m=v}),'Modello del blocco')),...(opts.length?[]:[el('small','Nessun modello pronto: apri “AI” in alto, collega un provider e premi “Prova connessione”.',null,'del')]),
field('Ruolo',picker(Object.entries(ROLES).map(([k,v])=>[k,v.icon+' '+v.label]),n.role,v=>change(()=>{if(n.name===ROLES[n.role].label)n.name=ROLES[v].label;n.role=v}),'Ruolo del blocco')),
field('Istruzioni',typed(note,v=>{n.note=v},2000)),
field('File che può vedere',picker([['all','Quelli che LIME manda all’AI'],['active','Solo il file aperto'],['none','Nessuno'],['some','Scelgo io']],n.see,v=>change(()=>{n.see=v}),'File che può vedere')),...files,allowed,
...linker(n.id),row(el('button','Duplica',duplicate),el('button','Elimina blocco',removeSelected))]}
function startPanel(){const t=el('textarea','');t.rows=8;t.value=board().request;t.ariaLabel='La tua richiesta';t.placeholder='Es. Aggiungi la funzione per calcolare la media e controlla che funzioni.';
return[el('b','▶ Richiesta'),field('Cosa vuoi',typed(t,v=>{board().request=v},4000)),...linker(START)]}
function edgePanel(e){return[el('b','Collegamento'),el('p',title(e.from)+' → '+title(e.to)),
field('Tipo',picker(Object.entries(LINKS).map(([k,v])=>[k,v.label]),e.type,v=>{const rest={...board(),edges:board().edges.filter(x=>x!==e)},no=refuse(rest,e.from,e.to,v);if(no){emit('notice',no);return panel()}change(()=>{e.type=v})},'Tipo di collegamento')),
...(e.type==='check'?[field('Giri di correzione, al massimo',picker([['1','1'],['2','2'],['3','3']],String(e.rounds),v=>change(()=>{e.rounds=+v}),'Giri di correzione'))]:[]),
el('small',e.type==='pass'?'Il secondo riceve il risultato del primo.':e.type==='check'?'Il secondo controlla il primo e può rimandargli il lavoro. Finiti i giri, si va avanti segnalando l’obiezione.':'Il primo può fare una domanda al secondo e riceve una risposta.'),
row(el('button','Elimina freccia',removeSelected))]}
// Cosa manca, in che ordine si lavora, quanto costa e cosa esce dal computer.
function summary(){const b=board(),{errors,warnings}=inspect(b,available),count=calls(b),total=[...count.values()].reduce((a,c)=>a+c,0);
const seen=choose(S.files,{active:S.active,goal:b.request,task:taskOf(b.request),scope:S.ai.scope}).seen;
let tokens=0;const online=new Set(),local=new Set();
for(const n of b.nodes){const files=visible(n,seen,S.active),m=info(n.m);tokens+=estimate(b,n,JSON.stringify(files.map(f=>seen[f])).length,count.get(n.id));if(m)for(const f of files)(m.local?local:online).add(f)}
const cloud=b.nodes.filter(n=>info(n.m)&&!info(n.m).local),secret=[...online].filter(f=>KEY.test(seen[f]));
const line=(x,cls)=>el('button',(cls==='del'?'✗ ':'⚠ ')+x.text,()=>x.node&&select({node:x.node}),'bd-msg '+cls);
const steps=order(b);
return[el('b','Controlli'),...(errors.length?errors.map(x=>line(x,'del')):[el('p','✓ Lo schema è pronto.',null,'bd-ok')]),...warnings.map(x=>line(x,'warn')),
el('b','Ordine di lavoro'),...(steps.length?steps.map((s,i)=>el('small',(i+1)+'. '+s.map(n=>n.name).join(' + ')+(s.filter(n=>info(n.m)?.local).length>1?' (i locali uno alla volta)':''))):[el('small','—')]),
el('small','Chiamate: al massimo '+total+' · circa '+tokens.toLocaleString('it')+' token (stima grossolana).'),
el('b','Cosa esce dal computer'),el('small',!cloud.length?'Nessun blocco online scelto.':'Ai servizi online ('+cloud.map(n=>n.name).join(', ')+'): la richiesta, il lavoro che ricevono'+(online.size?' e i file '+[...online].join(', '):'')+'.'),
...(cloud.length&&local.size?[el('small','Ciò che scrivono i modelli locali, codice compreso, può arrivare anche ai servizi online.',null,'del')]:[]),
...(secret.length?[el('small','Attenzione: in '+secret.join(', ')+' sembra esserci una chiave o un token.',null,'del')]:[]),
el('p','Trascina i blocchi per spostarli. Trascina il pallino di un blocco su un altro per collegarli.')]}
function panel(){const n=sel?.node&&sel.node!==START&&node(sel.node),e=sel?.edge&&edgeOf(sel.edge),top=ui.panel.scrollTop,same=ui.panel.dataset.of===JSON.stringify(sel);
const r=shown(),typing=document.activeElement===say;
ui.panel.replaceChildren(...(r?runPanel(r,n):n?nodePanel(n):sel?.node===START?startPanel():e?edgePanel(e):summary()),...(sel?[el('button',r?'Torna al riepilogo':'Controlli dello schema',()=>select(null))]:[]));
if(typing&&say.isConnected)say.focus()
ui.panel.dataset.of=JSON.stringify(sel);ui.panel.scrollTop=same?top:0}
function draw(){if(!root||root.hidden)return;toolbar();canvas();panel()}
// --- esecuzione ---
const say=el('input','');say.ariaLabel='Messaggio alle AI';say.placeholder='Scrivi alle AI che devono ancora lavorare (Invio)';
say.onkeydown=e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();const v=scrub(say.value.trim()).slice(0,2000);if(!v||!running())return;say.value='';run.notes.push(v);chat.add({kind:'user',text:v,phase:'Intervento'});run.info.push('Tu: '+v);panel()};
// Più eventi insieme ridisegnano una volta sola.
let pendingPaint=false,paintedBar='';
function repaint(){if(pendingPaint)return;pendingPaint=true;setTimeout(()=>{pendingPaint=false;if(!root||root.hidden)return;
const state=String([running(),run?.paused,run?.finish]);if(state!==paintedBar){paintedBar=state;toolbar()}canvas();panel()},30)}
function pause(){if(!running())return;if(run.paused){run.paused=false;run.resume()}else{run.paused=true;run.gate=new Promise(ok=>run.resume=ok)}repaint()}
function finishNow(){if(!running())return;run.finish=true;if(run.paused)pause();repaint()}
function stop(){if(!running())return;if(run.paused)pause();cancel()}
// Prima di partire: chi lavora, cosa riceve, quanto si chiama e cosa va online.
function confirmStart(b,seen){return new Promise(answer=>{const count=calls(b),total=[...count.values()].reduce((a,c)=>a+c,0),online=new Set(),local=new Set();let sum=0;
const rows=b.nodes.map(n=>{const m=info(n.m),files=visible(n,seen,S.active),est=estimate(b,n,JSON.stringify(files.map(f=>seen[f])).length,count.get(n.id));sum+=est;for(const f of files)(m.local?local:online).add(f);
return el('pre',n.name+' · '+m.name+'\n'+(m.local?'sul tuo PC':'ONLINE')+' · fino a '+count.get(n.id)+' chiamate · circa '+est.toLocaleString('it')+' token\nFile: '+(files.join(', ')||'nessuno'))});
const cloud=b.nodes.filter(n=>!info(n.m).local),secret=[...online].filter(f=>KEY.test(seen[f])),left=S.limits.requests?S.limits.requests-month().filter(u=>!u.local).length:Infinity;
const cloudCalls=cloud.reduce((a,n)=>a+count.get(n.id),0),warn=t=>el('small',t,null,'del');
const heavy=new Set(b.nodes.filter(n=>info(n.m).local).map(n=>n.m)).size>1;
let done=false;const closed=()=>{if(!$('dlg').open)end(false)},end=v=>{if(done)return;done=true;$('dlg').removeEventListener('close',closed);close();answer(v)};
modal(el('b','Prima di partire'),div('collabsum',...rows,el('p','In tutto: al massimo '+total+' chiamate, circa '+sum.toLocaleString('it')+' token (stima grossolana).'),
...(cloud.length&&local.size?[warn('Ciò che scrivono i modelli locali, codice compreso, può arrivare anche ai servizi online.')]:[]),
...(secret.length?[warn('Attenzione: in '+secret.join(', ')+' sembra esserci una chiave o un token, che verrebbe inviato online.')]:[]),
...(heavy?[el('small','Con più modelli locali diversi serve memoria: lavorano uno alla volta e può volerci molto.')]:[]),
...(cloudCalls>left?[warn('Il limite mensile di richieste potrebbe fermare tutto a metà (ne restano '+Math.max(0,left)+').')]:[])),
row(el('button','Annulla',()=>end(false)),el('button','Avvia',()=>end(true),'p')));$('dlg').addEventListener('close',closed)})}
async function start(){if(running())return;if(isBusy())return emit('notice','C’è già una richiesta in corso: attendi o annullala.');
const name=S.boards.now,b=structuredClone(board()),{errors}=inspect(b,available);
if(errors.length){select(null);run=null;draw();return emit('notice','Lo schema non è pronto: '+errors[0].text)}
const active=S.active,seen=choose(S.files,{active,goal:b.request,task:taskOf(b.request),scope:S.ai.scope}).seen,base={...S.files},project=S.project.id;
if(!await confirmStart(b,seen))return;
if(S.project.id!==project)return;
const request=scrub(b.request.trim()),ctl=claim('Lavagna AI: '+request.slice(0,60));if(!ctl)return emit('notice','C’è già una richiesta in corso: attendi o annullala.');
b.request=request;
const me=run={name,project,nodes:new Map(b.nodes.map(n=>[n.id,{status:'waiting',log:[],writing:0}])),notes:[],info:[],paused:false,finish:false,question:null,over:false,result:null,error:'',open:new Set()};
sel=null;chat.add({kind:'user',text:request});chat.add({kind:'info',text:'Lavagna “'+name+'” avviata: '+b.nodes.map(n=>n.name+' ('+info(n.m).name+')').join(', ')+'.'});S.chatRunning=true;persist();draw();
const ollama=new Set(b.nodes.filter(n=>find(parse(n.m).id)?.type==='ollama').map(n=>n.m));
const call=async(n,system,prompt)=>{const at=parse(n.m),state=me.nodes.get(n.id);state.writing=0;
const r=await complete(at.id,at.model,{system,prompt,expect:tokens(prompt.length)+1024,signal:ctl.signal,timeout:300,keepAlive:ollama.size>1?0:undefined,onThink:()=>{},
onText:t=>{state.writing=tokens(t.length);const s=ui.nodes.querySelector('[data-id="'+n.id+'"] .bd-state');if(s&&shown()===me)s.textContent='scrive… '+state.writing+' token'}});
if(r.truncated)throw new Error('risposta troncata (modello o richiesta troppo grandi).');return r.text};
const onEvent=e=>{const state=e.node&&me.nodes.get(e.node.id);
if(e.type==='status')state.status=e.status;
else if(e.type==='call'){if(!['review'].includes(state.status)||e.phase!=='Lavoro')state.status='working';state.log.push({phase:e.phase,received:scrub(e.system+'\n\n'+e.prompt),reply:'',error:''})}
else if(e.type==='reply'||e.type==='error'){const entry=state.log.findLast(x=>x.phase===e.phase&&!x.reply&&!x.error);if(entry)entry[e.type==='reply'?'reply':'error']=scrub(e.text).slice(0,20000)}
else if(e.type==='info')me.info.push(e.text);repaint()};
const control={aborted:()=>ctl.signal.aborted,finishNow:()=>me.finish,takeNotes:()=>me.notes.splice(0),wait:()=>me.paused?me.gate:undefined,
onFail:(n,phase,message)=>new Promise(ok=>{const answer=v=>{me.question=null;repaint();ok(v)};me.question={node:n,message:scrub(message),answer};sel=null;
if(root.hidden&&S.project.id===me.project)openBoard();emit('notice','Lavagna AI: “'+n.name+'” non risponde. Scegli cosa fare.');repaint()})};
// "Ferma" (da qui o da un'altra parte di LIME) sblocca anche la pausa e le domande in sospeso.
ctl.signal.addEventListener('abort',()=>{if(me.paused){me.paused=false;me.resume()}me.question?.answer('stop')});
try{const r=await runBoard({board:b,base,seenBy:n=>Object.fromEntries(visible(n,seen,active).map(f=>[f,base[f]])),isLocal:n=>info(n.m)?.local,call,on:onEvent,control});
const extra=[r.dissent.length?'Non tutti sono d’accordo:\n'+r.dissent.map(d=>'- '+d.who+': '+d.why).join('\n'):'',r.conflicts.length?'Versioni diverse e non unite, quindi non proposte: '+r.conflicts.join(', ')+'.':'',
r.failed.length?'ATTENZIONE: '+r.failed.join(', ')+' NON è stato cambiato, anche se la risposta dice il contrario. L’AI non ha indicato bene cosa modificare: riprova, o dai a “Programma” un modello più capace.':'',r.skipped.length?'Blocchi saltati: '+r.skipped.join(', ')+'.':''].filter(Boolean).join('\n\n');
me.result={answer:scrub(r.answer),extra:scrub(extra),files:r.files.map(f=>f.name)};
chat.add({kind:'final',text:r.answer+(extra?'\n\n'+extra:'')});
if(r.files.length||r.folders.length)propose({folders:r.folders,note:'Modifiche proposte dalla lavagna “'+name+'”. La spiegazione è nella scheda “Collaborazione”.',files:r.files,collab:true,base:Object.fromEntries(r.files.filter(f=>Object.hasOwn(base,f.name)).map(f=>[f.name,base[f.name]]))});
note('Attività AI','Lavagna conclusa'+(r.files.length||r.folders.length?': c’è una proposta da approvare.':'.'))}
catch(e){me.error=e.cancelled||ctl.signal.aborted?'Fermata. Nessun file è stato modificato.':'Non riuscita: '+scrub(e.message)+' Nessun file è stato modificato.';chat.add({kind:'error',text:'Lavagna. '+me.error})}
for(const s of me.nodes.values())if(s.status==='working'||s.status==='review'||s.status==='waiting')s.status='skipped';
me.over=true;release();S.chatRunning=false;persist();emit('ai:config');repaint()}
function runPanel(r,n){const text=(label,value,key)=>{const d=el('details','');d.open=r.open.has(key);d.ontoggle=()=>d.open?r.open.add(key):r.open.delete(key);d.append(el('summary',label),el('pre',value,null,'bd-text'));return d};
const q=r.question?[div('bd-question',el('b','“'+r.question.node.name+'” non risponde'),el('small',r.question.message,null,'del'),el('small','Il modello non viene sostituito. Cosa faccio?'),row(el('button','Riprova',()=>r.question.answer('retry'),'p'),el('button','Salta questo blocco',()=>r.question.answer('skip')),el('button','Ferma tutto',stop)))]:[];
if(n){const state=r.nodes.get(n.id);if(state){const m=info(n.m);return[el('b',ROLES[n.role].icon+' '+n.name),el('small',(m?m.name:n.m)+' · '+STATUS[state.status]),...q,
...(state.log.length?state.log.flatMap((x,i)=>[el('b',x.phase),text('Ha ricevuto',x.received,n.id+'i'+i),x.error?el('small',x.error,null,'del'):el('pre',x.reply||'in attesa della risposta…',null,'bd-text')]):[el('small',works(board(),n)||state.status!=='done'?'Non ha ancora ricevuto niente.':'Non è stato necessario chiamarlo.')])]}}
const title_=!r.over?(r.question?'In attesa di te':r.paused?'In pausa (le chiamate già partite finiscono)':r.finish?'Sto concludendo…':'Le AI stanno lavorando'):r.error?'Esecuzione interrotta':'Esecuzione finita';
return[el('b',title_),...q,...(r.error?[el('small',r.error,null,'del')]:[]),
...(r.result?[...(r.result.extra?[el('pre',r.result.extra,null,'bd-text del')]:[]),el('b','Risposta'),el('pre',r.result.answer,null,'bd-text'),
...(r.result.files.length?[el('small','File da approvare: '+r.result.files.join(', ')),...(pending()?.collab?[el('button','Vedi le modifiche e approva',()=>{hide();chat.show()},'p')]:[])]:[el('small','Nessuna modifica ai file.')])]:[]),
...(r.over?[el('button','Chiudi l’esecuzione e modifica lo schema',()=>{run=null;draw()})]:[say]),
...r.info.map(t=>el('small',t)),el('small','Clicca un blocco per leggere cosa ha ricevuto e cosa ha risposto.')]}
// --- schemi ---
const uniqueName=name=>{const base=scrub(name).trim().slice(0,36)||'Schema';let n=base,i=2;while(Object.hasOwn(store().all,n)||n==='__proto__')n=base+' '+i++;return n};
function addSchema(name,value){if(Object.keys(store().all).length>=30)return emit('notice','Al massimo 30 schemi per progetto.');name=uniqueName(name);S.boards.all[name]=value;S.boards.now=name;reset();persist();draw();fit()}
function ask(text,value,ok,...more){const i=el('input','');i.value=value;i.maxLength=36;i.ariaLabel='Nome dello schema';const go=()=>{if(!i.value.trim())return i.focus();close();ok(i.value)};i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
modal(el('b',text),i,...more,row(el('button','Annulla',close),el('button','OK',go,'p')));i.focus();i.select()}
function newSchema(){const t=picker([['','Lavagna vuota'],...Object.keys(TEMPLATES).map(n=>[n,n])],Object.keys(TEMPLATES)[0],()=>{},'Schema pronto');
ask('Nuovo schema','Nuovo schema',name=>addSchema(name,t.value?fromTemplate(t.value):empty()),el('small','Parti da'),t)}
function renameSchema(){const old=S.boards.now;ask('Rinomina schema',old,value=>{if(scrub(value).trim()===old)return;const name=uniqueName(value);S.boards.all=Object.fromEntries(Object.entries(S.boards.all).map(([k,v])=>[k===old?name:k,v]));S.boards.now=name;persist();draw()})}
function deleteSchema(){confirmBox('Eliminare lo schema “'+S.boards.now+'”? Non si può annullare: esportalo prima se vuoi tenerlo.',()=>{delete S.boards.all[S.boards.now];reset();store();persist();draw();fit()})}
function exportSchema(){const a=document.createElement('a'),data=cleanBoard(board(),scrub);a.href=URL.createObjectURL(new Blob([JSON.stringify({limeBoard:1,name:S.boards.now,...data},null,2)],{type:'application/json'}));
a.download='lime-schema-'+(S.boards.now.replace(/[^\p{L}\p{N} _-]+/gu,'').trim()||'ai')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function importSchema(file){let d;try{if(file.size>1e6)throw 0;d=JSON.parse(await file.text());if(d?.limeBoard!==1)throw 0}catch{return emit('notice','File non valido: non è uno schema di LIME.')}
addSchema(typeof d.name==='string'?d.name:'Schema importato',cleanBoard(d,scrub))}
function toolbar(){const add_=picker([['','+ Blocco…'],...Object.entries(ROLES).map(([k,v])=>[k,v.icon+' '+v.label])],'',v=>{add_.value='';if(v)add(v)},'Aggiungi blocco');
const file=el('input','');file.type='file';file.accept='.json,application/json';file.hidden=true;file.id='bd-import';file.onchange=()=>file.files[0]&&importSchema(file.files[0]);
const group=(...c)=>div('bd-group',...c),off=(b,v)=>{b.disabled=v;return b};
const go=running()?[button(run.paused?'▶ Riprendi':'⏸ Pausa',pause,'Mette in pausa prima della prossima chiamata'),off(button('Concludi ora',finishNow,'Salta il resto e fa rispondere subito'),run.finish),button('■ Ferma',stop,'Ferma tutto','p')]:[button('▶ Avvia',start,'Fa lavorare le AI','p')];
ui.bar.replaceChildren(el('b','Lavagna AI'),
group(picker(Object.keys(store().all).map(n=>[n,n]),S.boards.now,v=>{S.boards.now=v;reset();persist();draw();fit()},'Schema'),button('Nuovo',newSchema),button('Rinomina',renameSchema),button('Elimina schema',deleteSchema),button('Esporta',exportSchema),button('Importa',()=>file.click()),file),
group(add_,button('Duplica',duplicate,'Duplica il blocco (Ctrl+D)'),button('Elimina',removeSelected,'Elimina la selezione (Canc)'),off(button('↶',()=>step(undo,redo),'Annulla (Ctrl+Z)'),!undo.length),off(button('↷',()=>step(redo,undo),'Ripeti (Ctrl+Y)'),!redo.length)),
group(button('Allinea',arrange,'Mette i blocchi in ordine'),button('−',()=>zoom(1/1.25),'Riduci (-)'),button('+',()=>zoom(1.25),'Ingrandisci (+)'),button('Adatta',fit,'Adatta alla finestra (0)')),
group(...go,button('Chiudi',hide,'Chiudi la lavagna')));
if(running())for(const c of ui.bar.querySelectorAll('select,button'))if(!['Chiudi','Allinea','−','+','Adatta','Concludi ora','■ Ferma','⏸ Pausa','▶ Riprendi'].includes(c.textContent))c.disabled=true}
// --- mouse e tastiera ---
const point=e=>{const r=ui.stage.getBoundingClientRect();return{x:(e.clientX-r.left-view.x)/view.k,y:(e.clientY-r.top-view.y)/view.k}};
function down(e){if(e.button>0||e.target.closest('.bd-minibox'))return;const port=e.target.closest('.bd-port'),box=e.target.closest('.bd-node'),edge=e.target.closest('.bd-edge');
if(edge)return select({edge:edge.dataset.edge});
e.preventDefault();ui.stage.setPointerCapture(e.pointerId);const start={x:e.clientX,y:e.clientY};
if(port){if(locked())return;drag={kind:'link',from:box.dataset.id,start};return}
if(box){const id=box.dataset.id,at=place(id);box.focus({preventScroll:true});select({node:id});if(running())return;drag={kind:'node',id,start,ox:at.x,oy:at.y,moved:false};return}
ui.stage.focus({preventScroll:true});drag={kind:'pan',start,ox:view.x,oy:view.y,moved:false}}
function move(e){if(!drag)return;const dx=e.clientX-drag.start.x,dy=e.clientY-drag.start.y;if(Math.abs(dx)+Math.abs(dy)>3)drag.moved=true;
if(drag.kind==='pan'){view.x=drag.ox+dx;view.y=drag.oy+dy;return transform()}
if(drag.kind==='link'){draft={from:drag.from,...point(e)};return drawEdges()}
if(!drag.moved)return;if(!drag.saved){remember();drag.saved=true}const at=place(drag.id);at.x=Math.round(drag.ox+dx/view.k);at.y=Math.round(drag.oy+dy/view.k);
const box=ui.nodes.querySelector('[data-id="'+drag.id+'"]');box.style.left=at.x+'px';box.style.top=at.y+'px';drawEdges();minimap()}
function up(e){const d=drag;drag=null;if(!d)return;
if(d.kind==='pan'){if(!d.moved&&sel)select(null);return}
if(d.kind==='node'){if(!d.saved)return;const at=place(d.id);at.x=Math.round(at.x/GRID)*GRID;at.y=Math.round(at.y/GRID)*GRID;persist();return draw()}
draft=null;drawEdges();const to=e.type==='pointerup'&&document.elementFromPoint(e.clientX,e.clientY)?.closest('.bd-node')?.dataset.id;if(to&&to!==d.from)askLink(d.from,to)}
function keys(e){if(e.target.closest('input,textarea,select'))return;const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey,done=()=>{e.preventDefault();e.stopPropagation()};
if(ctrl&&k==='z'){done();return e.shiftKey?step(redo,undo):step(undo,redo)}if(ctrl&&k==='y'){done();return step(redo,undo)}if(ctrl&&k==='d'){done();return duplicate()}if(ctrl)return;
const edge=e.target.closest('.bd-edge');if(edge&&(k==='enter'||k===' ')){done();return select({edge:edge.dataset.edge})}
if(k==='delete'||k==='backspace'){done();return removeSelected()}if(k==='escape'){done();return select(null)}
if(!e.target.closest('.bd-stage'))return;
if(k==='+'||k==='='){done();return zoom(1.25)}if(k==='-'){done();return zoom(1/1.25)}if(k==='0'){done();return fit()}
const d={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[k];if(!d)return;done();const far=e.shiftKey?GRID*5:GRID;
if(!sel?.node){view.x-=d[0]*far*2;view.y-=d[1]*far*2;return transform()}
change(()=>{const at=place(sel.node);at.x+=d[0]*far;at.y+=d[1]*far})}
function build(){root=div('');root.id='board';root.role='dialog';root.ariaLabel='Lavagna delle AI';root.hidden=true;
ui.bar=div('bd-bar');ui.svg=SVG('svg',{class:'bd-svg'});ui.nodes=div('bd-nodes');ui.world=div('bd-world',ui.svg,ui.nodes);
ui.mini=el('canvas','',null,'bd-mini');ui.mini.width=180;ui.mini.height=110;ui.mini.ariaLabel='Minimappa';
ui.mini.onpointerdown=ui.mini.onpointermove=e=>{if(!(e.buttons&1)||!ui.mini.map)return;const r=ui.mini.getBoundingClientRect(),s=ui.stage.getBoundingClientRect(),{k,ox,oy}=ui.mini.map;
view.x=s.width/2-((e.clientX-r.left)*ui.mini.width/r.width-ox)/k*view.k;view.y=s.height/2-((e.clientY-r.top)*ui.mini.height/r.height-oy)/k*view.k;transform()};
ui.stage=div('bd-stage',ui.world,div('bd-minibox',ui.mini));ui.stage.tabIndex=0;ui.stage.ariaLabel='Griglia dei blocchi';
ui.stage.onpointerdown=down;ui.stage.onpointermove=move;ui.stage.onpointerup=ui.stage.onpointercancel=up;
ui.stage.onwheel=e=>{e.preventDefault();const r=ui.stage.getBoundingClientRect();zoom(e.deltaY<0?1.1:1/1.1,e.clientX-r.left,e.clientY-r.top)};
ui.stage.onfocusin=e=>{const box=e.target.closest('.bd-node');if(box&&sel?.node!==box.dataset.id&&!drag)select({node:box.dataset.id})};
// La griglia non deve scorrere da sola quando un blocco fuori vista riceve il focus.
ui.stage.onscroll=()=>{ui.stage.scrollLeft=ui.stage.scrollTop=0};
ui.panel=div('bd-panel');root.append(ui.bar,div('bd-body',ui.stage,ui.panel));document.body.append(root);
// I tasti valgono anche quando il pulsante appena premuto è stato ridisegnato e il fuoco è tornato alla pagina.
addEventListener('keydown',e=>{if(!root.hidden&&!$('dlg').open&&(e.target===document.body||root.contains(e.target)))keys(e)});
new ResizeObserver(()=>{if(!root.hidden)minimap()}).observe(ui.stage)}
function openBoard(){if(!root)build();store();if(running()&&run.project===S.project.id)S.boards.now=run.name;reset();root.hidden=false;draw();fit();ui.stage.focus({preventScroll:true})}
function hide(){if(root)root.hidden=true}
function startBoard(hooks){chat=hooks;on('project:switched',hide);on('ai:config',()=>{if(root&&!root.hidden){canvas();panel()}})}
export {openBoard,startBoard};
