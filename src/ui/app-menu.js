import {el,row,modal,close} from './components.js';
import {exportProject,importProject} from '../storage/transfer.js';
import {version,checkUpdate,canInstall,install} from '../core/pwa.js';
function appMenu(){const f=el('input',''),status=el('small','Versione '+version);f.type='file';f.accept='.json';
f.onchange=()=>{if(f.files[0]){close();importProject(f.files[0])}};
modal(el('small','Esporta il progetto aperto, o importane uno come nuovo progetto'),row(el('button','Esporta progetto',exportProject)),f,
status,row(el('button','Controlla aggiornamenti',async()=>{status.textContent=await checkUpdate()}),...(canInstall()?[el('button','Installa LIME',install)]:[]),el('button','Chiudi',close)))}
export {appMenu};
