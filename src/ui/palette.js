import {S,persist} from '../core/state.js';
import {el,row,modal,close} from './components.js';
import {openFile} from '../editor/tabs.js';
import {list as projects,switchTo} from '../storage/project-manager.js';
import {run as runPlugin} from '../plugins/host.js';
import {runAuto} from '../automation/automation-engine.js';
import {run} from '../automation/execution-engine.js';
import {ask} from '../collab/room.js';
const commands=[],register=(cat,name,run,key='')=>commands.push({cat,name,run,key});
function palette(){const i=el('input',''),l=el('div','');i.placeholder='Cerca un comando o scrivi una richiesta per l’AI';let hits=[],at=0;
const all=[...commands,...Object.keys(S.files).map(n=>({cat:'File',name:'Apri '+n,run:()=>openFile(n),key:''})),...projects().filter(p=>p.id!==S.project.id).map(p=>({cat:'Progetto',name:'Passa a '+p.name,run:()=>switchTo(p.id),key:''})),...Object.entries(S.plugins).filter(([,x])=>x.enabled).flatMap(([id,x])=>x.commands.map(c=>({cat:'Plugin',name:c+' ('+x.name+')',run:()=>runPlugin(id,c),key:''}))),...S.autos.map(a=>({cat:'Automazione',name:'Avvia '+a.name,run:()=>runAuto(a),key:''}))];
const pick=c=>{close();if(!c.free){S.recent=[c.name,...S.recent.filter(n=>n!==c.name)].slice(0,5);persist()}c.run()};
const list=()=>{l.replaceChildren(...hits.map((c,k)=>row(el('button',c.cat+': '+c.name+(c.key?'  ('+c.key+')':''),()=>pick(c),k===at?'on':''))));l.children[at]?.scrollIntoView({block:'nearest'})};
const find=()=>{const q=i.value.toLowerCase(),r=c=>(S.recent.indexOf(c.name)+1)||9;hits=all.filter(c=>(c.cat+' '+c.name).toLowerCase().includes(q)).sort((a,b)=>r(a)-r(b));if(!hits.length)hits=[{cat:'LIME AI',name:i.value,run:()=>ask(i.value),free:1}];at=0;list()};
i.oninput=find;i.onkeydown=e=>{const s={ArrowDown:1,ArrowUp:-1}[e.key];if(s){e.preventDefault();at=(at+s+hits.length)%hits.length;list()}if(e.key==='Enter'){e.preventDefault();pick(hits[at])}};
l.style.cssText='max-height:50vh;overflow:auto';find();modal(i,l);i.focus()}

export {commands,palette,register};
