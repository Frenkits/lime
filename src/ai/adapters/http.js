// Richieste e lettura dei flussi comuni a tutti gli adapter.
async function request(url,{headers={},body,signal,method}={}){
let r;try{r=await fetch(url,{method:method||(body?'POST':'GET'),headers:{...(body?{'content-type':'application/json'}:{}),...headers},body:body&&JSON.stringify(body),signal})}
catch(e){if(signal?.aborted)throw e;throw new Error('connessione non riuscita a '+new URL(url).origin+' (servizio spento, rete assente o accesso dal browser non consentito: CORS)')}
if(!r.ok){const t=await r.text().catch(()=>'');let m=t;try{const j=JSON.parse(t);m=j.error?.message||j.error||j.message||t}catch{}throw Object.assign(new Error('errore '+r.status+': '+String(typeof m==='string'?m:JSON.stringify(m)).slice(0,300)),{status:r.status})}
return r}
// Legge righe SSE ("data: {...}") o NDJSON.
async function lines(res,onJson){const rd=res.body.getReader(),dec=new TextDecoder();let buf='';
const feed=l=>{l=l.trim();if(l.startsWith('data:'))l=l.slice(5).trim();if(l[0]!=='{')return;let j;try{j=JSON.parse(l)}catch{return}if(j.error)throw new Error(j.error.message||j.error);onJson(j)};
for(;;){const{done,value}=await rd.read();buf+=dec.decode(value,{stream:!done});const p=buf.split('\n');buf=p.pop();p.forEach(feed);if(done){feed(buf);return}}}
export {request,lines};
