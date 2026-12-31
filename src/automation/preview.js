// Quello che la pagina in Anteprima trova al posto di ciò che il riquadro isolato non le darebbe.
// Il riquadro non ha mai accesso ai dati di LIME: localStorage è una copia a parte, una per progetto.
function setup(initial){const P=self.limeReport;
const storage=(init,changed)=>{const m=new Map(Object.entries(init));let waiting=false;
const save=()=>{if(!changed||waiting)return;waiting=true;queueMicrotask(()=>{waiting=false;changed(Object.fromEntries(m))})};
const api={getItem:k=>m.has(String(k))?m.get(String(k)):null,setItem:(k,v)=>{m.set(String(k),String(v));save()},removeItem:k=>{m.delete(String(k));save()},clear:()=>{m.clear();save()},key:i=>[...m.keys()][i]??null,get length(){return m.size}};
return new Proxy(api,{get:(t,k)=>k in t?t[k]:m.get(k),set:(t,k,v)=>{api.setItem(k,v);return true},deleteProperty:(t,k)=>{api.removeItem(k);return true},has:(t,k)=>k in t||m.has(k),
ownKeys:()=>[...m.keys()],getOwnPropertyDescriptor:(t,k)=>m.has(k)?{value:m.get(k),enumerable:true,configurable:true,writable:true}:undefined})};
Object.defineProperty(self,'localStorage',{configurable:true,value:storage(initial,data=>parent.postMessage({lime:2,data},'*'))});
Object.defineProperty(self,'sessionStorage',{configurable:true,value:storage({})});
// Un ciclo di alert non deve impedirti di premere Ferma.
let shown=0;for(const name of['alert','confirm','prompt']){const real=self[name];self[name]=(...a)=>{if(++shown>20){if(shown===21)P(0,'… troppe finestre: non ne mostro altre.');return name==='confirm'?false:name==='prompt'?null:undefined}try{return real.apply(self,a)}catch(e){P(1,name+'() non è disponibile nell’app desktop.');return name==='confirm'?false:null}}}
// Un modulo che la pagina non gestisce da sé non ha dove andare: mostriamo cosa avrebbe inviato.
addEventListener('submit',e=>{if(e.defaultPrevented)return;e.preventDefault();const out=[];for(const f of e.target.elements)if(f.name&&(!/checkbox|radio/.test(f.type)||f.checked))out.push(f.name+'='+(f.type==='password'?'***':f.value));P(0,'Modulo inviato (nessun server): '+(out.join(', ')||'senza campi con un nome'))})}
const LIMIT=200000;
// Ciò che arriva dalla pagina si controlla prima di salvarlo.
function accept(data){if(!data||typeof data!=='object')return null;const all=Object.entries(data);if(all.some(([k,v])=>k==='__proto__'||typeof v!=='string')||all.reduce((s,[k,v])=>s+k.length+v.length,0)>LIMIT)return null;return Object.fromEntries(all)}
export {setup,accept,LIMIT};
