// Per aggiungere un linguaggio (Python, Java, PHP…) basta una voce qui e il suo parser.
import {parseJS} from './javascript.js';
import {parseHTML} from './html.js';
import {parseCSS} from './css.js';
import {parseJSON} from './json.js';
import {parseVue} from './vue.js';
import {parsePython} from './python.js';
export const LANGUAGES={
JavaScript:{ext:['js','mjs','cjs','jsx'],parse:parseJS},
TypeScript:{ext:['ts','tsx','mts','cts'],parse:parseJS},
HTML:{ext:['html','htm'],parse:parseHTML},
Vue:{ext:['vue'],parse:parseVue},
CSS:{ext:['css'],parse:parseCSS},
JSON:{ext:['json'],parse:parseJSON},
Python:{ext:['py','pyw'],parse:parsePython}};
export const extOf=n=>n.slice(n.lastIndexOf('.')+1).toLowerCase();
export const languageOf=n=>Object.keys(LANGUAGES).find(l=>n.includes('.')&&LANGUAGES[l].ext.includes(extOf(n)))||null;
