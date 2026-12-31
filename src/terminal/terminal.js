import {S,out} from '../core/state.js';
import {confirmBox} from '../ui/components.js';
import {note} from '../ui/notifications.js';
import {openFile} from '../editor/tabs.js';
import {snapshot} from '../storage/snapshot-manager.js';
import {checkFile,run} from '../automation/execution-engine.js';
import {ask} from '../collab/room.js';
import {render,side,bottom} from '../core/event-bus.js';
import {gitCommand} from '../git/git-view.js';
const HELP='help, ls, cat FILE, touch FILE, mv DA A, rm FILE, grep TESTO, check FILE, run FILE, snap NOME, ai OBIETTIVO, git (scrivi git per la lista), clear';
function term(line){const[c,...a]=line.trim().split(/\s+/),x=a.join(' '),has=n=>Object.hasOwn(S.files,n),say=m=>note('Terminale',m);if(!c)return;say('> '+line);
const need=n=>has(n)||(say('File non trovato: '+(n||'(manca il nome)')),false),drop=n=>{S.open=S.open.filter(y=>y!==n);if(S.active===n)S.active=S.open[0]||''};
const free=n=>(n&&n!=='__proto__'&&!has(n))||(say('Nome mancante o già usato.'),false);
if(c==='help')say(HELP);else if(c==='ls')say(Object.keys(S.files).sort().join('\n'));else if(c==='clear'){out.Terminale=[];bottom()}
else if(c==='cat'){if(need(x))say(S.files[x])}
else if(c==='touch'){if(free(x)){S.files[x]='';openFile(x)}}
else if(c==='mv'){const[f,t]=a;if(need(f)&&free(t)){snapshot('Prima di mv '+f);S.files[t]=S.files[f];delete S.files[f];drop(f);openFile(t)}}
else if(c==='rm'){if(need(x))confirmBox('Eliminare '+x+'?',()=>{snapshot('Prima di rm '+x);delete S.files[x];drop(x);render()})}
else if(c==='grep'){const h=x?Object.entries(S.files).flatMap(([n,t])=>t.split('\n').flatMap((l,i)=>l.includes(x)?[n+':'+(i+1)+' '+l]:[])):[];say(h.join('\n')||'Nessun risultato.')}
else if(c==='check'){if(need(x))checkFile(x).then(e=>say(e===null?'Non verificabile.':e||'Sintassi corretta.'))}
else if(c==='run'){if(need(x))run(x)}
else if(c==='snap'){snapshot(x||'Terminale');side();say('Snapshot creato.')}
else if(c==='git')gitCommand(a);else if(c==='ai'&&x)ask(x);else say('Comando sconosciuto. Scrivi help.')}

export {HELP,term};
