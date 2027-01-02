// L'intestazione di un plugin: si legge senza eseguire il codice.
const API=1;
const PERMISSIONS={'files:read':'leggere i file del progetto','files:write':'proporre nuovi file e modifiche (le approvi tu)','ai':'usare il modello AI scelto (può avere un costo; riceve il testo che il plugin gli manda)',
terminal:'proporre comandi per il Terminale Locale (ogni comando lo confermi tu)',clipboard:'copiare testo negli appunti (non può leggerli)',info:'leggere nome del progetto, sistema operativo e versione di LIME','git:read':'vedere stato e cronologia di Git (senza cambiare niente)'};
const RULES={allow:'Consenti',ask:'Chiedi ogni volta',deny:'Nega'};
// Il terminale non si può consentire una volta per tutte.
const choices=p=>Object.entries(RULES).filter(([v])=>p!=='terminal'||v!=='allow');
const CATEGORIES=['Sviluppo','Intelligenza artificiale','Produttività','Database','Git','Sicurezza','Design','Automazione','Debugging','Personalizzazione','Altro'];
// "Nome" oppure "Nome>=1.2.0": un altro plugin che deve essere installato e attivo.
const NEED=/^(.{1,40}?)(?:>=(\d{1,4}\.\d{1,4}\.\d{1,4}))?$/;
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max;
const VERSION=/^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
function parse(code){const m=code.match(/^\s*\/\*\s*lime-plugin\s*(\{[\s\S]*?\})\s*\*\//);if(!m)throw new Error('manca l’intestazione /* lime-plugin {...} */ in cima al file.');
let d;try{d=JSON.parse(m[1])}catch{throw new Error('l’intestazione non è un JSON valido.')}
if(!text(d.name,40))throw new Error('serve "name" (massimo 40 caratteri).');
if(!Array.isArray(d.commands)||!d.commands.length||d.commands.length>10||!d.commands.every(c=>text(c,50)))throw new Error('serve "commands": da 1 a 10 nomi di comando.');
const permissions=d.permissions??[];if(!Array.isArray(permissions)||!permissions.every(p=>Object.hasOwn(PERMISSIONS,p)))throw new Error('permessi validi: '+Object.keys(PERMISSIONS).join(', ')+'.');
// I comandi del terminale non devono poter essere scritti dall'AI.
if(permissions.includes('terminal')&&permissions.includes('ai'))throw new Error('un plugin non può chiedere insieme il terminale e l’AI: i comandi non devono essere scritti dall’AI.');
if(d.version!==undefined&&!VERSION.test(d.version))throw new Error('"version" deve essere come 1.0.0.');
const api=d.apiVersion??API;if(api!==API)throw new Error('questo plugin chiede la versione '+api+' delle funzioni di LIME, qui c’è la '+API+'.');
const requires=d.requires??[];if(!Array.isArray(requires)||requires.length>10||!requires.every(r=>typeof r==='string'&&NEED.test(r)))throw new Error('"requires" deve essere una lista di nomi di plugin, per esempio ["Conta righe>=1.0.0"].');
if(code.length>100000)throw new Error('plugin troppo grande (massimo 100 KB).');
const id=d.name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-');
const reasons=Object.fromEntries(permissions.filter(p=>text(d.reasons?.[p],200)).map(p=>[p,d.reasons[p]]));
return{id:'p-'+id,name:d.name.trim(),description:text(d.description,200)?d.description:'',commands:[...new Set(d.commands)],permissions:[...new Set(permissions)],
version:d.version??'1.0.0',author:text(d.author,60)?d.author.trim():'',changelog:text(d.changelog,500)?d.changelog:'',reasons,requires,
category:CATEGORIES.includes(d.category)?d.category:'Altro',icon:text(d.icon,4)?d.icon.trim():[...d.name.trim()][0].toUpperCase()}}
export {PERMISSIONS,RULES,choices,CATEGORIES,NEED,parse};
