import {ui,out} from '../core/state.js';
import {on,bottom} from '../core/event-bus.js';
function note(t,m){(out[t]||(out[t]=[])).push(m);if(ui.tab===t)bottom()}
on('notice',m=>note('Console',m));

export {note};
