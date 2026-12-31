import {request,lines} from './http.js';
async function listModels(c){const d=await(await request(c.endpoint+'/api/tags',{signal:c.signal})).json();
return Promise.all((d.models||[]).map(async m=>{let caps={},context;
try{const s=await(await request(c.endpoint+'/api/show',{body:{model:m.name},signal:c.signal})).json();
if(s.capabilities)caps={chat:s.capabilities.includes('completion'),vision:s.capabilities.includes('vision'),tools:s.capabilities.includes('tools')};
context=Object.entries(s.model_info||{}).find(([k])=>k.endsWith('.context_length'))?.[1]}catch{}
return{id:m.name,size:m.size,caps,context}}))}
// Traduce gli errori di Ollama in indicazioni su cosa fare.
function explain(e,c){const m=e.message;
if(m.startsWith('connessione'))return new Error('Ollama non risponde. Controlla che sia aperto e che OLLAMA_ORIGINS contenga '+location.origin+' (poi riavvialo).');
if(e.status===403)return new Error('Ollama rifiuta questa pagina: aggiungi '+location.origin+' a OLLAMA_ORIGINS e riavvialo.');
if(e.status===404)return new Error('modello “'+c.model+'” non trovato in Ollama. Scaricalo o sceglierne un altro.');
if(/memory/i.test(m))return new Error('memoria insufficiente per questo modello: scegline uno più piccolo.');
return e}
const body=(c,messages,num_ctx,extra)=>({model:c.model,stream:true,think:false,keep_alive:c.keepAlive??'30m',options:{num_ctx},messages,...extra});
async function chat(c,{system,prompt,onText,onThink,signal,context,expect=0}){let text='',thought=false,usage={},truncated=false;
// num_ctx esplicito: il valore predefinito di Ollama taglierebbe in silenzio il progetto. Più è piccolo, meno memoria serve.
// Lo spazio per la risposta cresce con il file da modificare; a scatti di 4096 il modello si ricarica meno spesso.
const size=Math.ceil((system.length+prompt.length)/3),num_ctx=Math.min(context||32768,Math.ceil((size+Math.max(3072,expect))/4096)*4096);
if(context&&size>context)throw new Error('il progetto supera il contesto di questo modello. Scegli un agente che legge solo il file attivo.');
try{await lines(await request(c.endpoint+'/api/chat',{signal,body:body(c,[{role:'system',content:system},{role:'user',content:prompt}],num_ctx,{format:'json'})}),j=>{
if(j.message?.thinking){thought=true;onThink?.()}
if(j.message?.content){text+=j.message.content;onText?.(text)}if(j.done){usage={input:j.prompt_eval_count,output:j.eval_count};truncated=j.done_reason==='length'}})}
catch(e){throw signal?.aborted?e:explain(e,c)}
if(!text.trim())throw new Error(thought?'il modello ha solo ragionato senza rispondere: aggiorna Ollama o cambia modello.':'il modello non ha scritto nessuna risposta.');
return{text,usage,truncated}}
// Misura reale su questo PC: versione, caricamento, velocità e quanto sta sulla scheda video.
async function diagnose(c,signal){try{
const{version}=await(await request(c.endpoint+'/api/version',{signal})).json();let done={},said=false;
await lines(await request(c.endpoint+'/api/chat',{signal,body:body(c,[{role:'user',content:'Conta da 1 a 20.'}],4096)}),j=>{if(j.message?.content)said=true;if(j.done)done=j});
const run=((await(await request(c.endpoint+'/api/ps',{signal})).json()).models||[]).find(m=>m.name===c.model);
const speed=done.eval_count&&done.eval_duration?done.eval_count/(done.eval_duration/1e9):0,gpu=run?.size?Math.round((run.size_vram||0)/run.size*100):null;
return['Ollama '+version+' · '+c.model,said?'Risponde correttamente.':'Attenzione: nessuna risposta scritta.',
done.load_duration!=null?'Caricamento del modello: '+(done.load_duration/1e9).toFixed(1)+' s':'',
speed?'Velocità: '+speed.toFixed(1)+' token al secondo':'',
gpu!=null?'Sulla scheda video: '+gpu+'% (il resto usa la CPU)':'',
speed?(speed<5?'Molto lento: usa un modello più piccolo, per esempio llama3.2:3b.':speed<15?'Utilizzabile, ma le modifiche a file lunghi richiedono minuti.':'Buona velocità.'):''].filter(Boolean).join('\n')}
catch(e){throw signal?.aborted?new Error('nessuna risposta in tempo: il modello è troppo pesante per questo PC.'):explain(e,c)}}
async function pull(c,model,onProgress,signal){let ok=false;await lines(await request(c.endpoint+'/api/pull',{body:{model,stream:true},signal}),j=>{if(j.status==='success')ok=true;onProgress(j.status,j.total?Math.round((j.completed||0)/j.total*100):null)});
if(!ok)throw new Error('download interrotto prima della fine')}
const remove=(c,model)=>request(c.endpoint+'/api/delete',{method:'DELETE',body:{model}});
export {listModels,chat,diagnose,pull,remove};
