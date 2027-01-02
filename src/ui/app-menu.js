import {el,row,modal,close} from './components.js';
import {exportProject,importProject} from '../storage/transfer.js';
import {saveAll,restoreFile} from '../storage/backup.js';
import {version,checkUpdate,canInstall,install} from '../core/pwa.js';
import {folderBox} from '../storage/safe-folder.js';
import {openFromPc} from '../storage/from-pc.js';
import {desktop} from '../core/hosted.js';
import {enabled,setEnabled,appVersion} from '../core/updates.js';
function appMenu(){const f=el('input',''),status=el('p',desktop()?'LIME '+appVersion:'Versione '+version);f.type='file';f.accept='.json';
f.onchange=()=>{if(f.files[0]){close();importProject(f.files[0])}};
const copy=el('input','');copy.type='file';copy.accept='.json';copy.onchange=()=>{if(copy.files[0]){close();restoreFile(copy.files[0])}};
const auto=el('label',' Controlla da solo se c’è una versione nuova (chiede a GitHub)'),box=el('input','');box.type='checkbox';box.checked=enabled();box.onchange=()=>setEnabled(box.checked);auto.prepend(box);
modal(el('small','File o cartelle del tuo computer diventano un progetto nuovo'),row(el('button','Apri dal PC',openFromPc)),
el('small','Esporta il progetto aperto, o importane uno come nuovo progetto'),row(el('button','Esporta progetto',exportProject)),f,
el('small','Tutti i progetti con snapshot e cronologia Git, più i plugin. Senza chiavi e token.'),row(el('button','Salva una copia di tutto',()=>{close();saveAll()},'p'),el('button','Ripristina una copia',()=>copy.click())),
folderBox(),
...(desktop()?[el('small','L’app tiene i suoi progetti, separati da quelli del browser. Per portarli qui: nel browser premi “Salva una copia di tutto”, poi qui “Ripristina una copia”.')]:[]),
status,...(desktop()?[auto]:[]),row(el('button','Controlla aggiornamenti',async()=>{status.textContent=await checkUpdate()}),...(canInstall()?[el('button','Installa LIME',install)]:[]),el('button','Chiudi',close)))}
export {appMenu};
