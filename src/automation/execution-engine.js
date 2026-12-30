import {S,ui,out} from '../core/state.js';
import {$,el} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {bottom} from '../core/event-bus.js';
import {isModule,resolve,url,linker} from './modules.js';
let heard=null;
function check(n){const t=S.files[n];if(/^\s*(import|export)\b/m.test(t))return null;try{if(n.endsWith('.json'))JSON.parse(t);else if(n.endsWith('.js'))new Function(t);else return null}catch(e){return e.name==='SyntaxError'?n+': '+e.message:null}return ''}
// Trasforma la pagina (o il file .js) in un documento che si può avviare da solo.
function build(n){const link=linker(S.files),safe=s=>s.replace(/<\/script/gi,'<\\/script'),source=S.files[n]??'';
const local=(spec)=>{if(/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(spec))return null;const f=resolve(n,spec);return Object.hasOwn(S.files,f)?f:null};
let code;link.used.add(n);
if(n.endsWith('.js'))code=isModule(source)?'<script type="module" src="'+link.add(n)+'"></script>':'<script>'+safe(link.rewrite(source,n))+'</script>';
else code=source.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi,(all,attrs,body)=>{const module=/\btype\s*=\s*["']?module\b/i.test(attrs),src=attrs.match(/(^|\s)src\s*=\s*(["'])(.*?)\2/i);
if(!src)return module?'<script'+attrs+'>'+safe(link.rewrite(body,n))+'</script>':all;
const f=local(src[3]);if(!f){if(!/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src[3]))link.missing.add(n+': non trovo il file “'+src[3]+'”');return all}
link.used.add(f);
// Gli script semplici vanno dentro la pagina; moduli, defer e async restano esterni per partire al momento giusto.
if(!module&&!/(^|\s)(defer|async)\b/i.test(attrs))return '<script'+attrs.replace(src[0],'')+'>'+safe(link.rewrite(S.files[f],f))+'</script>';
const to=module?link.add(f):url(link.rewrite(S.files[f],f));return '<script'+attrs.replace(src[0],()=>src[1]+'src="'+to+'"')+'></script>'})
.replace(/<link[^>]*href="([^"]+\.css)"[^>]*>/g,(m,h)=>{const f=local(h);if(!f)return m;link.used.add(f);return '<style>'+S.files[f]+'</style>'});
const imports=Object.keys(link.map).length?'<script type="importmap">'+JSON.stringify({imports:link.map})+'</script>':'';
return{code:imports+code,used:link.used,missing:[...link.missing]}}
function run(n=S.active){return new Promise(done=>{if(!/\.(js|html)$/.test(n)){note('Console','Posso eseguire solo file .js e .html.');return done([])}
const hook=`<script>const P=(e,m)=>parent.postMessage({lime:1,e,m},'*');console.log=console.warn=console.error=(...a)=>P(0,a.join(' '));onerror=m=>P(1,String(m));onunhandledrejection=e=>P(1,String(e.reason))<\/script>`;
const page=build(n),fr=el('iframe',''),errs=[];errs.used=page.used;fr.sandbox='allow-scripts';fr.title='Anteprima';
const problem=m=>{errs.push(m);note('Problemi',m)};
const hear=e=>{if(e.source!==fr.contentWindow||!e.data?.lime)return;const m=String(e.data.m);if(e.data.e)problem(n+': '+m);else note('Console',m)};
removeEventListener('message',heard);heard=hear;addEventListener('message',hear);fr.srcdoc=hook+page.code;ui.tab=n.endsWith('.html')?'Anteprima':'Console';out.frame=fr;bottom();
page.missing.forEach(problem);
setTimeout(()=>{if(errs.length)note('Console','Esecuzione con '+errs.length+' errori: vedi Problemi.');done(errs)},900)})}

const resetPreview=()=>{removeEventListener('message',heard);$('prev')?.replaceChildren()};

export {heard,check,run,build,resetPreview};
