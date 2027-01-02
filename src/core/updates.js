// App desktop: avvisa quando su GitHub c'è una versione più nuova. Legge solo il numero: non scarica e non installa niente.
import {$} from '../ui/components.js';
import {desktop} from './hosted.js';
const API='https://api.github.com/repos/Frenkits/lime/releases/latest';
// Si apre sempre questa pagina, qualunque cosa risponda il server.
const PAGE='https://github.com/Frenkits/lime/releases/latest';
const DAY=24*60*60*1000,KEY='lime-updates';
let last=0;
// La versione dell'app (package.json), non l'impronta del contenuto usata dal web.
const version=typeof __APP__==='string'?__APP__:'';
const enabled=()=>{try{return localStorage.getItem(KEY)!=='off'}catch{return true}};
const parts=v=>/^v?(\d{1,5})\.(\d{1,5})\.(\d{1,5})$/.exec(v)?.slice(1).map(Number);
function newer(a,b){const x=parts(a),y=parts(b);if(!x||!y)return false;for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false}
async function latest(){last=Date.now();
try{const r=await fetch(API,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000)});
if(r.status===404)return 'Versione '+version+': su GitHub non ci sono ancora versioni pubblicate.';
if(!r.ok)throw new Error();const{tag_name:tag}=await r.json();if(!parts(tag))throw new Error();
const found=newer(tag,version),b=$('bupd');b.hidden=!found;if(!found)return 'Versione '+version+': sei aggiornato.';
b.title='È disponibile la versione '+tag.replace(/^v/,'')+': apre la pagina di download';
return 'Nuova versione '+tag.replace(/^v/,'')+' (hai la '+version+'): premi Aggiorna in alto.'}
catch{return 'Impossibile controllare: forse sei offline, o GitHub non risponde.'}}
function setEnabled(on){try{localStorage.setItem(KEY,on?'on':'off')}catch{}if(on)latest();else $('bupd').hidden=true}
function startUpdates(){if(!desktop())return;$('bupd').onclick=()=>window.open(PAGE,'_blank','noopener');
const due=()=>{if(enabled()&&Date.now()-last>=DAY)latest()};
due();addEventListener('focus',due);setInterval(due,60*60000)}
export {version as appVersion,startUpdates,latest,enabled,setEnabled,newer};
