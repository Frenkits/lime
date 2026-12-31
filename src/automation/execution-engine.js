import {S,ui,out,persist} from '../core/state.js';
import {$,el} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {bottom,emit} from '../core/event-bus.js';
import {isModule,resolve,url,linker,usesPage,bundleUrl} from './modules.js';
import {setup,accept} from './preview.js';
import {runPython} from '../python/run.js';
import {checkPython} from '../python/runtime.js';
let heard=null;
function check(n){const t=S.files[n];if(/^\s*(import|export)\b/m.test(t))return null;try{if(n.endsWith('.json'))JSON.parse(t);else if(n.endsWith('.js'))new Function(t);else return null}catch(e){return e.name==='SyntaxError'?n+': '+e.message:null}return ''}
// Come check, ma sa controllare anche i file Python (che si compilano senza eseguirli).
async function checkFile(n){if(!n.endsWith('.py'))return check(n);const r=await checkPython(n,S.files[n]??'');return r===undefined?null:r?n+':'+r.line+' '+r.message:''}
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
const json=v=>JSON.stringify(v).replace(/</g,'\\u003c');
const hook=()=>'<script>'+collect('parent')+'('+setup+')('+json(S.previewData||{})+')<\/script>';
// Un .js che non usa la pagina gira in un Worker dentro il riquadro isolato: un ciclo infinito resta lì e si può chiudere.
function inWorker(n,page){if(!n.endsWith('.js')||page.missing.length||[...page.used].some(f=>f.endsWith('.js')&&usesPage(S.files[f])))return null;
const source=S.files[n],module=isModule(source)||/\bimport\s*\(/.test(source);let body=source;
if(module){const to=bundleUrl(S.files,n);if(!to)return null;body='import('+JSON.stringify(to)+').catch(e=>self.limeReport(1,e.name+": "+e.message))'}
return '<script>const w=new Worker(URL.createObjectURL(new Blob(['+json(collect('self')+'\n'+body)+'],{type:"text/javascript"})));w.onmessage=m=>parent.postMessage(m.data,"*");w.onerror=x=>{x.preventDefault();self.limeReport(1,x.message||"errore nel codice")}<\/script>'}
// La pagina del progetto che carica il file, se c'è (index.html per prima).
function pageFor(n){if(!n.endsWith('.js'))return n;const pages=Object.keys(S.files).filter(f=>f.endsWith('.html')).sort((a,b)=>(b==='index.html')-(a==='index.html'));return pages.find(h=>build(h).used.has(n))||n}
function stop(){out.frame?.limeStop?.();removeEventListener('message',heard);$('prev')?.replaceChildren();out.frame=null;emit('run:changed')}
// "temporary": prove avviate da sole (Guardiano). Girano in un riquadro nascosto: non cambiano scheda,
// non toccano l'Anteprima, non fermano il tuo programma e non modificano i dati salvati dalla pagina.
function run(n=S.active,{temporary=false}={}){if(n.endsWith('.py')&&Object.hasOwn(S.files,n))return runPython(n,{temporary});
return new Promise(done=>{if(!/\.(js|html)$/.test(n)){note('Console','Posso eseguire solo file .js, .html e .py.');return done([])}
if(!temporary)out.frame?.limeStop?.();
const page=build(n),worker=inWorker(n,page),fr=el('iframe',''),errs=[];errs.used=page.used;
// Chrome fa girare insieme tutti i riquadri isolati: una prova in ciclo infinito fermerebbe anche il tuo programma.
// Il Worker ha invece un processo di lavoro suo.
if(temporary&&!worker&&out.frame){errs.skipped=true;return done(errs)}fr.title=temporary?'Prova automatica':'Anteprima';
fr.sandbox=temporary?'allow-scripts':'allow-scripts allow-modals allow-forms';
const problem=m=>{errs.push(m);if(errs.length<=50)note('Problemi',m)};
let full=false;
const hear=e=>{if(e.source!==fr.contentWindow||!e.data?.lime)return;
if(e.data.lime===2){if(temporary)return;const d=accept(e.data.data);if(d){S.previewData=d;persist()}else if(!full){full=true;note('Console','La pagina salva troppi dati in localStorage: non li conservo.')}return}
const m=String(e.data.m);if(e.data.e)problem(n+': '+m);else note('Console',(temporary?'prova · ':'')+m)};
addEventListener('message',hear);fr.srcdoc=hook()+(worker??page.code);
if(temporary){fr.className='lime-test';fr.tabIndex=-1;fr.ariaHidden='true';fr.style.cssText='position:fixed;left:-10000px;top:0;width:800px;height:600px';document.body.append(fr)}
else{removeEventListener('message',heard);$('prev')?.replaceChildren();heard=hear;ui.tab=n.endsWith('.html')?'Anteprima':'Console';out.frame=fr;bottom();emit('run:changed')}
page.missing.forEach(problem);
setTimeout(()=>{if(temporary){removeEventListener('message',hear);fr.remove()}if(errs.length)note('Console','Esecuzione con '+errs.length+' errori: vedi Problemi.');done(errs)},900)})}
const clearData=()=>{S.previewData={};persist();note('Console','Dati salvati dall’anteprima cancellati.')};

const resetPreview=()=>{stop()};

export {heard,check,checkFile,run,build,pageFor,stop,clearData,resetPreview};
