// Il Terminale Locale: comandi veri sul computer. La pagina può solo chiedere: conferme e cartella
// passano da finestre del sistema, mostrate da qui, che il codice della pagina non può premere.
const {app,dialog}=require('electron');
const {spawn,spawnSync,execFile}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const WIN=process.platform==='win32';
const TOOLS=WIN?['node','npm','npx','python','pip','git']:['node','npm','npx','python3','pip3','git'];
// Caratteri che potrebbero far leggere nella conferma un comando diverso da quello eseguito.
const HIDDEN=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/;
const env=()=>({...process.env,NO_COLOR:'1',FORCE_COLOR:'0',PYTHONUNBUFFERED:'1',PYTHONIOENCODING:'utf-8',PAGER:'cat',GIT_PAGER:'cat',
// Windows cercherebbe i programmi prima nella cartella di lavoro: un "npm.cmd" lasciato lì partirebbe al posto di quello vero.
NoDefaultCurrentDirectoryInExePath:'1'});
module.exports=function terminal({handle,window}){
let enabled=false,root='',asking=false,seq=0;
const allowed=new Map(),running=new Map(),dirs=new Map(),groups=new Set();
const store=()=>path.join(app.getPath('userData'),'terminale.json');
try{const saved=JSON.parse(fs.readFileSync(store(),'utf8')).folder;if(typeof saved==='string'&&fs.statSync(saved).isDirectory())root=saved}catch{}
const send=event=>{const w=window();if(w&&!w.isDestroyed())w.webContents.send('terminal:event',event)};
const status=()=>({enabled,folder:root,windows:WIN,allowed:[...allowed].map(([id,a])=>({id,...a})),running:[...running.values()].map(p=>({id:p.id,tab:p.tab,command:p.command,since:p.since}))});
const ask=async options=>{if(asking)throw new Error('c’è già una richiesta di conferma aperta.');asking=true;
try{return(await dialog.showMessageBox(window(),{type:'warning',title:'Terminale Locale',defaultId:0,cancelId:0,noLink:true,...options})).response}finally{asking=false}};
function killTree(child,now){if(WIN){if(child.exitCode===null)spawnSync(path.join(process.env.SystemRoot||'C:\\Windows','System32','taskkill.exe'),['/pid',String(child.pid),'/T','/F']);return}
const signal=s=>{try{process.kill(-child.pid,s)}catch{}};signal(now?'SIGKILL':'SIGTERM');if(!now)setTimeout(()=>signal('SIGKILL'),2000)}
function killAll(){for(const p of running.values())killTree(p.child,true);
// Anche ciò che un comando ha lasciato acceso dietro di sé (Linux e Mac).
if(!WIN)for(const pid of groups){try{process.kill(-pid,'SIGKILL')}catch{}}groups.clear()}
function off(){killAll();enabled=false;allowed.clear();dirs.clear()}
async function chooseFolder(){const r=await dialog.showOpenDialog(window(),{title:'Cartella di lavoro del Terminale Locale',properties:['openDirectory','createDirectory'],defaultPath:root||os.homedir()});
if(r.canceled||!r.filePaths[0])return false;root=r.filePaths[0];dirs.clear();allowed.clear();fs.writeFileSync(store(),JSON.stringify({folder:root}));return true}
const inside=dir=>{const rel=path.relative(root,dir);return!rel.startsWith('..')&&!path.isAbsolute(rel)};
const where=tab=>{const d=dirs.get(tab);return d&&fs.existsSync(d)?d:root};
// Raccoglie l'output a pezzi: un programma che scrive senza sosta non blocca la finestra.
function pipe(p){let buffer='',lost=false,timer=null;
const flush=()=>{timer=null;if(!buffer&&!lost)return;send({type:'out',tab:p.tab,id:p.id,data:buffer+(lost?'\n… output troppo lungo: ne mostro solo una parte.\n':'')});buffer='';lost=false};
const add=data=>{if(WIN&&/is not recognized as|non è riconosciuto come/.test(data))p.unknown=true;if(buffer.length<100000)buffer+=data;else lost=true;timer??=setTimeout(flush,60)};
for(const s of[p.child.stdout,p.child.stderr]){s.setEncoding('utf8');s.on('data',add)}return flush}
function launch(tab,command,cwd){const id=++seq;
const child=WIN?spawn('chcp 65001>nul & '+command,{cwd,env:env(),shell:true,windowsHide:true}):spawn(process.env.SHELL||'/bin/sh',['-lc',command],{cwd,env:env(),detached:true});
const p={id,tab,command,child,since:Date.now()};running.set(id,p);if(!WIN&&child.pid)groups.add(child.pid);
const flush=pipe(p);let done=false;child.stdin.on('error',()=>{});
const end=(code,error)=>{if(done)return;done=true;flush();running.delete(id);send({type:'exit',tab,id,code,error,missing:code===(WIN?9009:127)||(code&&p.unknown)?command.split(/\s+/)[0]:''})};
child.on('error',e=>end(null,e.message));child.on('close',code=>end(code));
// Se il comando lascia un programma acceso, l'uscita non si chiude da sola.
child.on('exit',code=>setTimeout(()=>end(code),800));
return id}
handle('terminal:status',status);
handle('terminal:enable',async()=>{if(!enabled){const r=await ask({message:'Attivare il Terminale Locale?',buttons:['Annulla','Attiva'],
detail:'I comandi vengono eseguiti davvero sul tuo computer, con gli stessi permessi del tuo utente: possono modificare o cancellare file, installare programmi e usare internet.\n\nNon è isolato come il terminale Sandbox. Esegui solo comandi che capisci, in cartelle di cui ti fidi.'});
if(r!==1)return status();if(!root&&!await chooseFolder())return status();enabled=true}return status()});
handle('terminal:disable',()=>{off();return status()});
handle('terminal:folder',async()=>{if(enabled){if(running.size)throw new Error('ferma i programmi in esecuzione prima di cambiare cartella.');await chooseFolder()}return status()});
handle('terminal:run',async({tab,command}={})=>{if(!enabled||!root)throw new Error('il Terminale Locale è spento.');
if(!Number.isInteger(tab)||tab<1||tab>20||typeof command!=='string')throw new Error('richiesta non valida.');
command=command.trim();if(!command||command.length>1000)throw new Error('comando vuoto o troppo lungo (massimo 1000 caratteri).');
if(HIDDEN.test(command))throw new Error('il comando contiene caratteri invisibili: riscrivilo a mano.');
if([...running.values()].some(p=>p.tab===tab))throw new Error('in questo terminale c’è già un programma in esecuzione.');
const cwd=where(tab);
// "cd" cambia solo la cartella di questo terminale, senza avviare niente e senza uscire da quella scelta.
const cd=command.match(/^cd(?:\s+(.*))?$/i);
if(cd&&!/[&|;<>]/.test(command)){const to=(cd[1]||'').replace(/^\/d\s+/i,'').replace(/^["']|["']$/g,'');const next=to?path.resolve(cwd,to):root;
if(!inside(next))throw new Error('fuori dalla cartella di lavoro: usa “Scegli cartella”.');if(!fs.existsSync(next)||!fs.statSync(next).isDirectory())throw new Error('cartella non trovata: '+to);
dirs.set(tab,next);return{cwd:next}}
const key=cwd+'\n'+command;
if(![...allowed.values()].some(a=>a.cwd+'\n'+a.command===key)){const r=await ask({type:'question',message:'Eseguire questo comando sul tuo computer?',detail:command+'\n\nCartella: '+cwd,buttons:['Annulla','Esegui una volta','Consenti per questa sessione']});
if(r!==1&&r!==2)return{cancelled:true,cwd};if(!enabled)return{cancelled:true,cwd};if(r===2)allowed.set(++seq,{command,cwd})}
return{id:launch(tab,command,cwd),cwd}});
// Comando proposto da un plugin: conferma ogni volta, anche se lo stesso comando era consentito per la sessione.
handle('terminal:propose',async({plugin,command}={})=>{if(!enabled||!root)throw new Error('il Terminale Locale è spento.');
if(typeof plugin!=='string'||typeof command!=='string')throw new Error('richiesta non valida.');
command=command.trim();if(!command||command.length>300||HIDDEN.test(command))throw new Error('comando non valido: una riga, massimo 300 caratteri, senza caratteri invisibili.');
if(/^cd(\s|$)/i.test(command))throw new Error('un plugin non può cambiare cartella.');
const free=()=>{for(let n=1;n<=20;n++)if(![...running.values()].some(p=>p.tab===n))return n;throw new Error('tutti i terminali sono occupati.')};
const name=plugin.split(HIDDEN).join(' ').slice(0,40),cwd=root;free();
const r=await ask({message:'Il plugin “'+name+'” propone un comando. Eseguirlo?',buttons:['Annulla','Esegui'],
detail:command+'\n\nCartella: '+cwd+'\n\nViene eseguito davvero sul tuo computer: può cambiare o cancellare file e usare internet. Se non lo capisci, premi Annulla.'});
if(r!==1||!enabled||root!==cwd)return{cancelled:true};
const tab=free();dirs.delete(tab);return{id:launch(tab,command,cwd),tab,cwd}});
handle('terminal:input',({id,text}={})=>{const p=running.get(id);if(p&&typeof text==='string'&&text.length<=10000&&p.child.stdin.writable)p.child.stdin.write(text+'\n')});
handle('terminal:stop',id=>{const p=running.get(id);if(p)killTree(p.child)});
handle('terminal:revoke',id=>{allowed.delete(id);return status()});
// Quali strumenti ci sono: comandi fissi, avviati fuori dalla cartella di lavoro.
handle('terminal:tools',async()=>{if(!enabled)throw new Error('il Terminale Locale è spento.');
return Promise.all(TOOLS.map(name=>new Promise(ok=>{const done=(error,out,err)=>ok({name,version:error?null:String(out||err).trim().split('\n')[0]});
const options={cwd:os.homedir(),env:env(),timeout:20000,windowsHide:true};
if(WIN)execFile(name+' --version',{...options,shell:true},done);else execFile(process.env.SHELL||'/bin/sh',['-lc',name+' --version'],options,done)})))});
app.on('before-quit',killAll);process.on('exit',killAll);
// Se la pagina si ricarica o si chiude, il terminale si spegne: niente programmi senza una finestra.
return{off}}
