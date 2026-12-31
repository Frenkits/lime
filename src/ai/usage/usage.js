// Solo dati reali: i token vengono dal provider; il costo compare se il provider lo comunica o se inserisci i prezzi.
import {isLeaving} from '../../core/leaving.js';
import {S,persist} from '../../core/state.js';
S.usage??=[];S.limits??={requests:0,budget:0,warn:80};S.prices??={};
const month=()=>S.usage.filter(u=>new Date(u.t).toISOString().slice(0,7)===new Date().toISOString().slice(0,7));
function cost(u){if(u.cost!=null)return{v:u.cost,estimated:false};if(u.local)return{v:0,estimated:false};const p=S.prices[u.provider+'/'+u.model];
return p&&u.input!=null&&u.output!=null?{v:(u.input*p.input+u.output*p.output)/1e6,estimated:true}:null}
function totals(list){const t={requests:0,errors:0,input:0,output:0,cost:0,estimated:false,unknown:0};
for(const u of list){t.requests++;if(u.error)t.errors++;t.input+=u.input||0;t.output+=u.output||0;const c=cost(u);if(c){t.cost+=c.v;t.estimated||=c.estimated}else if(!u.error)t.unknown++}return t}
function guard(local){if(local)return;const t=totals(month().filter(u=>!u.local)),l=S.limits;
if(l.requests&&t.requests>=l.requests)throw new Error('limite mensile di richieste raggiunto ('+l.requests+').');
if(l.budget&&t.cost>=l.budget)throw new Error('budget mensile raggiunto.')}
function record(u){S.usage.push({t:Date.now(),...u});if(S.usage.length>1000)S.usage.shift();if(!isLeaving())persist();
const t=totals(month().filter(x=>!x.local)),l=S.limits,near=(v,max)=>max&&v>=max*l.warn/100;
return near(t.requests,l.requests)||near(t.cost,l.budget)?'Attenzione: hai superato il '+l.warn+'% del limite mensile.':''}
export {month,cost,totals,guard,record};
