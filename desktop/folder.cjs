// Cartella del PC collegata a un progetto. La pagina non sceglie percorsi: usa solo le cartelle
// aperte dalla finestra di sistema, e solo nomi di file dentro di esse. Prima di cambiare un file se ne tiene una copia.
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const ONE=2*1024*1024,MOST=3000,HEAVY=20*1024*1024,COPIES=5;
const SKIP=['node_modules','.git','__pycache__','.venv','venv'];
const BOM='\uFEFF';
const hash=t=>crypto.createHash('sha256').update(t,'utf8').digest('hex');
// Testo UTF-8, oppure null.
const decode=bytes=>{if(bytes.includes(0))return null;try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}catch{return null}};
const plain=t=>t.startsWith(BOM)?t.slice(1):t;
const badPart=x=>!x||x==='.'||x==='..'||x==='__proto__'||/[\\:*?"<>|\u0000-\u001f]/.test(x)||/[. ]$/.test(x)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(x)||SKIP.includes(x.toLowerCase());
module.exports=({handle,window,app,dialog,shell})=>{
const store=()=>path.join(app.getPath('userData'),'cartelle.json');
const all=()=>{try{return JSON.parse(fs.readFileSync(store(),'utf8'))}catch{return{}}};
function rootOf(id){const map=all(),dir=Object.hasOwn(map,id)?map[id]:null;if(!dir)throw new Error('questa cartella non è più collegata: aprila di nuovo.');
try{if(fs.statSync(dir).isDirectory())return fs.realpathSync(dir)}catch{}throw new Error('la cartella non si trova più: '+dir)}
// Percorso di un file dentro la cartella. Niente "..", niente collegamenti che portano fuori.
function inside(root,name){if(typeof name!=='string'||name.length>300)throw new Error('nome non valido.');
const parts=name.split('/');if(parts.some(badPart))throw new Error('il nome “'+name+'” non si può scrivere sul PC.');
let at=root;for(const part of parts){at=path.join(at,part);let info=null;try{info=fs.lstatSync(at)}catch{}
if(info?.isSymbolicLink())throw new Error('“'+name+'” passa da un collegamento: LIME non lo tocca.')}
if(!at.startsWith(root.endsWith(path.sep)?root:root+path.sep))throw new Error('nome non valido.');return at}
function scan(root){const files=[],skipped={},empty=[];let size=0;
const skip=(why,name)=>(skipped[why]??=[]).push(name);
const walk=(dir,prefix,depth)=>{const entries=fs.readdirSync(dir,{withFileTypes:true});if(prefix&&!entries.length)empty.push(prefix.slice(0,-1));
for(const e of entries){const name=prefix+e.name,full=path.join(dir,e.name);
if(e.isSymbolicLink()){skip('collegamenti',name);continue}
if(e.isDirectory()){if(SKIP.includes(e.name.toLowerCase())||depth>20){skip('cartelle escluse',name);continue}
try{walk(full,name+'/',depth+1)}catch(err){if(err.tooMuch)throw err;skip('non leggibili',name)}continue}
if(!e.isFile())continue;
if(badPart(e.name)){skip('nome non utilizzabile',name);continue}
try{if(fs.statSync(full).size>ONE){skip('troppo grandi (oltre 2 MB)',name);continue}
const raw=decode(fs.readFileSync(full));if(raw===null){skip('non sono testo',name);continue}
const text=plain(raw);size+=Buffer.byteLength(text);files.push({name,text})}catch{skip('non leggibili',name);continue}
if(files.length>MOST||size>HEAVY)throw Object.assign(new Error('la cartella è troppo grande (più di '+MOST+' file o 20 MB): scegline una più piccola.'),{tooMuch:true})}};
walk(root,'',0);return{files,skipped,empty}}
// Copia di sicurezza fuori dalla tua cartella: le ultime cinque per ogni file.
function backup(id,name,bytes){const dir=path.join(app.getPath('userData'),'copie',id,hash(name).slice(0,16));fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'nome.txt'),name);fs.writeFileSync(path.join(dir,new Date().toISOString().replace(/[:.]/g,'-')+'.copia'),bytes);
for(const old of fs.readdirSync(dir).filter(n=>n.endsWith('.copia')).sort().slice(0,-COPIES))fs.rmSync(path.join(dir,old),{force:true})}
const current=full=>{try{return fs.readFileSync(full)}catch(e){if(e.code==='ENOENT')return null;throw new Error('non riesco a leggere il file: '+e.code)}};
handle('folder:open',async()=>{const pick=await dialog.showOpenDialog(window(),{title:'Scegli la cartella da aprire in LIME',properties:['openDirectory']});
if(pick.canceled||!pick.filePaths[0])return null;const dir=fs.realpathSync(pick.filePaths[0]);
// Troppo larghe: un intero disco, la tua cartella personale o i dati di LIME.
if(path.dirname(dir)===dir||dir===fs.realpathSync(app.getPath('home'))||(dir+path.sep).startsWith(app.getPath('userData')+path.sep))throw new Error('scegli la cartella di un progetto, non un intero disco o la cartella personale.');
const found=scan(dir),map=all(),id=Object.keys(map).find(k=>map[k]===dir)||crypto.randomBytes(8).toString('hex');
map[id]=dir;fs.writeFileSync(store(),JSON.stringify(map));return{id,path:dir,name:path.basename(dir),...found}});
handle('folder:scan',({id}={})=>scan(rootOf(id)));
// "expected" è l'impronta del file come LIME lo conosceva (null: non esisteva). Se sul PC è diverso, si chiede.
handle('folder:write',({id,name,content,expected,force}={})=>{const root=rootOf(id),full=inside(root,name);
if(typeof content!=='string'||Buffer.byteLength(content)>ONE)throw new Error('il file supera i 2 MB.');
const bytes=current(full),raw=bytes===null?null:decode(bytes);
if(bytes!==null&&raw===null)throw new Error('“'+name+'” sul PC non è un file di testo: LIME non lo sovrascrive.');
const before=raw===null?null:plain(raw);
if(before===content)return{ok:true};
if(!force&&(before===null?expected!=null:hash(before)!==expected))return{conflict:true,disk:before};
if(bytes!==null)backup(id,name,bytes);
fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,(raw?.startsWith(BOM)?BOM:'')+content);return{ok:true}});
handle('folder:mkdir',({id,name}={})=>{const full=inside(rootOf(id),name);
if(fs.existsSync(full)&&!fs.statSync(full).isDirectory())throw new Error('sul PC esiste già un file “'+name+'”.');fs.mkdirSync(full,{recursive:true});return{ok:true}});
// Solo cartelle vuote.
handle('folder:rmdir',({id,name}={})=>{const full=inside(rootOf(id),name);try{fs.rmdirSync(full)}catch(e){if(e.code!=='ENOENT')throw new Error('la cartella “'+name+'” sul PC non è vuota.')}return{ok:true}});
handle('folder:rename',({id,from,to}={})=>{const root=rootOf(id),a=inside(root,from),b=inside(root,to);
if(current(a)===null)return{ok:true};
// Su Windows "a.js" e "A.js" sono lo stesso file: cambiare solo le maiuscole è permesso.
if(from.toLowerCase()!==to.toLowerCase()&&fs.existsSync(b))throw new Error('sul PC esiste già “'+to+'”.');
fs.mkdirSync(path.dirname(b),{recursive:true});fs.renameSync(a,b);return{ok:true}});
handle('folder:trash',async({id,name}={})=>{const full=inside(rootOf(id),name),bytes=current(full);if(bytes===null)return{ok:true};
backup(id,name,bytes);try{await shell.trashItem(full)}catch{throw new Error('non sono riuscito a spostare “'+name+'” nel Cestino.')}return{ok:true}});
handle('folder:forget',({id}={})=>{const map=all();if(Object.hasOwn(map,id)){delete map[id];fs.writeFileSync(store(),JSON.stringify(map))}})};
