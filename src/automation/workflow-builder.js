import {S} from '../core/state.js';
import {el,row,modal,close} from '../ui/components.js';
import {STEPS,TRIG} from './config.js';
import {render} from '../core/event-bus.js';
function editAuto(i){const a=S.autos[i]||{name:'Nuova automazione',trigger:'save',ext:'',on:true,steps:[]},n=el('input',''),t=el('select',''),x=el('input','');n.value=a.name;x.value=a.ext;x.placeholder='Condizione: estensione, es. .js';for(const[k,v]of Object.entries(TRIG))t.add(new Option(v,k));t.value=a.trigger;
let steps=[...a.steps],from=0;const flow=el('div',''),add=el('select','');add.add(new Option('Aggiungi un nodo…',''));for(const[k,v]of Object.entries(STEPS))add.add(new Option(v,k));
const move=(f,to)=>{steps.splice(to,0,...steps.splice(f,1));draw()};
const draw=()=>flow.replaceChildren(...steps.map((k,j)=>{const up=el('button','↑',()=>move(j,j-1));up.disabled=!j;const d=row(el('span',STEPS[k]),up,el('button','×',()=>{steps.splice(j,1);draw()}));d.className='row node';d.draggable=true;d.ondragstart=e=>{from=j;e.dataTransfer.setData('text',k)};d.ondragover=e=>e.preventDefault();d.ondrop=e=>{e.preventDefault();move(from,j)};return d}));
add.onchange=()=>{if(add.value)steps.push(add.value);add.value='';draw()};draw();
modal(el('small','Nome'),n,el('small','Trigger'),t,el('small','Condizione'),x,flow,add,row(el('button','Annulla',close),el('button','Salva automazione',()=>{S.autos[i]={name:n.value,trigger:t.value,ext:x.value.trim(),on:a.on,steps};close();render()},'p')))}

export {editAuto};
