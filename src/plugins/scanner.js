// Analisi di un plugin senza eseguirlo. Legge il testo: può sbagliare, e un codice furbo può sfuggirle.
// Per questo non dice mai "sicuro": la protezione vera è l'isolamento in cui il plugin gira.
import {parse,PERMISSIONS} from './manifest.js';
import {KEY} from '../ai/security/key-pattern.js';
const HEAD=/^\s*\/\*\s*lime-plugin\s*\{[\s\S]*?\}\s*\*\//;
// [controllo superato, problema trovato, ricerca]
const PROBLEMS=[
['Nessun tentativo visibile di usare internet','Prova a usare internet (nel recinto è bloccato)',/\b(fetch|importScripts)\s*\(|\b(XMLHttpRequest|WebSocket|EventSource|RTCPeerConnection)\b|\.sendBeacon\s*\(/],
['Non esegue altro codice creato al momento','Esegue codice creato al momento (eval, Function o import)',/\beval\s*\(|\bFunction\s*\(|\bimport\s*\(/],
['Nessun tentativo visibile di uscire dal recinto','Prova a raggiungere parti di LIME o del computer che non gli spettano',/\b(window|document|parent|top)\s*\.[a-zA-Z_]|\b(postMessage|indexedDB|localStorage|sessionStorage|limeDesktop|__proto__)\b|\bconstructor\s*\.\s*constructor\b/],
['Nessuna chiave o token scritto nel codice','Contiene quella che sembra una chiave o un token',KEY],
['Codice leggibile','Ha parti rese difficili da leggere',/[^\n]{2000,}|[A-Za-z0-9+/]{200,}|(\\x[0-9a-fA-F]{2}[^\n]{0,8}){12,}|(\\u[0-9a-fA-F]{4}[^\n]{0,8}){12,}|\b(atob|fromCharCode)\s*\(/]];
const USES={'files:read':/\blime\s*\.\s*(files\s*\.\s*(read|list)|editor)\b/,'files:write':/\blime\s*\.\s*files\s*\.\s*write\b/,ai:/\blime\s*\.\s*ai\b/,terminal:/\blime\s*\.\s*terminal\b/,clipboard:/\blime\s*\.\s*clipboard\b/,info:/\blime\s*\.\s*env\b/,'git:read':/\blime\s*\.\s*git\b/};
const short=p=>PERMISSIONS[p].split(' (')[0];
// Le righe che sono solo un commento non si eseguono: non contano (le chiavi scritte lì invece sì).
const clean=code=>code.replace(HEAD,m=>m.replace(/[^\n]/g,'')).replace(/^[ \t]*\/\/.*$/gm,'');
const found=code=>PROBLEMS.filter(([,,re])=>re.test(re===KEY?code.replace(HEAD,''):clean(code)));
const lineOf=(code,re)=>{const text=re===KEY?code.replace(HEAD,m=>m.replace(/[^\n]/g,'')):clean(code),m=text.match(re);return m?text.slice(0,m.index).split('\n').length:0};
// check = {integrity,signed,signer}: ciò che ha detto il pacchetto. before = il plugin installato che verrebbe sostituito.
function scan(code,{check,before,origin='file',missing=[],installed=false}={}){const m=parse(code),r={passed:[],problems:[],warnings:[],sensitive:[],advice:[],changes:[]};
r.passed.push('Intestazione valida, compatibile con le funzioni di LIME versione 1');
// Di un plugin già installato si analizza il codice: pacchetto e firma sono stati controllati quando è entrato.
if(!installed){if(check?.integrity)r.passed.push('Impronta del pacchetto verificata: il contenuto non è cambiato');else r.warnings.push('Non è un pacchetto: non c’è un’impronta con cui confrontare il codice');
if(check?.signer)r.passed.push('Firma digitale valida (chiave '+check.signer.slice(0,16)+'). Dice quale chiave ha firmato, non chi è la persona');else r.warnings.push('Nessuna firma digitale')}
r.warnings.push('Provenienza: '+(origin==='catalog'?'catalogo incluso in LIME':'file scelto da te')+'. Autore '+(m.author?'dichiarato: '+m.author+' (non verificato)':'non dichiarato'));
const bad=found(code);for(const p of PROBLEMS){const[good,text,re]=p;bad.includes(p)?r.problems.push(text+' — riga '+lineOf(code,re)):r.passed.push(good)}
const body=code.replace(HEAD,''),urls=[...new Set(body.match(/\bhttps?:\/\/[^\s'"`)]+/g)||[])].slice(0,3);if(urls.length)r.warnings.push('Contiene indirizzi internet: '+urls.join(', '));
for(const[p,re]of Object.entries(USES)){const uses=re.test(body),asks=m.permissions.includes(p);
if(uses&&!asks)r.warnings.push('Sembra voler '+short(p)+' senza chiedere il permesso: quella parte non funzionerà');
if(asks&&!uses)r.warnings.push('Chiede di '+short(p)+' ma non si vede dove lo usa')}
if(m.permissions.includes('ai')&&m.permissions.includes('files:read'))r.sensitive.push('Legge i file e usa l’AI: il loro contenuto può andare al modello, e uscire dal PC se è un provider online');
else if(m.permissions.includes('ai'))r.sensitive.push('Usa il modello AI: può avere un costo');
if(m.permissions.includes('files:write'))r.sensitive.push('Può proporre modifiche ai file (le approvi tu)');
if(m.permissions.includes('terminal'))r.sensitive.push('Propone comandi veri per il tuo computer: un comando può cancellare file o usare internet'+(m.permissions.includes('files:read')?', e portare fuori il contenuto dei file':'')+'. Leggilo prima di eseguirlo');
if(m.permissions.includes('clipboard'))r.sensitive.push('Cambia ciò che hai negli appunti: controlla prima di incollare, soprattutto in un terminale');
if(m.permissions.includes('git:read'))r.sensitive.push('Vede la cronologia di Git, compresi i nomi degli autori');
if(missing.length)r.warnings.push('Mancano i plugin richiesti: '+missing.join(', '));else if(m.requires.length)r.passed.push('Dipendenze presenti');
if(before){const old=parse(before.code),added=m.permissions.filter(p=>!old.permissions.includes(p)),was=found(before.code);
if(added.length)r.changes.push('Chiede permessi nuovi: '+added.map(short).join(', '));
for(const p of bad)if(!was.includes(p))r.changes.push('Novità sospetta: '+p[1].toLowerCase());
if((old.author||'')!==m.author)r.changes.push('L’autore dichiarato è cambiato');
if((before.signer||'')!==(check?.signer||''))r.changes.push(before.signer?(check?.signer?'È firmato con una chiave diversa':'Quello di prima era firmato, questo no'):'Ora è firmato, prima no')}
if(bad.length)r.advice.push('Leggi le righe indicate. Se non sai perché il plugin lo fa, non installarlo.');
if(r.sensitive.length)r.advice.push('Per i permessi delicati scegli “Chiedi ogni volta”.');
if(!installed&&!check?.signer&&origin!=='catalog')r.advice.push('Installa solo plugin di cui conosci la provenienza.');
r.suspicious=bad.length>0;return r}
const SECTIONS=[['changes','Cosa è cambiato nei rischi'],['problems','Problemi rilevati'],['warnings','Avvisi'],['sensitive','Permessi delicati'],['passed','Controlli superati'],['advice','Consigli']];
export {scan,SECTIONS};
