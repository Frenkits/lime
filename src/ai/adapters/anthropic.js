import {request,lines} from './http.js';
const head=c=>({'x-api-key':c.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'});
async function listModels(c){const d=await(await request(c.endpoint+'/v1/models?limit=100',{headers:head(c),signal:c.signal})).json();return(d.data||[]).map(m=>({id:m.id,caps:{}}))}
async function chat(c,{system,prompt,onText,signal}){let text='',usage={},truncated=false;
await lines(await request(c.endpoint+'/v1/messages',{headers:head(c),signal,body:{model:c.model,max_tokens:16000,stream:true,system,messages:[{role:'user',content:prompt}]}}),j=>{
if(j.type==='message_start')usage.input=j.message.usage?.input_tokens;
if(j.delta?.type==='text_delta'){text+=j.delta.text;onText?.(text)}
if(j.type==='message_delta'){usage.output=j.usage?.output_tokens;truncated=j.delta.stop_reason==='max_tokens'}});
return{text,usage,truncated}}
export {listModels,chat};
