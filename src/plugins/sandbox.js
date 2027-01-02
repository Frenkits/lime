// Il codice di un plugin gira in un Web Worker dentro un iframe senza origine e con CSP "niente rete":
// non vede la pagina, i dati salvati o le chiavi, non può collegarsi a internet e non può navigare altrove.
const PAGE=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:"><script>
let w;onmessage=e=>{if(e.source!==parent)return;const d=e.data;
if(d.start!==undefined){w=new Worker(URL.createObjectURL(new Blob([d.start],{type:'text/javascript'})));w.onmessage=m=>parent.postMessage(m.data,'*');w.onerror=x=>{x.preventDefault();parent.postMessage({t:'error',m:x.message||'errore nel codice'},'*')}}
else if(w)w.postMessage(d)};parent.postMessage({t:'ready'},'*')<\/script>`;
// L'SDK che il plugin vede: ogni funzione è una richiesta a LIME, che controlla i permessi.
const SDK=`const lime=(()=>{const commands=new Map(),waiting=new Map(),send=postMessage.bind(self);let n=0;
const call=(op,...a)=>new Promise((ok,no)=>{const id=++n;waiting.set(id,{ok,no});send({t:'call',id,op,a})});
onmessage=async e=>{const d=e.data;if(d.t==='reply'){const w=waiting.get(d.id);waiting.delete(d.id);if(w)d.error?w.no(new Error(d.error)):w.ok(d.value)}
else if(d.t==='run'){try{const f=commands.get(d.name);if(!f)throw new Error('il codice non definisce il comando “'+d.name+'”');await f();send({t:'done'})}catch(x){send({t:'error',m:String(x&&x.message||x)})}}};
return Object.freeze({command:(name,fn)=>commands.set(name,fn),
files:Object.freeze({list:()=>call('files.list'),read:name=>call('files.read',name),write:(name,text)=>call('files.write',name,text)}),
editor:Object.freeze({active:()=>call('editor.active')}),
ui:Object.freeze({log:m=>call('ui.log',String(m)),notify:m=>call('ui.notify',String(m)),ask:q=>call('ui.ask',String(q))}),
ai:Object.freeze({ask:text=>call('ai.ask',String(text))}),
terminal:Object.freeze({propose:command=>call('terminal.propose',String(command))}),
clipboard:Object.freeze({write:text=>call('clipboard.write',String(text))}),
env:Object.freeze({info:()=>call('env.info')}),
git:Object.freeze({status:()=>call('git.status'),log:()=>call('git.log')}),
storage:Object.freeze({get:key=>call('storage.get',String(key)),set:(key,value)=>call('storage.set',String(key),value)})})})();
`;
export {PAGE,SDK};
