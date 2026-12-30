// Tiene al sicuro i dati: chiede al browser di non cancellarli e, ogni tanto, ricorda di salvare una copia.
import {S,persist} from '../core/state.js';
import {offer} from '../ui/notifications.js';
import {saveAll} from './backup.js';
const DAYS=14,WAIT=DAYS*864e5;
// Il browser può rifiutare: non si insiste e l'app funziona lo stesso.
async function keepData(){try{if(!await navigator.storage?.persisted?.())await navigator.storage?.persist?.()}catch{}}
// Si conta dall'ultima copia, dall'ultimo "Più tardi" o, la prima volta, da oggi.
function remind(){const now=Date.now();if(!S.since){S.since=now;persist()}
const last=Math.max(S.since,S.backupAt||0,S.remindLater||0);if(now-last<WAIT)return;
const never=!S.backupAt;
offer(never?'Non hai ancora salvato una copia dei tuoi progetti: se il browser cancella i dati, si perdono.':'L’ultima copia dei tuoi progetti ha più di '+DAYS+' giorni.',
[['Salva una copia',()=>saveAll(),'p'],['Più tardi',()=>{S.remindLater=Date.now();persist()}]])}
function startKeep(){keepData();remind();setInterval(remind,36e5)}
export {startKeep};
