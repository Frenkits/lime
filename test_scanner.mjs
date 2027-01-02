// L'analisi dei plugin: trova ciò che deve, non segnala ciò che è innocuo, non dice mai "sicuro".
import assert from 'node:assert';
import {scan} from './src/plugins/scanner.js';
import {CATALOG} from './src/plugins/catalog.js';
const ok=(n,v)=>{console.log(n,!!v);assert.ok(v,n)};
const p=(body,extra={})=>'/* lime-plugin '+JSON.stringify({name:'X',commands:['a'],...extra})+' */\n'+body;
for(const x of CATALOG){const r=scan(x.code,{origin:'catalog'});ok('catalogo senza sospetti: '+x.code.match(/"name":"([^"]+)"/)[1],!r.suspicious&&!r.warnings.some(w=>/Sembra voler|non si vede/.test(w))||console.log(r))}
for(const[n,c]of [['internet',"await fetch('/x')"],['eval','eval("1")'],['Function','new Function("a")()'],['uscita dal recinto','window.parent.postMessage(1)'],['chiave','const k="ghp_'+'a'.repeat(36)+'"'],['offuscato','atob("YQ==")'],['riga enorme','const a="'+'z '.repeat(1200)+'"']]){const r=scan(p(c));ok('trova: '+n,r.suspicious&&r.problems[0].includes('riga 2'))}
const {EXAMPLES,STARTER}=await import('./src/plugins/examples.js');
for(const c of [STARTER,...Object.values(EXAMPLES)])ok('esempi e modello senza sospetti',!scan(c).suspicious);
ok('un commento non basta, una chiave sì',!scan(p('// localStorage e fetch() non ci sono')).suspicious&&scan(p('// ghp_'+'a'.repeat(36))).suspicious);
ok('parole in un testo non bastano',!scan(p("lime.ui.log('non uso fetch, apri la finestra o il documento')")).suspicious);
let r=scan(p('lime.files.write("a","b")'));ok('permesso usato ma non chiesto',r.warnings.some(w=>w.includes('senza chiedere')));
r=scan(p('1',{permissions:['files:read','ai']}));ok('permessi delicati e non usati',r.sensitive[0].includes('provider online')&&r.warnings.some(w=>w.includes('non si vede')));
const before={code:p('1',{author:'a'}),signer:'b'.repeat(64)};
r=scan(p('fetch("https://x.test")',{author:'c',permissions:['ai']}),{before});
ok('cosa è cambiato',['permessi nuovi','Novità sospetta','autore','era firmato'].every(t=>r.changes.some(c=>c.includes(t))));
ok('mai la parola sicuro come verdetto',!JSON.stringify(scan(p('1'),{check:{integrity:true,signer:'c'.repeat(64)}})).match(/è sicuro/));
