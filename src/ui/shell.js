// Cornice dell'interfaccia: barra laterale, menu a comparsa e suggerimenti. Non cambia cosa fanno i comandi.
import {S,persist} from '../core/state.js';
import {$,el} from './components.js';
const narrow=()=>matchMedia('(max-width:760px)').matches;
let drawer=false; // sugli schermi piccoli la barra si apre sopra il contenuto
function applyShell(){const a=document.querySelector('aside');a.hidden=narrow()?!drawer:!!S.set.noSide;$('bside').ariaExpanded=String(!a.hidden)}
function toggleSide(open){const a=document.querySelector('aside'),next=open??a.hidden;if(narrow())drawer=next;else{S.set.noSide=!next;persist()}applyShell()}
const closeDrawer=()=>{if(narrow()&&drawer){drawer=false;applyShell()}};
// Un menu: un pulsante che apre un riquadro; si chiude scegliendo, con Esc o cliccando fuori.
function menu(label,...items){const box=el('div','',null,'menu'),pop=el('div','',null,'menu-pop'),b=el('button',label+' ▾',()=>set(pop.hidden));
const set=open=>{if(open)for(const p of document.querySelectorAll('.menu-pop'))p.hidden=true;pop.hidden=!open;b.ariaExpanded=String(open);if(open){pop.classList.remove('left');if(pop.getBoundingClientRect().right>innerWidth-4)pop.classList.add('left')}};
b.ariaHasPopup='true';b.dataset.menu=label;pop.hidden=true;pop.append(...items);
pop.addEventListener('click',e=>{const x=e.target.closest('button');if(x&&!x.dataset.keep)set(false)});
box.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){e.stopPropagation();set(false);b.focus()}});
box.append(b,pop);return box}
const tip=(node,text)=>{node.title=text;return node};
function startShell(){$('bside').onclick=()=>toggleSide();
addEventListener('pointerdown',e=>{if(!e.target.closest?.('.menu'))for(const p of document.querySelectorAll('.menu-pop'))p.hidden=true},true);
addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()});
matchMedia('(max-width:760px)').addEventListener('change',()=>{drawer=false;applyShell()});applyShell()}
export {narrow,applyShell,toggleSide,closeDrawer,menu,tip,startShell};
