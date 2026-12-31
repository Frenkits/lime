// ArchitectureAnalyzer: legge i file e produce i dati di ognuno. Rianalizza solo quelli cambiati.
import {LANGUAGES,languageOf,extOf} from './parsers/index.js';
import {empty} from './parsers/javascript.js';
import {parseJSON} from './parsers/json.js';
import {DEFAULT_EXCLUDE} from './config.js';
export const VERSION=4;
export {DEFAULT_EXCLUDE};
const MAX=600000;
const glob=p=>new RegExp('^'+p.replace(/[.+^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'[^/]*')+'$');
export function excluder(list){const rules=list.map(x=>x.trim().replace(/^\/+|\/+$/g,'')).filter(Boolean).map(p=>({p,re:glob(p),deep:p.includes('/')}));
return path=>rules.some(r=>r.deep?path===r.p||path.startsWith(r.p+'/'):path.split('/').some(part=>r.re.test(part)))}
export function hash(s){let a=0x811c9dc5,b=0x1000193;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b+c,2246822519)^b>>>13}return(a>>>0).toString(36)+(b>>>0).toString(36)+'-'+s.length}
const lineCount=t=>t?t.split('\n').length-(t.endsWith('\n')?1:0):0;
export function analyzeFile(path,text){const lang=languageOf(path),base={path,lang,size:new Blob([text]).size,lines:lineCount(text)};
let skip=null;if(text.includes('\0'))skip='file binario';else if(!lang)skip='linguaggio non supportato';else if(text.length>MAX)skip='file troppo grande';else if(text.length>5000&&text.length/(base.lines||1)>1000)skip='file generato o minificato';
if(skip)return{...base,...empty(),skip};
try{return{...base,...LANGUAGES[lang].parse(text,{ext:extOf(path),name:path})}}
catch(e){return{...base,...empty(),errors:[{line:1,message:'Analisi non riuscita: '+e.message}]}}}
// cache: {percorso: {hash, data}}. Restituisce la cache nuova e quanto è stato riusato.
export async function analyze(files,{exclude=DEFAULT_EXCLUDE,cache={},onProgress,cancelled=()=>false}={}){
const out=excluder(exclude),names=Object.keys(files).sort(),next={},excluded=[],locks=[];let parsed=0,reused=0,last=Date.now();
for(let i=0;i<names.length;i++){const path=names[i];
// Il lock delle dipendenze non entra nella mappa, ma dice quali versioni sono installate.
if(/(^|\/)package-lock\.json$/.test(path)&&!/(^|\/)node_modules\//.test(path)){try{const{lock}=parseJSON(files[path],{name:path});if(lock)locks.push(lock)}catch{}excluded.push(path);continue}
if(out(path)){excluded.push(path);continue}
const h=hash(files[path]);
if(cache[path]?.hash===h){next[path]=cache[path];reused++}
else{next[path]={hash:h,data:{...analyzeFile(path,files[path]),hash:h}};parsed++}
if(Date.now()-last>60){last=Date.now();onProgress?.(i+1,names.length,path);await new Promise(r=>setTimeout(r));if(cancelled())return{cancelled:true,cache:{...cache,...next},parsed,reused}}}
onProgress?.(names.length,names.length,'');
return{cache:next,analyses:Object.values(next).map(x=>x.data),excluded,locks,parsed,reused}}
