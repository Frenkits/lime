// Il pacchetto .limeplugin: codice, impronta SHA-256 e, se vuoi, firma. La chiave privata non si può estrarre.
import {parse} from './manifest.js';
const EC={name:'ECDSA',namedCurve:'P-256'},HASH={name:'ECDSA',hash:'SHA-256'};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const bytes=h=>Uint8Array.from(h.match(/../g)||[],x=>parseInt(x,16));
const sha=async data=>hex(await crypto.subtle.digest('SHA-256',typeof data==='string'?new TextEncoder().encode(data):data));
const signedText=hash=>new TextEncoder().encode('lime-plugin-v1\n'+hash);
const HEX=/^(?:[0-9a-f]{2})+$/;
function store(mode,work){return new Promise((ok,no)=>{const r=indexedDB.open('lime-sign',1);r.onupgradeneeded=()=>r.result.createObjectStore('keys');r.onerror=()=>no(r.error);
r.onsuccess=()=>{const db=r.result,tx=db.transaction('keys',mode),q=work(tx.objectStore('keys'));tx.oncomplete=()=>{db.close();ok(q.result)};tx.onerror=tx.onabort=()=>{db.close();no(tx.error)}}})}
const saved=()=>store('readonly',s=>s.get('mine'));
async function ownKey(){let k=await saved();if(k)return k;k=await crypto.subtle.generateKey(EC,false,['sign','verify']);
// Se due finestre la creano insieme, vale la prima salvata.
try{await store('readwrite',s=>s.add(k,'mine'))}catch{return saved()}return k}
const publicHex=async k=>hex(await crypto.subtle.exportKey('raw',k.publicKey));
const fingerprint=publicKey=>sha(bytes(publicKey));
const myFingerprint=async()=>{const k=await saved();return k?fingerprint(await publicHex(k)):''};
async function build(code,{sign=false}={}){const m=parse(code),hash=await sha(code),out={limePlugin:1,name:m.name,version:m.version,hash,code};
if(sign){const k=await ownKey();out.publicKey=await publicHex(k);out.signature=hex(await crypto.subtle.sign(HASH,k.privateKey,signedText(hash)))}
return JSON.stringify(out,null,1)}
// Un pacchetto alterato o con la firma sbagliata non si apre.
async function open(text){if(text.length>400000)throw new Error('pacchetto troppo grande.');let p;try{p=JSON.parse(text)}catch{throw new Error('il pacchetto è rovinato.')}
if(p?.limePlugin!==1||typeof p.code!=='string'||typeof p.hash!=='string')throw new Error('non è un pacchetto plugin di LIME.');
if(await sha(p.code)!==p.hash)throw new Error('l’impronta non corrisponde: il codice è stato cambiato dopo la creazione del pacchetto.');
let signer='';
if(p.signature!==undefined||p.publicKey!==undefined){const wrong=new Error('la firma non è valida.');
if(![p.signature,p.publicKey].every(v=>typeof v==='string'&&v.length<400&&HEX.test(v)))throw wrong;
let good=false;try{const key=await crypto.subtle.importKey('raw',bytes(p.publicKey),EC,false,['verify']);good=await crypto.subtle.verify(HASH,key,bytes(p.signature),signedText(p.hash))}catch{}
if(!good)throw wrong;signer=await fingerprint(p.publicKey)}
return{code:p.code,check:{integrity:true,signer}}}
const isPackage=text=>text.trimStart().startsWith('{');
export {build,open,isPackage,myFingerprint};
