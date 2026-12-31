// Sceglie quali file mandare al modello: meno testo significa meno attesa e meno costi.
const EXT=['','.js','.ts','.jsx','.tsx','.mjs','.json','.vue','.css','.py','/index.js','/index.ts'];
const SCOPES=[['linked','File collegati'],['file','Solo il file attivo'],['all','Tutto il progetto']];
const join=(from,spec)=>{const p=from.split('/').slice(0,-1);for(const s of spec.replace(/^\//,'').split('/')){if(s==='..')p.pop();else if(s!=='.'&&s)p.push(s)}return p.join('/')};
// File del progetto nominati da import, require, src, href o @import.
function refs(name,text,files){const out=new Set(),specs=[];
for(const m of String(text).matchAll(/(?:\bfrom|\bimport|\brequire|\bsrc\s*=|\bhref\s*=|@import)\s*\(?\s*["']([^"'\n]+)["']/g))specs.push(m[1]);
if(/\.py$/.test(name))for(const m of String(text).matchAll(/^\s*(?:from\s+([\w.]+)\s+import\s+([\w, ]+)|import\s+([\w., ]+))/gm)){
// I punti iniziali sono cartelle superiori; si prova anche dalla radice del progetto e come pacchetto.
for(const mod of(m[1]?[m[1],...m[2].split(',').map(x=>m[1].replace(/([^.])$/,'$1.')+x.trim().split(' ')[0])]:m[3].split(',').map(x=>x.trim().split(' ')[0]))){
const dots=mod.match(/^\.*/)[0].length,path=mod.slice(dots).replace(/\./g,'/'),up='../'.repeat(Math.max(0,dots-1)),root=dots?'':'../'.repeat(name.split('/').length-1);
for(const at of[up,...(root?[root]:[])])specs.push(at+path,at+(path?path+'/':'')+'__init__')}}
for(const s of specs){if(/^[a-z]+:/i.test(s))continue;const base=join(name,s.split(/[?#]/)[0]);const hit=EXT.map(e=>base+e).find(n=>n!==name&&Object.hasOwn(files,n));if(hit)out.add(hit)}
return out}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const named=(goal,files)=>Object.keys(files).filter(n=>[n,n.split('/').pop()].some(x=>new RegExp('(^|[^\\w./-])'+esc(x)+'($|[^\\w/-])','i').test(goal)));
// Richieste che hanno bisogno della visione d'insieme.
const wide=(goal,task)=>['analysis','review','docs'].includes(task)||/\b(tutt[oiae]|progetto|ovunque|ogni file)\b/i.test(goal);
function choose(files,{active,goal,task,scope='linked'}){
const all={seen:files,why:'tutto il progetto'};if(scope==='all'||scope==='linked'&&wide(goal,task))return all;
const has=Object.hasOwn(files,active),pick=new Set(named(goal,files));if(has)pick.add(active);
if(scope==='file')return{seen:has?{[active]:files[active]}:{},why:'solo il file attivo'};
if(!pick.size)return all;
for(const n of[...pick])for(const r of refs(n,files[n],files))pick.add(r);
if(has)for(const[n,t]of Object.entries(files))if(refs(n,t,files).has(active))pick.add(n);
return{seen:Object.fromEntries(Object.keys(files).filter(n=>pick.has(n)).map(n=>[n,files[n]])),why:'file collegati'}}
// Stima: circa un token ogni 3 caratteri.
const tokens=chars=>Math.ceil(chars/3);
export {SCOPES,choose,refs,tokens};
