// Unico punto di accesso ai modelli: il resto di LIME non sa quale provider c'è dietro.
import {S,persist} from '../../core/state.js';
import {emit} from '../../core/event-bus.js';
import {request} from '../adapters/http.js';
import * as openai from '../adapters/openai.js';
import * as anthropic from '../adapters/anthropic.js';
import * as google from '../adapters/google.js';
import * as ollama from '../adapters/ollama.js';
import * as page from '../adapters/claude-page.js';
import {getKey,redact} from '../security/credentials.js';
import {guard,record} from '../usage/usage.js';
// Per aggiungere un provider basta una riga qui (e un adapter se usa un protocollo nuovo).
const TYPES={
anthropic:['Anthropic Claude',anthropic,'https://api.anthropic.com','C'],openai:['OpenAI',openai,'https://api.openai.com/v1','O'],
google:['Google Gemini',google,'https://generativelanguage.googleapis.com/v1beta','G'],deepseek:['DeepSeek',openai,'https://api.deepseek.com','D'],
mistral:['Mistral AI',openai,'https://api.mistral.ai/v1','M'],xai:['xAI Grok',openai,'https://api.x.ai/v1','X'],
openrouter:['OpenRouter',openai,'https://openrouter.ai/api/v1','R'],custom:['Compatibile OpenAI',openai,'https://','+'],
ollama:['Ollama',ollama,'http://localhost:11434','Ol',true],lmstudio:['LM Studio',openai,'http://localhost:1234/v1','LM',true],
llamacpp:['llama.cpp',openai,'http://localhost:8080/v1','ll',true],page:['Claude integrato',page,'','C']};
S.ai??={providers:[],active:''};
const list=()=>S.ai.providers,find=id=>list().find(p=>p.id===id);
const isLocal=p=>!!TYPES[p.type][4]&&/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])[:\/]?/.test(p.endpoint+'/');
const config=p=>({...p,key:getKey(p.id,p.endpoint)});
const needsKey=p=>!TYPES[p.type][4]&&!['page','custom'].includes(p.type);
const ready=p=>p.status==='ok'&&!!p.model&&(!needsKey(p)||!!getKey(p.id,p.endpoint));
function addProvider(type){let id=type,n=2;while(find(id))id=type+'-'+n++;const p={id,type,name:TYPES[type][0],endpoint:TYPES[type][2],model:'',models:[],status:'nuovo'};list().push(p);persist();emit('ai:config');return p}
function removeProvider(id){S.ai.providers=list().filter(p=>p.id!==id);if(S.ai.active===id)S.ai.active='';persist();emit('ai:config')}
function checkUrl(u){const x=new URL(u);const local=['localhost','127.0.0.1','[::1]'].includes(x.hostname);if(x.protocol!=='https:'&&!(x.protocol==='http:'&&local))throw new Error('usa https (http è ammesso solo per localhost).')}
async function testProvider(id){const p=find(id);try{if(p.type!=='page')checkUrl(p.endpoint);if(needsKey(p)&&!getKey(p.id,p.endpoint))throw new Error('manca la chiave API.');
if(p.type==='openrouter')await request(p.endpoint+'/key',{headers:{authorization:'Bearer '+getKey(p.id,p.endpoint)},signal:AbortSignal.timeout(15000)});
p.models=await TYPES[p.type][1].listModels({...config(p),signal:AbortSignal.timeout(15000)});
if(!p.models.some(m=>m.id===p.model))p.model=p.models[0]?.id||'';p.status=p.models.length?'ok':'errore';p.error=p.models.length?'':'nessun modello disponibile';
if(ready(p)&&!ready(find(S.ai.active)||{type:'custom'}))S.ai.active=id}
catch(e){p.status='errore';p.error=redact(e.name==='TimeoutError'?'nessuna risposta entro 15 secondi.':e.message)}persist();emit('ai:config');return p}
// Invio unificato: stessa richiesta e stessa risposta per qualsiasi provider.
// Cosa fare quando un servizio risponde con un errore. Il messaggio originale resta in coda.
function advise(e){const m=e.message,s=e.status;
const tip=s===401||s===403?'La chiave API non è valida o non ha i permessi: controllala in AI.':
s===402||/insufficient.?(quota|credit|balance)|credit balance/i.test(m)?'Credito finito: ricarica sul sito del provider oppure scegli un altro modello.':
s===429?'Troppe richieste o limite raggiunto: aspetta un minuto e riprova.':
s===413||/context.{0,20}(length|window)|too long|maximum.{0,20}tokens/i.test(m)?'Richiesta troppo grande: in “Invia al modello” scegli “Solo il file attivo”.':
s===404?'Modello o indirizzo non trovato: in AI premi “Prova connessione” e scegli un modello dell’elenco.':
s>=500?'Il servizio ha un problema temporaneo: riprova tra poco.':'';
return tip?tip+' ('+m+')':m}
async function complete(id,model,{system,prompt,expect,onText,onThink,signal,timeout=300,keepAlive}){const p=find(id);if(!p||!ready({...p,model}))throw new Error('provider non pronto: apri AI e premi “Prova connessione”.');
const local=isLocal(p),base={provider:id,model,local};guard(local);
// Il tempo massimo riguarda il silenzio, non la durata totale: finché il modello scrive, non viene interrotto.
const wait=(local?Math.max(timeout,600):timeout)*1000,idle=new AbortController();let timer;
const alive=()=>{clearTimeout(timer);timer=setTimeout(()=>idle.abort(),wait)};alive();
const sig=AbortSignal.any([idle.signal,...(signal?[signal]:[])]);
try{const r=await TYPES[p.type][1].chat({...config(p),model,keepAlive},{system,prompt,expect,onText:t=>{alive();onText?.(t)},onThink:()=>{alive();onThink?.()},signal:sig,context:p.models.find(m=>m.id===model)?.context});
const warn=record({...base,...r.usage});if(warn)emit('notice',warn);return r}
catch(e){const msg=signal?.aborted?'richiesta annullata.':sig.aborted?'tempo scaduto: nessuna risposta per '+wait/1000+' secondi.':redact(advise(e));record({...base,error:msg});throw Object.assign(new Error(msg),{cancelled:!!signal?.aborted,status:e.status})}
finally{clearTimeout(timer)}}
export {TYPES,list,find,isLocal,needsKey,ready,addProvider,removeProvider,testProvider,complete,config};
