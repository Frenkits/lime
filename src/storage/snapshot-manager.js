import {S,persist} from '../core/state.js';
import {emit} from '../core/event-bus.js';
function snapshot(label){S.snaps.unshift({label,time:new Date().toLocaleString('it'),files:{...S.files}});S.snaps.length=Math.min(S.snaps.length,15);persist();emit('snapshot:created',label)}

export {snapshot};
