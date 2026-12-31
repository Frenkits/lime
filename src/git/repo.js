// Git vero (oggetti, commit, branch) salvato nel browser, un repository per progetto.
// I file di lavoro sono quelli di LIME (S.files): i commit si costruiscono direttamente da lì.
import {S,persist} from '../core/state.js';
import {emit,render} from '../core/event-bus.js';
import {hosted} from '../core/hosted.js';
import {snapshot} from '../storage/snapshot-manager.js';
let lib=null,loading=null,working=0;
const repos=new Map();
const gitBusy=()=>working>0;
const dbName=id=>'lime-git-'+id;
function loadLib(){if(self.limeGit)return Promise.resolve(lib=self.limeGit);
if(window.claude||!hosted())return Promise.reject(new Error('Git funziona solo nell’app web o installata.'));
return loading??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='git/main.js';s.onload=()=>ok(lib=self.limeGit);s.onerror=()=>{loading=null;s.remove();no(new Error('Git non si è caricato: controlla la connessione.'))};document.head.append(s)})}
function repo(wipe){const id=S.project.id;if(wipe||!repos.has(id))repos.set(id,new lib.FS(dbName(id),{wipe:!!wipe}));
const fs=repos.get(id);return{fs,dir:'/repo',gitdir:'/repo/.git',cache:{}}}
function forget(id){repos.delete(id);try{indexedDB.deleteDatabase(dbName(id))}catch{}}
const author=()=>({name:S.gitUser?.name||'LIME',email:S.gitUser?.email||'lime@localhost'});
// Una operazione alla volta; mentre lavora non si cambia progetto.
let queue=Promise.resolve();
function task(fn,{write=true}={}){const id=S.project.id;working++;
const run=async()=>{await loadLib();if(id!==S.project.id)throw new Error('il progetto è cambiato, riprova.');
if(write&&!persist())throw new Error('non posso salvare in questa finestra.');
// Una sola apertura del database: due insieme si toglierebbero il blocco a vicenda.
const r=repo(write==='init');if(write!=='init'&&!S.git)throw new Error('Git non è attivo in questo progetto.');
const result=await fn(r);if(write)await r.fs.promises.flush();return result};
const p=queue.then(run).finally(()=>working--);queue=p.catch(()=>{});return p}

function checkName(n){if(n.split('/').some(x=>!x||x==='.'||x==='..'||x.toLowerCase()==='.git'||x==='__proto__'))throw new Error('il nome “'+n+'” non si può salvare in Git: rinominalo.')}
async function writeTree(r,files){const root=new Map();
for(const[name,text]of Object.entries(files)){checkName(name);const parts=name.split('/');let dir=root;
for(const x of parts.slice(0,-1)){if(!dir.has(x))dir.set(x,new Map());dir=dir.get(x);if(!(dir instanceof Map))throw new Error('“'+x+'” è sia un file sia una cartella.')}
if(dir.has(parts.at(-1)))throw new Error('“'+name+'” è sia un file sia una cartella.');dir.set(parts.at(-1),text)}
const build=async dir=>{const tree=[];for(const[path,v]of dir)tree.push(v instanceof Map?{mode:'040000',path,type:'tree',oid:await build(v)}:
{mode:'100644',path,type:'blob',oid:await lib.git.writeBlob({...r,blob:new TextEncoder().encode(v)})});return lib.git.writeTree({...r,tree})};
return build(root)}
async function readFiles(r,oid){const files={};if(!oid)return files;const{commit}=await lib.git.readCommit({...r,oid});
const walk=async(tree,prefix)=>{for(const e of(await lib.git.readTree({...r,oid:tree})).tree){const name=prefix+e.path;
if(e.type==='tree')await walk(e.oid,name+'/');else files[name]=new TextDecoder().decode((await lib.git.readBlob({...r,oid:e.oid})).blob)}};
await walk(commit.tree,'');return files}
const branchName=async r=>await lib.git.currentBranch({...r})||'main';
const head=async r=>{try{return await lib.git.resolveRef({...r,ref:'HEAD'})}catch{return null}};
function changesBetween(from,to){return[...new Set([...Object.keys(from),...Object.keys(to)])].sort().filter(n=>from[n]!==to[n]).map(name=>({name,state:!(name in from)?'nuovo':!(name in to)?'eliminato':'modificato',before:from[name]??'',after:to[name]??''}))}
const changes=async r=>changesBetween(await readFiles(r,await head(r)),S.files);
// Sostituisce i file di lavoro, con uno snapshot per tornare indietro.
function setFiles(files,label){snapshot(label);if(S.git)S.git.staged=[];S.files={...files};S.open=S.open.filter(n=>Object.hasOwn(files,n));if(!Object.hasOwn(files,S.active))S.active=S.open[0]||Object.keys(files).sort()[0]||'';
if(S.active&&!S.open.includes(S.active))S.open.push(S.active);render()}
async function mustBeClean(r){if(S.git.merging)throw new Error('c’è un merge da completare: fai il commit o annullalo.');
if((await changes(r)).length)throw new Error('hai modifiche non salvate in un commit. Fai il commit o annullale.')}
async function makeCommit(r,message,parents,files=S.files){const tree=await writeTree(r,files),who={...author(),timestamp:Math.floor(Date.now()/1000),timezoneOffset:new Date().getTimezoneOffset()};
const oid=await lib.git.writeCommit({...r,commit:{tree,parent:parents,author:who,committer:who,message:message.trim()+'\n'}});
await lib.git.writeRef({...r,ref:'refs/heads/'+await branchName(r),value:oid,force:true});return oid}

const init=()=>task(async r=>{await r.fs.promises.mkdir(r.dir).catch(()=>{});
await lib.git.init({...r,defaultBranch:'main'});S.git={merging:null};
if(Object.keys(S.files).length)await makeCommit(r,'Primo commit',[]);await r.fs.promises.flush();persist();emit('git:changed')},{write:'init'});

// Commit che stanno qui ma non ancora su GitHub.
async function unsent(r,oid){const map=S.git.remote?.map,seen=new Set(),queue=oid?[oid]:[];while(queue.length&&seen.size<200){const o=queue.pop();if(seen.has(o)||map?.[o])continue;seen.add(o);queue.push(...(await lib.git.readCommit({...r,oid:o})).commit.parent)}return seen.size}
const stagedNow=list=>(S.git.staged||[]).filter(n=>list.some(f=>f.name===n));
const status=()=>task(async r=>{let branches;try{branches=await lib.git.listBranches({...r})}catch{branches=[]}
const oid=await head(r);if(!oid&&!await r.fs.promises.stat(r.gitdir+'/HEAD').catch(()=>null))return{lost:true};
const log=oid?await lib.git.log({...r,ref:'HEAD',depth:30}):[],branch=await branchName(r),list=await changes(r);
if(!branches.includes(branch))branches.push(branch);
return{branch,branches,changes:list,staged:stagedNow(list),merging:S.git.merging,remote:S.git.remote||null,ahead:S.git.remote?await unsent(r,oid):0,log:log.map(x=>({oid:x.oid,message:x.commit.message.trim(),author:x.commit.author.name,time:x.commit.author.timestamp*1000,parents:x.commit.parent}))}},{write:false});

// "git add": sceglie cosa entra nel prossimo commit. Senza scelte, il commit prende tutto.
const stage=(names,on=true)=>task(async r=>{const list=await changes(r),all=names.includes('.'),wanted=all?list.map(f=>f.name):names;
for(const n of wanted)if(!list.some(f=>f.name===n))throw new Error('“'+n+'” non ha modifiche.');
const set=new Set(stagedNow(list));for(const n of wanted)on?set.add(n):set.delete(n);S.git.staged=all&&!on?[]:[...set];persist();emit('git:changed');return S.git.staged});

const commit=(message,{all=false}={})=>task(async r=>{if(!message.trim())throw new Error('scrivi un messaggio per il commit.');
const m=S.git.merging,parent=await head(r);let files=S.files;
if(m){const bad=m.conflicts.filter(n=>/^(<{7}|>{7}) /m.test(S.files[n]??''));if(bad.length)throw new Error('ci sono ancora segni di conflitto in '+bad.join(', ')+'.')}
else{const list=await changes(r);if(!list.length)throw new Error('non c’è niente di nuovo da salvare.');
const picked=all?[]:stagedNow(list);if(picked.length){files=await readFiles(r,parent);for(const n of picked)if(Object.hasOwn(S.files,n))files[n]=S.files[n];else delete files[n]}}
const oid=await makeCommit(r,message,m?[parent,m.oid]:parent?[parent]:[],files);S.git.merging=null;S.git.staged=[];persist();emit('git:commit',message.trim().split('\n')[0]);emit('git:changed');return oid});

const createBranch=name=>task(async r=>{name=name.trim();if(!await head(r))throw new Error('fai prima un commit.');
if(S.git.merging)throw new Error('completa o annulla prima il merge.');
if((await lib.git.listBranches({...r})).includes(name))throw new Error('esiste già un branch con questo nome.');
try{await lib.git.branch({...r,ref:name})}catch{throw new Error('nome non valido: usa lettere, numeri, - e /.')}
// Le modifiche non ancora salvate passano sul nuovo branch, come in Git.
await lib.git.writeRef({...r,ref:'HEAD',value:'refs/heads/'+name,symbolic:true,force:true});emit('git:changed')});

const checkout=name=>task(async r=>{await mustBeClean(r);if(!(await lib.git.listBranches({...r})).includes(name))throw new Error('il branch “'+name+'” non esiste.');
const files=await readFiles(r,await lib.git.resolveRef({...r,ref:'refs/heads/'+name}));
await lib.git.writeRef({...r,ref:'HEAD',value:'refs/heads/'+name,symbolic:true,force:true});setFiles(files,'Prima di passare a '+name);emit('git:changed')});

const deleteBranch=name=>task(async r=>{if(name===await branchName(r))throw new Error('non puoi eliminare il branch in uso.');
const oid=await lib.git.resolveRef({...r,ref:'refs/heads/'+name}),me=await head(r);
const merged=oid===me||await lib.git.isDescendent({...r,oid:me,ancestor:oid,depth:-1});
if(!merged)throw new Error('“'+name+'” contiene commit non ancora uniti: fai prima il merge.');
await lib.git.deleteBranch({...r,ref:name});emit('git:changed')});

// Unione a tre vie, riga per riga. Ritorna il testo e se ci sono conflitti.
function mergeText(base,ours,theirs,name){const lines=t=>t===''?[]:t.split(/(?<=\n)/),end=a=>{const s=a.join('');return s&&!s.endsWith('\n')?s+'\n':s};
let out='',conflict=false;for(const part of lib.diff3(lines(ours),lines(base),lines(theirs))){
if(part.ok){out+=part.ok.join('');continue}const{a,b}=part.conflict;
if(a.join('')===b.join('')){out+=a.join('');continue}
conflict=true;if(out&&!out.endsWith('\n'))out+='\n';out+='<<<<<<< attuale\n'+end(a)+'=======\n'+end(b)+'>>>>>>> '+name+'\n'}
return{text:out,conflict}}
const merge=name=>task(async r=>{await mustBeClean(r);if(name===await branchName(r))throw new Error('scegli un branch diverso da quello attuale.');
let theirs;try{theirs=await lib.git.resolveRef({...r,ref:'refs/heads/'+name})}catch{throw new Error('il branch “'+name+'” non esiste.')}
return mergeInto(r,theirs,name)});
async function mergeInto(r,theirs,name){const current=await branchName(r),ours=await head(r),[base]=await lib.git.findMergeBase({...r,oids:[ours,theirs]});
if(theirs===ours||base===theirs)return{result:'aggiornato'};
const T=await readFiles(r,theirs);
if(base===ours){await lib.git.writeRef({...r,ref:'refs/heads/'+current,value:theirs,force:true});setFiles(T,'Prima del merge di '+name);emit('git:changed');return{result:'avanti veloce'}}
const B=await readFiles(r,base),O=await readFiles(r,ours),out={},conflicts=[];
for(const n of new Set([...Object.keys(B),...Object.keys(O),...Object.keys(T)])){const b=B[n],o=O[n],t=T[n];let v;
if(o===t)v=o;else if(o===b)v=t;else if(t===b)v=o;else{const m=mergeText(b??'',o??'',t??'',name);v=m.text;if(m.conflict||o===undefined||t===undefined)conflicts.push(n)}
if(v!==undefined)out[n]=v}
// Controlla i nomi prima di toccare i file.
await writeTree(r,out);setFiles(out,'Prima del merge di '+name);
S.git.merging={oid:theirs,name,conflicts};persist();
if(!conflicts.length){await makeCommit(r,'Merge del branch '+name,[ours,theirs]);S.git.merging=null;persist();emit('git:commit','merge di '+name)}
emit('git:changed');return{result:conflicts.length?'conflitti':'unito',conflicts}}

const abortMerge=()=>task(async r=>{setFiles(await readFiles(r,await head(r)),'Prima di annullare il merge');S.git.merging=null;persist();emit('git:changed')});
// Riporta un file com'era nell'ultimo commit.
const discard=name=>task(async r=>{const old=await readFiles(r,await head(r)),files={...S.files};
if(Object.hasOwn(old,name))files[name]=old[name];else delete files[name];setFiles(files,'Prima di annullare '+name);emit('git:changed')});
const commitChanges=oid=>task(async r=>{const{commit:c}=await lib.git.readCommit({...r,oid});return changesBetween(await readFiles(r,c.parent[0]),await readFiles(r,oid))},{write:false});

// I file dell'ultimo commit, per i segni nella mini-mappa. Sola lettura: non blocca il cambio di progetto.
const headFiles=id=>{const p=queue.then(async()=>{await loadLib();if(id!==S.project.id||!S.git)return null;const r=repo(),h=await head(r);return h?readFiles(r,h):null});queue=p.catch(()=>{});return p};

// Per la copia di tutto: la cartella .git di un progetto, file per file.
// Con "quiet" (copie automatiche, sola lettura) non si blocca il cambio di progetto.
const inQueue=(work,quiet)=>{if(!quiet)working++;const p=queue.then(async()=>{await loadLib();return work()}).finally(()=>{if(!quiet)working--});queue=p.catch(()=>{});return p};
const fsOf=(id,wipe)=>{if(wipe||!repos.has(id))repos.set(id,new lib.FS(dbName(id),{wipe:!!wipe}));return repos.get(id)};
const toText=bytes=>{let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s)};
const dumpRepo=(id,quiet)=>inQueue(async()=>{const fs=fsOf(id).promises,out={};
const walk=async dir=>{for(const name of await fs.readdir(dir)){const path=dir+'/'+name;if((await fs.stat(path)).isDirectory())await walk(path);else out[path.slice('/repo/.git/'.length)]=toText(await fs.readFile(path))}};
await walk('/repo/.git');return out},quiet);
const restoreRepo=(id,files)=>inQueue(async()=>{const all=Object.entries(files);if(!Object.hasOwn(files,'HEAD'))throw new Error('cronologia incompleta');
for(const[path]of all)if(!/^[\w.@+-]+(\/[\w.@+-]+)*$/.test(path)&&!/^refs\/(heads|remotes|tags)\//.test(path)||path.split('/').some(x=>x==='..'||x==='.'||!x))throw new Error('percorso non valido');
const fs=fsOf(id,true).promises,made=new Set();
const mkdir=async d=>{if(made.has(d))return;await fs.mkdir(d).catch(()=>{});made.add(d)};
await mkdir('/repo');await mkdir('/repo/.git');
for(const[path,data]of all){const parts=path.split('/');let dir='/repo/.git';for(const x of parts.slice(0,-1)){dir+='/'+x;await mkdir(dir)}
await fs.writeFile('/repo/.git/'+path,Uint8Array.from(atob(data),c=>c.charCodeAt(0)))}
await fs.flush()});

// Per il collegamento con GitHub.
const internals=()=>({git:lib.git,head,branchName,readFiles,writeTree,mustBeClean,mergeInto});

export {headFiles,dumpRepo,restoreRepo,task,internals,init,status,stage,commit,createBranch,checkout,deleteBranch,merge,abortMerge,discard,commitChanges,changesBetween,gitBusy,forget};
