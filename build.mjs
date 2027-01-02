import {buildSync} from 'esbuild';import fs from 'fs';import {createHash} from 'crypto';
const bundle=v=>buildSync({entryPoints:['src/main.js'],bundle:true,format:'iife',write:false,charset:'utf8',define:{__VERSION__:JSON.stringify(v),__APP__:JSON.stringify(JSON.parse(fs.readFileSync('package.json','utf8')).version)}}).outputFiles[0].text;
const css=fs.readFileSync('src/styles.css','utf8'),src=fs.readFileSync('index.html','utf8');
// L'analizzatore di Architecture Map gira in un worker, anche offline.
const worker=buildSync({entryPoints:['src/architecture/worker.js'],bundle:true,minify:true,format:'iife',write:false,charset:'utf8',logLevel:'error'}).outputFiles[0].text;
// La versione deriva dal contenuto: cambia da sola a ogni modifica.
const version=createHash('sha256').update(bundle('')+worker+css+src+fs.readFileSync('package.json','utf8')).digest('hex').slice(0,8);
let h=src.replace('<link rel="stylesheet" href="src/styles.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="src/main.js"></script>',()=>'<script>'+bundle(version)+'</script>');
fs.rmSync('dist',{recursive:true,force:true});fs.cpSync('public','dist',{recursive:true});
fs.writeFileSync('dist/lime.html',h);
// Monaco e i suoi worker stanno in file separati, salvati anche per l'uso offline.
const M='node_modules/monaco-editor/esm/vs/';
buildSync({entryPoints:{main:'src/editor/monaco-entry.js','editor.worker':M+'editor/editor.worker.js','ts.worker':M+'language/typescript/ts.worker.js','json.worker':M+'language/json/json.worker.js','css.worker':M+'language/css/css.worker.js','html.worker':M+'language/html/html.worker.js'},bundle:true,minify:true,format:'iife',outdir:'dist/monaco',loader:{'.ttf':'file'},assetNames:'[name]',logLevel:'error'});
// Anche Git è un pacchetto a parte, disponibile offline.
buildSync({entryPoints:{main:'src/git/git-entry.js'},bundle:true,minify:true,format:'iife',outdir:'dist/git',define:{global:'globalThis'},logLevel:'error'});
fs.mkdirSync('dist/arch');fs.writeFileSync('dist/arch/worker.js',worker);
// Python (Pyodide): si scarica solo quando serve, dallo stesso sito di LIME.
fs.mkdirSync('dist/py');for(const f of['pyodide.mjs','pyodide.asm.mjs','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'])fs.copyFileSync('node_modules/pyodide/'+f,'dist/py/'+f);
const extra=['monaco','git','arch'].flatMap(d=>fs.readdirSync('dist/'+d).map(f=>d+'/'+f));
fs.writeFileSync('dist/sw.js',fs.readFileSync('public/sw.js','utf8').replace("'icon-512.png'];","'icon-512.png',"+extra.map(f=>"'"+f+"'").join(',')+"];"));
fs.writeFileSync('dist/index.html',h.replace('</title>','</title>\n<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png">'));
fs.writeFileSync('dist/version.json',JSON.stringify({version}));
console.log('versione',version);
