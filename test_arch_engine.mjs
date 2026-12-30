// Motore di Architecture Map senza browser: parser, grafo, relazioni, metriche, confronto, incrementale.
import assert from 'node:assert/strict';
import {analyze} from './src/architecture/analyzer.js';
import {buildGraph} from './src/architecture/graph.js';
import {impact,route,callDepth,startup} from './src/architecture/relations.js';
import {compare,compareMarkdown} from './src/architecture/compare.js';
import {search} from './src/architecture/search.js';
import {toMarkdown,toJSON,toMermaid,toIssues} from './src/architecture/export.js';
import {checkVersions} from './src/architecture/npm.js';
const body='function copia(a){\n let t=0;\n for(const x of a){\n  if(x>0&&x<10){t+=x*2}\n  else t-=x+1000000;\n }\n return t + a.length + 123456\n}\n';
const files={
'index.html':'<script type="module" src="main.js"></script>',
'main.js':"import {A} from './a';\nimport C from './C.vue';\nif(globalThis.x){import('./lento.js')}\nconst carica=n=>import(`./pagine/${n}.js`);\nfunction vai(){A.run();carica('x');mezzo()}\nfunction mezzo(){return foglia()}\nfunction foglia(){return 1}\nfunction morta(){}\nvai();",
'a.js':"import {B} from './b';\nexport const A={run(){B()}};\n"+body,
'b.js':"import {A} from './a';\nexport function B(){return A}\n"+body,
'lento.js':'export const l=1','pagine/x.js':'export const x=1','pagine/y.js':'export const y=2','uguale.js':'export const lungo="'+'z'.repeat(90)+'"','uguale2.js':'export const lungo="'+'z'.repeat(90)+'"',
't.ts':"interface I{a():void}\ninterface J extends I{}\nexport class K implements J{a(){}}\nnamespace N{export function z(){w()} function w(){}}\nimport type {Q} from './soloTipi'",
'soloTipi.ts':"import {K} from './t';\nexport type Q=typeof K",
'C.vue':'<template><div><base-item/></div></template>\n<script setup>\nimport BaseItem from "./BaseItem.vue"\n</script>',
'BaseItem.vue':'<template><p/></template>\n<script>\nexport default {methods:{}}\n</script>',
'build.mjs':"build({entryPoints:['lavoratore.js']})",'lavoratore.js':'postMessage(1)',
'package.json':'{"dependencies":{"react":"^18","left-pad":"1"}}',
'package-lock.json':'{"packages":{"node_modules/react":{"version":"18.2.0","dependencies":{"loose-envify":"1"}},"node_modules/loose-envify":{"version":"1.4.0"},"node_modules/left-pad":{"version":"1.3.0"}}}'};
const run=async(f,o)=>{const r=await analyze(f,o);return{r,g:buildGraph(r.analyses,{excluded:r.excluded,locks:r.locks})}};
const{r,g}=await run(files);
const edge=(from,to,type='import')=>g.edges.find(e=>e.from===from&&e.to===to&&e.type===type);
let n=0;const test=(name,fn)=>{fn();n++;console.log('ok',name)};
test('import certi, condizionali e a richiesta',()=>{assert.equal(edge('file:main.js','file:a.js').certainty,'verified');const e=edge('file:main.js','file:lento.js');assert.ok(e.lazy&&e.conditional)});
test('percorso dinamico: candidati, non certezze',()=>{for(const p of['x','y'])assert.equal(edge('file:main.js','file:pagine/'+p+'.js').certainty,'dynamic')});
test('ciclo vero sì, ciclo solo di tipi no',()=>{assert.equal(g.cycles.length,1);assert.deepEqual(g.cycles[0].files.sort(),['file:a.js','file:b.js'])});
test('eredita e implementa',()=>{assert.ok(edge('sym:t.ts#J','sym:t.ts#I','extends'));assert.ok(edge('sym:t.ts#K','sym:t.ts#J','implements'))});
test('namespace e interfacce',()=>{const t=new Set(g.nodes.map(x=>x.type));assert.ok(t.has('interface')&&t.has('namespace'))});
test('componenti Vue',()=>assert.ok(edge('sym:C.vue#default','sym:BaseItem.vue#default','render')));
test('codice mai richiamato e file inutilizzati',()=>{assert.ok(g.nodes.find(x=>x.id==='sym:main.js#morta').uncalled);assert.ok(!g.nodes.find(x=>x.id==='sym:main.js#foglia').uncalled);assert.ok(!g.unused.includes('file:lavoratore.js'),'il punto di ingresso della build è usato')});
test('copie',()=>{assert.equal(g.duplicates.files.length,1);assert.equal(g.duplicates.functions.length,1)});
test('versioni installate e transitive',()=>{const x=g.nodes.find(x=>x.id==='ext:react');assert.equal(x.installed,'18.2.0');assert.deepEqual(x.transitive,['loose-envify']);assert.ok(x.unusedDep)});
test('salute spiegata',()=>{assert.ok(g.health.score>0&&g.health.score<=100);for(const m of g.health.metrics)assert.ok(m.formula&&m.reliability&&m.value)});
test('problemi completi',()=>{assert.ok(g.insights.length);for(const i of g.insights)assert.ok(i.why&&i.impact&&i.fix&&i.priority&&i.items.length)});
test('impatto',()=>{const ids=impact(g,'file:b.js').dependents.map(d=>d.id);assert.ok(ids.includes('file:a.js')&&ids.includes('file:main.js')&&ids.includes('file:index.html'));assert.ok(impact(g,'file:pagine/x.js').dependents.some(d=>d.id==='file:main.js'&&!d.sure))});
test('percorsi',()=>{assert.deepEqual(route(g,'file:main.js','file:b.js').path,['file:main.js','file:a.js','file:b.js']);assert.ok(route(g,'file:b.js','file:index.html').reversed);assert.equal(route(g,'file:uguale.js','file:lento.js'),null)});
test('profondità chiamate',()=>assert.deepEqual(callDepth(g,'sym:main.js#vai'),['sym:main.js#mezzo','sym:main.js#foglia']));
test('avvio: subito e dopo',()=>{const s=startup(g,'file:index.html');assert.ok(s.eager.includes('file:b.js'));assert.ok(s.later.includes('file:lento.js')&&!s.eager.includes('file:lento.js'))});
test('ricerca con iniziali',()=>assert.ok(search(g,'bi').some(x=>x.name==='BaseItem.vue')));
const again=await analyze({...files,'a.js':files['a.js']+'\n// modifica'},{cache:r.cache});
test('aggiornamento incrementale: si rilegge solo il file cambiato',()=>{assert.equal(again.parsed,1);assert.ok(again.reused>10)});
const{g:dopo}=await run({...files,'b.js':'export function B(){}','nuovo.js':'export const q=1'});
test('confronto',()=>{const c=compare(g,dopo),s=Object.fromEntries(c.sections);assert.deepEqual(s['File aggiunti'],['nuovo.js']);assert.deepEqual(s['File modificati'],['b.js']);assert.equal(s['Cicli risolti'].length,1);assert.match(compareMarkdown(c,['prima','dopo']),/nuovo\.js/)});
test('esportazioni',()=>{const meta={project:'P',analyzedAt:'ora'};assert.match(toMarkdown(g,meta),/## Moduli/);assert.equal(JSON.parse(toJSON(g,meta)).version,2);assert.match(toIssues(g,meta),/Soluzione/);assert.match(toMermaid({nodes:g.nodes,edges:g.edges}),/^flowchart LR\n {2}n0\["/)});
const versions=await checkVersions(g.nodes.filter(x=>x.type==='external'),async url=>url.includes('react')?{ok:true,json:async()=>({version:'19.0.0'})}:{ok:true,json:async()=>({version:'1.3.0',deprecated:'usa altro'})});
test('controllo versioni',()=>{assert.equal(versions[0].status,'deprecata');assert.match(versions.find(v=>v.name==='react').status,/indietro di 1/)});
const{g:vuoto}=await run({});const{g:rotto}=await run({'x.js':'function ('});
test('progetto vuoto ed errori di sintassi',()=>{assert.equal(vuoto.health.score,null);assert.ok(rotto.insights.some(i=>i.title==='Errori di sintassi'))});
console.log(n+' controlli superati');
