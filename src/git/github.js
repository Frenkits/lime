// GitHub tramite la sua API ufficiale, direttamente dal browser: nessun server in mezzo.
// Il token sta con le altre chiavi (memoria della sessione, o cifrato se lo chiedi) e va solo a api.github.com.
import {S,persist} from '../core/state.js';
import {emit} from '../core/event-bus.js';
import {setKey,getKey,redact} from '../ai/security/credentials.js';
import {task,internals,init} from './repo.js';
const API='https://api.github.com';
const hasToken=()=>!!getKey('github',API);
const account=()=>hasToken()?S.github:null;
async function api(path,{method='GET',body,ok404,token=getKey('github',API)}={}){if(!token)throw new Error('collega prima il tuo account GitHub.');let res;
try{res=await fetch(API+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)})}
catch{throw new Error('GitHub non raggiungibile: controlla la connessione.')}
if(res.status===404&&ok404)return null;
if(!res.ok){let m='';try{const j=await res.json();m=[j.message,...(j.errors||[]).map(e=>e.message||e.code)].filter(Boolean).join('. ')}catch{}
if(res.status===401)throw new Error('il token non è valido o è scaduto: collega di nuovo GitHub.');
if(res.headers.get('x-ratelimit-remaining')==='0')throw new Error('GitHub ha raggiunto il limite di richieste: riprova più tardi.');
if(res.status===403||res.status===404)throw new Error('GitHub ha rifiutato ('+res.status+'): il repository esiste ancora? Il token ha il permesso “repo” (e “workflow” per i file in .github/workflows)? '+redact(m));
throw new Error('GitHub: '+redact(m||'errore '+res.status))}
return res.status===204?null:res.json()}
async function connect(token){token=token.trim();if(!token)throw new Error('incolla il token.');
const u=await api('/user',{token});setKey('github',token,API);S.github={login:u.login,id:u.id};
if(!S.gitUser?.email)S.gitUser={name:S.gitUser?.name||u.name||u.login,email:u.id+'+'+u.login+'@users.noreply.github.com'};persist();emit('git:changed');return u.login}
function disconnect(){setKey('github','',API);S.github=null;persist();emit('git:changed')}
// GitHub accetta lettere, numeri, punto, trattino e trattino basso: il resto diventa "-".
const cleanName=n=>String(n).trim().replace(/[^A-Za-z0-9._-]+/g,'-').replace(/\.git$/i,'');
const validName=n=>!!n&&n!=='.'&&n!=='..'&&n.length<=100;
async function available(name){if(!account())throw new Error('collega prima il tuo account GitHub.');return await api('/repos/'+S.github.login+'/'+encodeURIComponent(name),{ok404:true})===null}
const path=(R,rest)=>'/repos/'+encodeURIComponent(R.owner)+'/'+encodeURIComponent(R.repo)+rest;
const ref=branch=>branch.split('/').map(encodeURIComponent).join('/');
async function createRepo({name,isPrivate=true,description=''}){name=cleanName(name);if(!validName(name))throw new Error('nome non valido.');
if(!await available(name))throw new Error('hai già un repository chiamato “'+name+'”.');
if(!S.git)await init();
return task(async()=>{if(S.git.remote)throw new Error('questo progetto è già collegato a un repository.');
// auto_init serve perché l'API di GitHub non scrive in un repository completamente vuoto.
const repo=await api('/user/repos',{method:'POST',body:{name,private:isPrivate,description,auto_init:true}});
S.git.remote={owner:repo.owner.login,repo:repo.name,url:repo.html_url,private:repo.private,initial:'',map:{}};persist();
const first=await api(path(S.git.remote,'/git/ref/heads/'+ref(repo.default_branch)),{ok404:true});S.git.remote.initial=first?.object.sha||'';persist();emit('git:changed');return S.git.remote})}
const needRemote=()=>{const R=S.git.remote;if(!R)throw new Error('questo progetto non è collegato a GitHub.');return R};
const inverse=R=>new Map(Object.entries(R.map).map(([l,r])=>[r,l]));
const isoDate=a=>{const off=-a.timezoneOffset,p=n=>String(Math.floor(n)).padStart(2,'0');return new Date((a.timestamp+off*60)*1000).toISOString().slice(0,19)+(off<0?'-':'+')+p(Math.abs(off)/60)+':'+p(Math.abs(off)%60)};
const person=a=>({name:a.name,email:a.email,date:isoDate(a)});
const push=()=>task(async r=>{const R=needRemote(),{git,head,branchName,readFiles}=internals(),oid=await head(r),branch=await branchName(r);
if(!oid)throw new Error('fai prima un commit.');
if(S.git.merging)throw new Error('completa o annulla prima il merge.');
const remote=await api(path(R,'/git/ref/heads/'+ref(branch)),{ok404:true}),sha=remote?.object.sha;
if(sha&&sha===R.map[oid])return{sent:0,branch};
// Mai sovrascrivere commit altrui. Unica eccezione: il commit automatico creato insieme al repository.
if(sha&&sha!==R.initial){const local=inverse(R).get(sha);if(!local||!(local===oid||await git.isDescendent({...r,oid,ancestor:local,depth:-1})))throw new Error('su GitHub ci sono commit che qui non hai: premi Pull, poi di nuovo Push.')}
const order=[],seen=new Set();const visit=async o=>{if(R.map[o]||seen.has(o))return;seen.add(o);const{commit}=await git.readCommit({...r,oid:o});for(const p of commit.parent)await visit(p);order.push({oid:o,commit})};await visit(oid);
for(const{oid:o,commit:c}of order){const files=Object.entries(await readFiles(r,o));if(!files.length)throw new Error('un commit senza file non si può inviare a GitHub.');
const tree=await api(path(R,'/git/trees'),{method:'POST',body:{tree:files.map(([p,content])=>({path:p,mode:'100644',type:'blob',content}))}});
const made=await api(path(R,'/git/commits'),{method:'POST',body:{message:c.message,tree:tree.sha,parents:c.parent.map(p=>R.map[p]),author:person(c.author),committer:person(c.committer)}});
R.map[o]=made.sha;persist()}
if(!remote)await api(path(R,'/git/refs'),{method:'POST',body:{ref:'refs/heads/'+branch,sha:R.map[oid]}});
else await api(path(R,'/git/refs/heads/'+ref(branch)),{method:'PATCH',body:{sha:R.map[oid],force:sha===R.initial}});
emit('git:pushed',R.owner+'/'+R.repo);emit('git:changed');return{sent:order.length,branch}});
// Scarica i commit mancanti, li ricrea nel repository locale e li unisce.
const pull=()=>task(async r=>{const R=needRemote(),{git,head,branchName,writeTree,mustBeClean,mergeInto}=internals();await mustBeClean(r);
const branch=await branchName(r),remote=await api(path(R,'/git/ref/heads/'+ref(branch)),{ok404:true});
if(!remote)throw new Error('il branch “'+branch+'” non è ancora su GitHub: fai Push.');
const sha=remote.object.sha;if(sha===R.initial)return{result:'aggiornato'};
const known=inverse(R);let count=0;
const fetchCommit=async id=>{if(known.has(id))return known.get(id);if(++count>100)throw new Error('troppi commit nuovi da scaricare (più di 100).');
const c=await api(path(R,'/git/commits/'+id)),parents=[];for(const p of c.parents)parents.push(await fetchCommit(p.sha));
const tree=await api(path(R,'/git/trees/'+c.tree.sha+'?recursive=1'));if(tree.truncated)throw new Error('repository troppo grande per LIME.');
const files={};for(const e of tree.tree){if(e.type==='tree')continue;if(e.type!=='blob'||e.mode==='120000')throw new Error('il repository contiene collegamenti o sottomoduli, che LIME non gestisce.');
const blob=await api(path(R,'/git/blobs/'+e.sha)),bytes=Uint8Array.from(atob(blob.content.replace(/\s/g,'')),x=>x.charCodeAt(0));
if(bytes.includes(0))throw new Error('“'+e.path+'” non è un file di testo: LIME non può scaricarlo.');
try{files[e.path]=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}catch{throw new Error('“'+e.path+'” non è un file di testo: LIME non può scaricarlo.')}}
const who=a=>({name:a.name,email:a.email,timestamp:Math.floor(Date.parse(a.date)/1000),timezoneOffset:0});
const local=await git.writeCommit({...r,commit:{tree:await writeTree(r,files),parent:parents,author:who(c.author),committer:who(c.committer),message:c.message.endsWith('\n')?c.message:c.message+'\n'}});
R.map[local]=id;known.set(id,local);persist();return local};
const theirs=await fetchCommit(sha);if(theirs===await head(r))return{result:'aggiornato'};
return mergeInto(r,theirs,'origin/'+branch)});
const unlink=()=>task(async()=>{delete S.git.remote;persist();emit('git:changed')});
export {hasToken,account,connect,disconnect,cleanName,validName,available,createRepo,push,pull,unlink};
