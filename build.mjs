import {buildSync} from 'esbuild';import fs from 'fs';import {createHash} from 'crypto';
const bundle=v=>buildSync({entryPoints:['src/main.js'],bundle:true,format:'iife',write:false,charset:'utf8',define:{__VERSION__:JSON.stringify(v)}}).outputFiles[0].text;
const css=fs.readFileSync('src/styles.css','utf8'),src=fs.readFileSync('index.html','utf8');
// La versione deriva dal contenuto: cambia da sola a ogni modifica.
const version=createHash('sha256').update(bundle('')+css+src).digest('hex').slice(0,8);
let h=src.replace('<link rel="stylesheet" href="src/styles.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="src/main.js"></script>',()=>'<script>'+bundle(version)+'</script>');
fs.rmSync('dist',{recursive:true,force:true});fs.cpSync('public','dist',{recursive:true});
fs.writeFileSync('dist/lime.html',h);
fs.writeFileSync('dist/index.html',h.replace('</title>','</title>\n<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png">'));
fs.writeFileSync('dist/version.json',JSON.stringify({version}));
console.log('versione',version);
