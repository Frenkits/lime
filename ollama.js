import {request,lines} from './http.js';
async function listModels(c){const d=await(await request(c.endpoint+'/api/tags',{signal:c.signal})).json();
return Promise.all((d.models||[]).map(async m=>{let caps={},context;
try{const s=await(await request(c.endpoint+'/api/show',{body:{model:m.name},signal:c.signal})).json();
if(s.capabilities)caps={chat:s.capabilities.includes('completion'),vision:s.capabilities.includes('vision'),tools:s.capabilities.includes('tools')};
context=Object.entries(s.model_info||{}).find(([k])=>k.endsWith('.context_length'))?.[1]}catch{}
return{id:m.name,size:m.size,caps,context}}))}
async function chat(c,{system,prompt,onText,signal,context}){let text='',usage={},truncated=false;
// num_ctx esplicito: il valore predefinito di Ollama taglierebbe in silenzio il progetto.
const need=Math.ceil((system.length+prompt.length)/3)+4096,num_ctx=Math.min(context||32768,Math.max(8192,need));
if(context&&need-4096>context)throw new Error('il progetto supera il contesto di questo modello. Scegli un agente che legge solo il file attivo.');
await lines(await request(c.endpoint+'/api/chat',{signal,body:{model:c.model,stream:true,think:false,options:{num_ctx},messages:[{role:'system',content:system},{role:'user',content:prompt}]}}),j=>{
if(j.message?.content){text+=j.message.content;onText?.(text)}if(j.done){usage={input:j.prompt_eval_count,output:j.eval_count};truncated=j.done_reason==='length'}});
return{text,usage,truncated}}
async function pull(c,model,onProgress,signal){let ok=false;await lines(await request(c.endpoint+'/api/pull',{body:{model,stream:true},signal}),j=>{if(j.status==='success')ok=true;onProgress(j.status,j.total?Math.round((j.completed||0)/j.total*100):null)});
if(!ok)throw new Error('download interrotto prima della fine')}
const remove=(c,model)=>request(c.endpoint+'/api/delete',{method:'DELETE',body:{model}});
export {listModels,chat,pull,remove};