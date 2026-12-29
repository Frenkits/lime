// Editor a blocchi: ogni ramo e ogni ciclo ha la sua lista di passi.
import {S} from '../core/state.js';
import {$,el,row,modal,close} from '../ui/components.js';
import {STEPS,BLOCKS,CONDS,TRIG,TEMPLATES,blank} from './config.js';
import {render,emit} from '../core/event-bus.js';
const select=(options,value,change,label)=>{const s=el('select','');s.ariaLabel=label;for(const[k,v]of options)s.add(new Option(v,k));s.value=value;s.onchange=()=>change(s.value);return s};
const field=(obj,key,label,type='text')=>{const i=el('input','');i.type=type;i.value=obj[key]??'';i.ariaLabel=label;i.placeholder=label;i.oninput=()=>obj[key]=type==='number'?+i.value:i.value;return i};
function chooser(i){modal(el('p','Da cosa vuoi partire?'),...Object.entries(TEMPLATES).map(([n,t])=>row(el('button',n,()=>open(i,{...structuredClone(t),on:true})))),row(el('button','Annulla',close)))}
const editAuto=i=>S.autos[i]?open(i,structuredClone(S.autos[i])):chooser(i);
function open(i,a){const flow=el('div',''),error=el('small','');error.className='del';
const draw=()=>flow.replaceChildren(list(a.steps,'passi'));
function list(steps,name){const box=el('div','');box.className='flow';
steps.forEach((s,j)=>box.append(node(steps,s,j)));
const add=select([['','Aggiungi un passo…'],...Object.entries(STEPS),...Object.entries(BLOCKS)],'',v=>{if(v){steps.push(blank(v));draw()}},'Aggiungi in '+name);box.append(add);return box}
function node(steps,s,j){const move=to=>{steps.splice(to,0,...steps.splice(j,1));draw()};
const up=el('button','↑',()=>move(j-1));up.disabled=!j;up.ariaLabel='Sposta su';const del=el('button','×',()=>{steps.splice(j,1);draw()});del.ariaLabel='Togli passo';
const head=row(el('span',typeof s==='string'?STEPS[s]:BLOCKS[s.t]),up,del),box=el('div','');box.className='node';box.append(head);
head.draggable=true;head.ondragstart=e=>e.dataTransfer.setData('lime-step',j);head.ondragover=e=>e.preventDefault();
box.ondrop=e=>{const from=e.dataTransfer.getData('lime-step');if(from==='')return;e.preventDefault();e.stopPropagation();if(steps[+from]!==undefined){steps.splice(j,0,...steps.splice(+from,1));draw()}};
if(typeof s==='string')return box;
if(s.t==='if'){const c=s.cond;box.append(select(Object.entries(CONDS),c.type,v=>{c.type=v;draw()},'Condizione'));
if(c.type==='equals'||c.type==='greater')box.append(field(c,'name','Nome della variabile'));
if(!['errors','noerrors'].includes(c.type))box.append(field(c,'value','Valore'));
box.append(el('small','Allora'),list(s.then,'allora'),el('small','Altrimenti'),list(s.else,'altrimenti'))}
if(s.t==='each')box.append(field(s,'ext','Estensione, es. .js (vuoto = tutti)'),list(s.do,'ogni file'));
if(s.t==='repeat')box.append(el('small','Quante volte (massimo 20)'),field(s,'times','Volte','number'),select([['','sempre tutte le volte'],['noerrors','fermati quando non ci sono errori']],s.until,v=>s.until=v,'Quando fermarsi'),list(s.do,'ripetizione'));
if(s.t==='set')box.append(field(s,'name','Nome della variabile'),select([['=','diventa'],['+','aumenta di']],s.op,v=>s.op=v,'Operazione'),field(s,'value','Valore'));
if(s.t==='log')box.append(field(s,'text','Testo'));
if(s.t==='ai')box.append(field(s,'prompt','Cosa chiedere all’AI'));
if(s.t==='commit')box.append(field(s,'message','Messaggio del commit'));
if(s.t==='call')box.append(select([['','Scegli…'],...S.autos.filter((x,k)=>k!==i).map(x=>[x.name,x.name])],s.flow,v=>s.flow=v,'Automazione da usare'));
if(s.t==='plugin'){const all=Object.entries(S.plugins).flatMap(([id,p])=>p.commands.map(c=>[id+'\n'+c,c+' ('+p.name+')']));
box.append(select([['',all.length?'Scegli…':'Nessun plugin installato'],...all],s.id?s.id+'\n'+s.command:'',v=>{[s.id='',s.command='']=v.split('\n')},'Comando del plugin'))}
return box}
const n=field(a,'name','Nome'),x=field(a,'ext','Estensione, es. .js (vuoto = tutti)');
const save=()=>{const name=a.name.trim();if(!name)return error.textContent='Scrivi un nome.';
if(S.autos.some((o,k)=>k!==i&&o.name===name))return error.textContent='Esiste già un’automazione con questo nome.';
const old=S.autos[i]?.name;const next={name,trigger:a.trigger,ext:a.ext.trim(),on:a.on,steps:a.steps};
// Se cambia nome, chi la richiama continua a trovarla.
if(old&&old!==name){const rename=steps=>steps.forEach(s=>{if(typeof s==='string')return;if(s.t==='call'&&s.flow===old)s.flow=name;for(const k of['then','else','do'])if(s[k])rename(s[k])});for(const o of S.autos)rename(o.steps);rename(next.steps)}
S.autos[i]=next;close();render();emit('project:updated')};
draw();modal(el('small','Nome'),n,el('small','Quando parte'),select(Object.entries(TRIG),a.trigger,v=>a.trigger=v,'Quando parte'),el('small','Solo per i file'),x,el('small','Nei testi puoi usare {{file}}, {{errori}}, {{progetto}}, {{data}} e le tue variabili.'),flow,error,row(el('button','Annulla',close),el('button','Salva automazione',save,'p')));
const d=$('dlg');d.classList.add('big');d.addEventListener('close',()=>d.classList.remove('big'),{once:true})}
export {editAuto};
