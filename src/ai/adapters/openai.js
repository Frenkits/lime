// Protocollo compatibile OpenAI: OpenAI, DeepSeek, Mistral, xAI, OpenRouter, LM Studio, llama.cpp, altri.
import {request,lines} from './http.js';
const auth=c=>c.key?{authorization:'Bearer '+c.key}:{};
async function listModels(c){const d=await(await request(c.endpoint+'/models',{headers:auth(c),signal:c.signal})).json();
return(d.data||[]).map(m=>{const sp=m.supported_parameters,inp=m.architecture?.input_modalities;
return{id:m.id,context:m.context_length,caps:{...(inp?{vision:inp.includes('image')}:{}),...(sp?{tools:sp.includes('tools'),structured:sp.includes('structured_outputs')}:{})}}})}
async function chat(c,{system,prompt,onText,signal}){const body={model:c.model,stream:true,messages:[{role:'system',content:system},{role:'user',content:prompt}]};
if(['openai','deepseek','lmstudio','llamacpp'].includes(c.type))body.stream_options={include_usage:true};
if(c.type==='openrouter')body.usage={include:true};
let text='',usage={},truncated=false;
await lines(await request(c.endpoint+'/chat/completions',{headers:auth(c),body,signal}),j=>{const ch=j.choices?.[0];if(ch?.delta?.content){text+=ch.delta.content;onText?.(text)}if(ch?.finish_reason==='length')truncated=true;
if(j.usage)usage={input:j.usage.prompt_tokens,output:j.usage.completion_tokens,cost:j.usage.cost}});
return{text,usage,truncated}}
export {listModels,chat};
