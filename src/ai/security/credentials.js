// Le chiavi stanno in memoria e in sessionStorage (spariscono chiudendo l'app).
// Se richiesto, vengono salvate cifrate (AES-GCM) con una passphrase. Mai nello stato, negli export o nei log.
const SES='lime-session',VAULT='lime-vault';
const get=(s,k)=>{try{return window[s].getItem(k)}catch{return null}},set=(s,k,v)=>{try{v==null?window[s].removeItem(k):window[s].setItem(k,v);return true}catch{return false}};
let keys={};try{keys=JSON.parse(get('sessionStorage',SES))||{}}catch{}
// Nell'app desktop, se lo chiedi, restano protette dal portachiavi del sistema e tornano alla riapertura.
const vaultOs=typeof window!=='undefined'?window.limeDesktop?.secrets:null;
const system={available:false,on:false};
const flush=()=>{set('sessionStorage',SES,JSON.stringify(keys));if(system.on)vaultOs.save(JSON.stringify(keys)).catch(()=>{})};
async function restoreSystem(){if(!vaultOs)return false;const status=await vaultOs.status();system.available=status.available;if(!status.available||!status.saved)return false;
const text=await vaultOs.load();if(!text)return false;keys={...JSON.parse(text),...keys};system.on=true;flush();return true}
const restored=restoreSystem().catch(()=>false);
async function rememberSystem(){await vaultOs.save(JSON.stringify(keys));system.on=true}
// La chiave è legata all'indirizzo per cui è stata inserita: cambiando endpoint non viene inviata altrove.
const setKey=(id,key,endpoint)=>{if(key)keys[id]={key,origin:new URL(endpoint).origin};else delete keys[id];flush()};
const getKey=(id,endpoint)=>{const k=keys[id];try{return k&&k.origin===new URL(endpoint).origin?k.key:''}catch{return ''}};
const redact=m=>Object.values(keys).reduce((s,k)=>s.split(k.key).join('***'),String(m));
const b64=u=>{let s='';new Uint8Array(u).forEach(c=>s+=String.fromCharCode(c));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function derive(pass,salt){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function lockSave(pass){if(pass.length<8)throw new Error('La passphrase deve avere almeno 8 caratteri.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derive(pass,salt),new TextEncoder().encode(JSON.stringify(keys)));
if(!set('localStorage',VAULT,JSON.stringify({salt:b64(salt),iv:b64(iv),data:b64(data)})))throw new Error('Impossibile salvare in questo browser.')}
async function unlock(pass){const v=JSON.parse(get('localStorage',VAULT));let plain;
try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un(v.iv)},await derive(pass,un(v.salt)),un(v.data))}catch{throw new Error('Passphrase errata.')}
keys={...JSON.parse(new TextDecoder().decode(plain)),...keys};flush()}
const hasVault=()=>!!get('localStorage',VAULT),forget=()=>{system.on=false;vaultOs?.clear();keys={};flush();set('localStorage',VAULT,null)};
// Rimuove l'eventuale chiave in chiaro salvata da una versione precedente.
const old=get('localStorage','lime-key');if(old){setKey('anthropic',old,'https://api.anthropic.com');set('localStorage','lime-key',null)}
export {setKey,getKey,redact,lockSave,unlock,hasVault,forget,system,restored,rememberSystem};
