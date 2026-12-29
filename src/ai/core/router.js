// Decide quale agente, provider e modello usare. In modalità manuale non cambia mai da solo.
import {S} from '../../core/state.js';
import {find,ready,isLocal,list} from './provider-manager.js';
const TASKS={code:'Generazione di codice',debug:'Correzione errori',review:'Revisione',analysis:'Analisi del progetto',docs:'Documentazione',simple:'Spiegazioni e compiti semplici'};
S.ai.routing??={on:false,preferLocal:false,map:{},fallback:''};
const taskOf=g=>/corregg|bug|errore|debug/i.test(g)?'debug':/rivedi|revisione|review/i.test(g)?'review':/analizza|architettur|performance|dipendenz/i.test(g)?'analysis':/document|readme/i.test(g)?'docs':/spiega/i.test(g)?'simple':'code';
const pick=(id,model)=>{const p=find(id);return p&&ready({...p,model:model||p.model})?{id,model:model||p.model}:null};
// Valore "provider|modello"
const parse=v=>{const[i,...m]=(v||'').split('|');return pick(i,m.join('|'))};
function route(task,agent){const r=S.ai.routing;
if(agent?.model){const a=parse(agent.model);if(!a)throw new Error('il modello dell’agente “'+agent.name+'” non è disponibile.');return{...a,why:'agente'}}
if(r.on){if(r.map[task]){const m=parse(r.map[task]);if(m)return{...m,why:'regola: '+TASKS[task]};throw new Error('il modello assegnato a “'+TASKS[task]+'” non è disponibile.')}
if(r.preferLocal){const l=list().find(p=>isLocal(p)&&ready(p));if(l)return{id:l.id,model:l.model,why:'preferenza locale'}}}
const m=pick(S.ai.active);if(!m)throw new Error('nessun modello pronto. Apri “AI” in alto e collega un provider.');return{...m,why:'scelta manuale'}}
// Solo se il routing è attivo e l'utente ha scelto esplicitamente la riserva.
const fallbackFor=used=>{const r=S.ai.routing;if(!r.on||!r.fallback)return null;const f=parse(r.fallback);return f&&(f.id!==used.id||f.model!==used.model)?{...f,why:'riserva'}:null};
export {TASKS,taskOf,route,fallbackFor,parse};
