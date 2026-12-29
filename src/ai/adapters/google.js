import {request,lines} from './http.js';
const head=c=>({'x-goog-api-key':c.key});
async function listModels(c){const d=await(await request(c.endpoint+'/models?pageSize=200',{headers:head(c),signal:c.signal})).json();
return(d.models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>({id:m.name.replace('models/',''),context:m.inputTokenLimit,caps:{}}))}
async function chat(c,{system,prompt,onText,signal}){let text='',usage={},truncated=false;
await lines(await request(c.endpoint+'/models/'+encodeURIComponent(c.model)+':streamGenerateContent?alt=sse',{headers:head(c),signal,body:{systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}]}}),j=>{
const x=j.candidates?.[0],t=x?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');if(t){text+=t;onText?.(text)}
if(x?.finishReason==='MAX_TOKENS')truncated=true;const u=j.usageMetadata;if(u)usage={input:u.promptTokenCount,output:(u.candidatesTokenCount||0)+(u.thoughtsTokenCount||0)}});
return{text,usage,truncated}}
export {listModels,chat};
