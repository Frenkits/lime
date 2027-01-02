import {$} from '../ui/components.js';
import {desktop} from './hosted.js';
import {latest,startUpdates} from './updates.js';
const version=typeof __VERSION__==='string'?__VERSION__:'sviluppo';
let prompt=null;
const canInstall=()=>!!prompt,install=()=>{prompt?.prompt();prompt=null};
async function checkUpdate(){if(window.claude)return 'Versione '+version;
if(desktop())return latest();
try{const{version:v}=await(await fetch('version.json',{cache:'no-store'})).json();
if(v===version)return 'Versione '+version+': sei aggiornato.';
$('bupd').hidden=false;return 'Nuova versione disponibile: premi Aggiorna in alto.'}catch{return 'Impossibile controllare: forse sei offline.'}}
function startPwa(){if(window.claude)return;if(desktop())return startUpdates();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
$('bupd').onclick=()=>location.reload();
checkUpdate();addEventListener('focus',checkUpdate);setInterval(checkUpdate,30*60000)}
export {version,checkUpdate,canInstall,install,startPwa};
