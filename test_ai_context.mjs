// Scelta dei file da inviare e applicazione delle modifiche, senza browser.
import assert from 'node:assert/strict';
import {choose} from './src/ai/context.js';
import {applyEdits} from './src/ai/edits.js';
const files={'index.html':'<script type="module" src="main.js"></script><link href="stile.css">','main.js':"import {media} from './lib/calcoli';\nmedia([1]);",
'lib/calcoli.js':"export const media=a=>0;",'stile.css':'a{}','note.md':'x','altro.js':'1'};
const sent=(o)=>Object.keys(choose(files,{active:'main.js',task:'code',goal:'aggiungi una funzione',...o}).seen).sort();
let n=0;const test=(name,fn)=>{fn();n++;console.log('ok',name)};
test('collegati: attivo, importati e chi lo usa',()=>assert.deepEqual(sent(),['index.html','lib/calcoli.js','main.js']));
test('file nominato nella richiesta',()=>assert.ok(sent({goal:'cambia i colori in stile.css'}).includes('stile.css')));
test('solo il file attivo',()=>assert.deepEqual(sent({scope:'file'}),['main.js']));
test('tutto il progetto',()=>assert.equal(sent({scope:'all'}).length,6));
test('richieste su tutto e analisi leggono tutto',()=>{assert.equal(sent({goal:'trova tutti i bug'}).length,6);assert.equal(sent({task:'analysis'}).length,6)});
const edit=(find,replace,name='a.js')=>({name,find,replace});
const src={'a.js':'const a=1;\nconst b=2;\nconst b2=2;\n','w.js':'x();  \r\ny();\r\n'};
test('sostituzione esatta, anche con $',()=>assert.equal(applyEdits(src,[edit('const a=1;',"const a='$&';")]).changed[0].content,"const a='$&';\nconst b=2;\nconst b2=2;\n"));
test('più modifiche allo stesso file',()=>assert.equal(applyEdits(src,[edit('a=1','a=3'),edit('b2=2','b2=4')]).changed[0].content,'const a=3;\nconst b=2;\nconst b2=4;\n'));
test('punto ambiguo o assente: file intatto',()=>{for(const e of[edit('=2;','=5;'),edit('niente','x'),edit('','x')]){const r=applyEdits(src,[edit('a=1','a=3'),e]);assert.deepEqual(r.failed,['a.js']);assert.equal(r.changed.length,0)}});
test('spazi a fine riga e fine riga Windows',()=>assert.equal(applyEdits(src,[edit('x();\ny();','z();','w.js')]).changed[0].content,'z();\r\n'));
test('file inesistente',()=>assert.deepEqual(applyEdits(src,[edit('a','b','no.js')]).failed,['no.js']));
console.log(n+' controlli superati');
