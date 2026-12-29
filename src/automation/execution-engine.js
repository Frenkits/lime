import {S,ui,out} from '../core/state.js';
import {$,el} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {bottom} from '../core/event-bus.js';
let heard=null;
function check(n){const t=S.files[n];if(/^\s*(import|export)\b/m.test(t))return null;try{if(n.endsWith('.json'))JSON.parse(t);else if(n.endsWith('.js'))new Function(t);else return null}catch(e){return e.name==='SyntaxError'?n+': '+e.message:null}return ''}
function run(n=S.active){return new Promise(done=>{let code=S.files[n]??'';if(!/\.(js|html)$/.test(n)){note('Console','Posso eseguire solo file .js e .html.');return done([])}
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
const hook=`<script>const P=(e,m)=>parent.postMessage({lime:1,e,m},'*');console.log=console.warn=console.error=(...a)=>P(0,a.join(' '));onerror=m=>P(1,String(m));onunhandledrejection=e=>P(1,String(e.reason))<\/script>`;
if(n.endsWith('.js'))code=`<script>${safe(code)}<\/script>`;else code=code.replace(/<script src="([^"]+)"><\/script>/g,(m,f)=>f in S.files?`<script>${safe(S.files[f])}<\/script>`:m).replace(/<link[^>]*href="([^"]+\.css)"[^>]*>/g,(m,f)=>f in S.files?`<style>${S.files[f]}</style>`:m);
const fr=el('iframe',''),errs=[];fr.sandbox='allow-scripts';fr.title='Anteprima';
const hear=e=>{if(e.source!==fr.contentWindow||!e.data?.lime)return;const m=String(e.data.m);if(e.data.e){errs.push(m);note('Problemi',n+': '+m)}else note('Console',m)};
removeEventListener('message',heard);heard=hear;addEventListener('message',hear);fr.srcdoc=hook+code;ui.tab=n.endsWith('.html')?'Anteprima':'Console';out.frame=fr;bottom();
setTimeout(()=>{if(errs.length)note('Console','Esecuzione con '+errs.length+' errori: vedi Problemi.');done(errs)},900)})}

const resetPreview=()=>{removeEventListener('message',heard);$('prev')?.replaceChildren()};

export {heard,check,run,resetPreview};
