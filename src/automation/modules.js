// Collega tra loro i file del progetto per l'anteprima (che non ha cartelle vere):
// ogni modulo diventa un indirizzo data: e una "import map" fa da elenco dei file.
const isModule=code=>/^\s*(import\b(?!\s*[.(])|export\b)/m.test(code);
function resolve(from,spec){const clean=spec.split(/[?#]/)[0],out=clean.startsWith('/')?[]:from.split('/').slice(0,-1);
for(const p of clean.split('/'))if(p==='..')out.pop();else if(p&&p!=='.')out.push(p);return out.join('/')}
const url=(code,type='text/javascript')=>'data:'+type+';charset=utf-8,'+encodeURIComponent(code);
const IMPORTS=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|(\bfrom\s*|\bimport\s*(?:\(\s*)?)(["'])(\.{0,2}\/[^"'\n]*)\2|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;
function linker(files){const map={},used=new Set(),missing=new Set();
const rewrite=(code,from)=>code.replace(IMPORTS,(all,head,q,spec)=>{if(!head)return all;const n=resolve(from,spec);
if(!Object.hasOwn(files,n)){missing.add(from+': non trovo il file “'+spec+'”');return all}add(n);return head+q+'lime:'+n+q});
function add(n){const key='lime:'+n;used.add(n);if(key in map)return map[key];map[key]='';
return map[key]=n.endsWith('.json')?url(files[n],'application/json'):url(rewrite(files[n],n))}
return{map,used,missing,rewrite,add}}
// Un .js che non tocca la pagina può girare in un Worker, che si può sempre chiudere.
const PAGE=/(?<![.\w$])(document|window|alert|prompt|confirm|localStorage|sessionStorage|location|history|screen|parent|top|frames|Image|Audio|DOMParser|HTMLElement|customElements|requestAnimationFrame|getComputedStyle|matchMedia|innerWidth|innerHeight)\b/;
const usesPage=code=>PAGE.test(code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g,' '));
// Nei Worker non c'è la import map: ogni import diventa direttamente l'indirizzo del file. Con gli import circolari non si può.
function bundleUrl(files,n,seen=new Set()){if(seen.has(n))return null;seen.add(n);let ok=true;
if(n.endsWith('.json'))return url(files[n],'application/json');
const code=files[n].replace(IMPORTS,(all,head,q,spec)=>{if(!head)return all;const f=resolve(n,spec),to=Object.hasOwn(files,f)?bundleUrl(files,f,new Set(seen)):null;if(!to){ok=false;return all}return head+q+to+q});
return ok?url(code):null}
export {isModule,resolve,url,linker,usesPage,bundleUrl};
