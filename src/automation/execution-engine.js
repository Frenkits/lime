import {S,ui,out} from '../core/state.js';
import {$,el} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {bottom,emit} from '../core/event-bus.js';
import {isModule,resolve,url,linker,usesPage,bundleUrl} from './modules.js';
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
// Il codice che raccoglie console ed errori. Al massimo 100 messaggi al secondo: un ciclo che scrive non sommerge LIME.
const collect=target=>`(()=>{let T=0,C=0;const P=(e,m)=>{const t=Date.now();if(t-T>1000){T=t;C=0}if(++C<=100)${target}.postMessage({lime:1,e,m:String(m).slice(0,5000)}${target==='parent'?",'*'":''});else if(C===101)${target}.postMessage({lime:1,e:0,m:'… troppi messaggi: ne mostro solo una parte.'}${target==='parent'?",'*'":''})};self.limeReport=P;console.log=console.warn=console.error=(...a)=>P(0,a.join(' '));onerror=m=>{P(1,m)};onunhandledrejection=e=>P(1,e.reason)})();`;
const hook='<script>'+collect('parent')+'<\/script>';
const json=v=>JSON.stringify(v).replace(/</g,'\\u003c');
// Un .js che non usa la pagina gira in un Worker dentro il riquadro isolato: un ciclo infinito resta lì e si può chiudere.
function inWorker(n,page){if(!n.endsWith('.js')||page.missing.length||[...page.used].some(f=>f.endsWith('.js')&&usesPage(S.files[f])))return null;
const source=S.files[n],module=isModule(source)||/\bimport\s*\(/.test(source);let body=source;
if(module){const to=bundleUrl(S.files,n);if(!to)return null;body='import('+JSON.stringify(to)+').catch(e=>self.limeReport(1,e.name+": "+e.message))'}
return '<script>const w=new Worker(URL.createObjectURL(new Blob(['+json(collect('self')+'\n'+body)+'],{type:"text/javascript"})));w.onmessage=m=>parent.postMessage(m.data,"*");w.onerror=x=>{x.preventDefault();self.limeReport(1,x.message||"errore nel codice")}<\/script>'}
// La pagina del progetto che carica il file, se c'è (index.html per prima).
function pageFor(n){if(!n.endsWith('.js'))return n;const pages=Object.keys(S.files).filter(f=>f.endsWith('.html')).sort((a,b)=>(b==='index.html')-(a==='index.html'));return pages.find(h=>build(h).used.has(n))||n}
function stop(){removeEventListener('message',heard);$('prev')?.replaceChildren();out.frame=null;emit('run:changed')}
// "temporary": prove avviate da sole (Guardiano); il riquadro si chiude dopo qualche secondo.
function run(n=S.active,{temporary=false}={}){return new Promise(done=>{if(!/\.(js|html)$/.test(n)){note('Console','Posso eseguire solo file .js e .html.');return done([])}
const page=build(n),worker=inWorker(n,page),fr=el('iframe',''),errs=[];errs.used=page.used;fr.sandbox='allow-scripts';fr.title='Anteprima';
const problem=m=>{errs.push(m);if(errs.length<=50)note('Problemi',m)};
const hear=e=>{if(e.source!==fr.contentWindow||!e.data?.lime)return;const m=String(e.data.m);if(e.data.e)problem(n+': '+m);else note('Console',m)};
removeEventListener('message',heard);$('prev')?.replaceChildren();heard=hear;addEventListener('message',hear);fr.srcdoc=hook+(worker??page.code);ui.tab=n.endsWith('.html')?'Anteprima':'Console';out.frame=fr;bottom();emit('run:changed');
page.missing.forEach(problem);
setTimeout(()=>{if(errs.length)note('Console','Esecuzione con '+errs.length+' errori: vedi Problemi.');done(errs);if(temporary)setTimeout(()=>{if(out.frame===fr)stop()},3000)},900)})}

const resetPreview=()=>{stop()};

export {heard,check,run,build,pageFor,stop,resetPreview};
