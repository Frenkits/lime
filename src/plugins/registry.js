// I plugin installati: versioni, regole dei permessi, dati, registro. Qui non si esegue codice.
import {S,persist} from '../core/state.js';
import {emit} from '../core/event-bus.js';
import {PERMISSIONS,RULES,choices,NEED,parse} from './manifest.js';
S.plugins??={};S.pluginTrash??={};S.pluginSettings??={};
const KEEP=3,LOG=30;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const valid=(p,v)=>choices(p).some(([k])=>k===v);
// Regole valide solo per i permessi che il plugin chiede; i nuovi prendono il valore indicato.
const rulesFor=(permissions,old,fresh)=>Object.fromEntries(permissions.map(p=>[p,valid(p,old?.[p])?old[p]:typeof fresh==='function'?fresh(p):valid(p,fresh)?fresh:'deny']));
// Chi aveva già installato un plugin aveva accettato tutto: resta così.
const ruleOf=(plugin,p)=>valid(p,plugin.rules?.[p])?plugin.rules[p]:p==='terminal'?'deny':'allow';
const FIRST={ai:'ask',clipboard:'ask',terminal:'deny'};
const defaultRule=p=>valid(p,S.pluginSettings.defaults?.[p])?S.pluginSettings.defaults[p]:FIRST[p]||'allow';
const seconds=()=>[10,20,60,120].includes(S.pluginSettings.seconds)?S.pluginSettings.seconds:20;
function settings(change){Object.assign(S.pluginSettings,change);persist();emit('plugins:changed')}
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false};
// Le dipendenze che non ci sono, sono spente o sono troppo vecchie.
function missing(plugin){return(plugin.requires||[]).filter(r=>{const[,name,min]=r.match(NEED);
return!Object.values(S.plugins).some(x=>x!==plugin&&x.enabled&&x.name.toLowerCase()===name.trim().toLowerCase()&&!(min&&newer(min,x.version||'1.0.0')))})}
// Quante volte è partito, quanto ci ha messo, se è andato male.
function measured(plugin,{ms,start,error}){const s=plugin.stats??={runs:0,errors:0,total:0};s.runs++;s.total+=ms;s.last=ms;s.start=start;s.lastError=error?String(error).slice(0,300):'';if(error)s.errors++}
function clearLogs(){for(const x of Object.values(S.plugins)){x.log=[];delete x.stats}persist();emit('plugins:changed')}
function clearTrash(){S.pluginTrash={};persist();emit('plugins:changed')}
function log(plugin,text){(plugin.log??=[]).unshift({t:Date.now(),text:String(text).slice(0,300)});plugin.log.length=Math.min(plugin.log.length,LOG);persist()}
// Lo stesso plugin = stesso nome e stesso autore. Un omonimo di un altro autore non eredita niente.
// Tra gli omonimi dello stesso autore vale quello con la stessa firma, poi quello non firmato.
function find(m,signer=''){const same=Object.entries(S.plugins).filter(([id,x])=>(x.base||id)===m.id),by=same.filter(([,x])=>(x.author||'')===m.author);
return{mine:(by.find(([,x])=>(x.signer||'')===signer)||by.find(([,x])=>!x.signer)||by[0])?.[0]??null,others:same.map(([id])=>id)}}
function freeSlot(m){let id=m.id,name=m.name,i=2;while(Object.hasOwn(S.plugins,id)){id=m.id+'~'+i;name=m.name+' ('+i+')';i++}return{id,name}}
// I dati lasciati da parte tornano solo allo stesso autore.
function recoverable(m){const{id}=freeSlot(m),x=S.pluginTrash[id];return x&&(x.author||'')===m.author?x:null}
const record=(m,code,extra)=>({...m,code,...extra});
function save(id,next){const before=S.plugins[id];S.plugins[id]=next;if(persist())return true;before?S.plugins[id]=before:delete S.plugins[id];return false}
// Un plugin firmato si aggiorna solo con la stessa chiave.
const sameSigner=(old,signer)=>!old.signer||old.signer===signer;
const validSigner=s=>/^[0-9a-f]{64}$/.test(s)?s:'';
function add(code,{rules,separate,recover,signer=''}={}){const m=parse(code),{mine}=find(m,signer);
if(mine&&!separate&&!sameSigner(S.plugins[mine],signer))return null;
if(mine&&!separate){const old=S.plugins[mine],changed=old.code!==code;
const next=record({...m,id:mine,name:old.name,base:old.base||m.id},code,{enabled:old.enabled,signer:old.signer||signer,data:old.data||{},rules:rulesFor(m.permissions,rules??old.rules,p=>old.permissions.includes(p)?ruleOf(old,p):defaultRule(p)),
date:changed?Date.now():old.date,history:changed?[{version:old.version||'1.0.0',code:old.code,date:Date.now()},...old.history||[]].slice(0,KEEP):old.history||[],log:old.log||[]});
if(!save(mine,next))return null;log(next,'aggiornato dalla versione '+(old.version||'1.0.0')+' alla '+m.version);return mine}
const{id,name}=freeSlot(m),kept=recover?recoverable(m):null;
const next=record({...m,id,name,base:m.id},code,{enabled:true,signer,data:kept?.data||{},rules:rulesFor(m.permissions,rules??kept?.rules,defaultRule),date:Date.now(),history:[],log:[]});
if(!save(id,next))return null;if(kept)delete S.pluginTrash[id];log(next,'installata la versione '+m.version+(kept?', con i dati di prima':''));return id}
// Torna a una versione precedente: dati e scelte sui permessi restano; quella di adesso si può riprendere.
function rollback(id,index){const old=S.plugins[id],h=old?.history?.[index];if(!h)return false;const m=parse(h.code);
const history=[{version:old.version||'1.0.0',code:old.code,date:Date.now()},...old.history.filter((_,i)=>i!==index)].slice(0,KEEP);
const next=record({...m,id,name:old.name,base:old.base||m.id},h.code,{enabled:old.enabled,data:old.data||{},rules:rulesFor(m.permissions,old.rules,'ask'),signer:old.signer||'',date:Date.now(),history,log:old.log||[]});
if(!save(id,next))return false;log(next,'tornato alla versione '+m.version);emit('plugins:changed');return true}
// Rimuovendo, i dati restano da parte finché non chiedi di eliminarli.
function remove(id,{erase=false}={}){const x=S.plugins[id];if(!x)return;delete S.plugins[id];
if(erase)delete S.pluginTrash[id];else S.pluginTrash[id]={data:x.data||{},rules:x.rules,author:x.author||''};
persist();emit('plugins:changed')}
function setRule(id,p,value){const x=S.plugins[id];if(!x||!x.permissions.includes(p)||!valid(p,value))return;x.rules={...rulesFor(x.permissions,x.rules,'allow'),[p]:value};log(x,'permesso “'+PERMISSIONS[p].split(' (')[0]+'”: '+RULES[value]);emit('plugins:changed')}
const config=id=>{const x=S.plugins[id];return{limePluginConfig:1,plugin:id,name:x.name,version:x.version||'1.0.0',rules:rulesFor(x.permissions,x.rules,'allow'),data:x.data||{}}};
function restoreConfig(id,c){const x=S.plugins[id];if(c?.limePluginConfig!==1)throw new Error('non è una configurazione di plugin.');
if(c.plugin!==id)throw new Error('è la configurazione di un altro plugin ('+String(c.name).slice(0,40)+').');
const data=object(c.data);if(JSON.stringify(data).length>50000||Object.hasOwn(data,'__proto__'))throw new Error('i dati non sono validi o superano 50 KB.');
x.data=data;x.rules=rulesFor(x.permissions,c.rules,p=>ruleOf(x,p));log(x,'configurazione ripristinata');emit('plugins:changed')}
// Dalla copia di sicurezza: tornano disattivati, e solo ciò che ha la forma giusta.
function restored(saved,data){const m=parse(saved.code);if(Object.hasOwn(S.plugins,m.id))return;
const history=(Array.isArray(saved.history)?saved.history:[]).filter(h=>{try{parse(h.code);return true}catch{return false}}).slice(0,KEEP).map(h=>({version:parse(h.code).version,code:h.code,date:+h.date||0}));
S.plugins[m.id]={...m,base:m.id,code:saved.code,enabled:false,data,signer:validSigner(saved.signer),rules:rulesFor(m.permissions,saved.rules,defaultRule),history,log:[]}}
export {sameSigner,settings,seconds,missing,measured,clearLogs,clearTrash,newer,add,find,recoverable,rollback,remove,setRule,config,restoreConfig,restored,log,ruleOf,rulesFor,defaultRule};
