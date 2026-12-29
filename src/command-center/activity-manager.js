import {S,persist} from '../core/state.js';
import {on,emit} from '../core/event-bus.js';
const EV={'project:opened':'Progetto aperto','file:created':'File creato','file:saved':'File salvato','snapshot:created':'Snapshot','ai:started':'AI avviata','ai:completed':'AI completata','ai:error':'Errore AI','git:commit':'Commit Git','git:pushed':'Push su GitHub','automation:started':'Automazione avviata','automation:completed':'Automazione completata'};
for(const e in EV)on(e,d=>{S.activity.unshift({e,text:EV[e]+(d?': '+d:''),t:Date.now()});S.activity.length=Math.min(S.activity.length,200);persist();emit('project:updated')});

export {EV};
