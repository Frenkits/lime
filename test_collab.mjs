// Il motore della collaborazione, con AI finte che si contraddicono, falliscono o rispondono male.
import assert from 'node:assert/strict';
import {collaborate,maxCalls,estimate} from './src/collab/engine.js';
const ok=(n,v)=>{console.log(n,!!v);assert.ok(v,n)};
const files={'a.js':'const x = 1;\n','segreto.js':'non inviato\n'},seen={'a.js':files['a.js']};
const team=[{label:'uno',local:false},{label:'due',local:true,role:'revisore'},{label:'tre',local:true}];
function run(behave,opts={}){const calls=[],events=[];let running=0,peakLocal=0;
const call=async(m,system,prompt,phase)=>{calls.push({id:m.id,phase,system,prompt});if(m.local)peakLocal=Math.max(peakLocal,++running);
await new Promise(r=>setTimeout(r,5));try{const v=await behave(m,phase,prompt);return typeof v==='string'?v:JSON.stringify(v)}finally{if(m.local)running--}};
return collaborate({team,request:'cambia x',files,seen,call,on:e=>events.push(e),...opts}).then(r=>({r,calls,events,peakLocal}),e=>({e,calls,events,peakLocal}))}
const edit=v=>({name:'a.js',find:'const x = 1;',replace:'const x = '+v+';'});
const normal=(m,phase)=>phase==='Proposta'?{note:'idea di '+m.id,edits:[edit(m.id.slice(1))]}:phase.startsWith('Giro')?{critique:[{to:m.id==='P1'?'P2':'P1',text:'critica di '+m.id}],agree:false,note:'rivista '+m.id}:phase==='Controllo'?{ok:true}:{note:'risposta unica',edits:[edit(9)],dissent:[]};

let t=await run(normal);
ok('una sola risposta e una sola modifica',t.r.answer==='risposta unica'&&t.r.files.length===1&&t.r.files[0].content==='const x = 9;\n'&&!t.r.dissent.length);
ok('le prime proposte non vedono quelle degli altri',t.calls.filter(c=>c.phase==='Proposta').every(c=>!c.prompt.includes('idea di')));
ok('nel giro ognuno vede le proposte altrui',t.calls.find(c=>c.phase==='Giro 1'&&c.id==='P1').prompt.includes('idea di P2'));
ok('le critiche dicono a chi rispondono',t.events.some(e=>e.phase==='Critica'&&e.member.id==='P2'&&e.to==='P1'));
ok('i modelli locali lavorano uno alla volta',t.peakLocal===1);
ok('nessuna correzione se nessuno obietta: 9 chiamate su 10 possibili',t.calls.length===9&&maxCalls(3,1)===10);
ok('il ruolo arriva al modello',t.calls.find(c=>c.id==='P2').system.includes('revisore'));
ok('ciò che non è stato scelto non viene inviato',t.calls.every(c=>!c.prompt.includes('non inviato')));

t=await run((m,p)=>p==='Controllo'&&m.id==='P2'?{ok:false,objections:'manca il caso zero'}:normal(m,p),{rounds:3});
ok('disaccordo: corregge e lo scrive',t.calls.some(c=>c.phase==='Correzione'&&c.prompt.includes('manca il caso zero'))&&t.r.dissent.some(d=>d.who==='P2'&&d.why.includes('non ha ricontrollato')));
ok('mai oltre il massimo dichiarato',t.calls.length===maxCalls(3,3)&&maxCalls(3,3)===16);
t=await run((m,p)=>p.startsWith('Giro')?{agree:true,note:'uguali'}:normal(m,p),{rounds:3});
ok('se sono d’accordo si fermano prima',!t.calls.some(c=>c.phase==='Giro 2'));

t=await run((m,p)=>{if(m.id==='P3')throw new Error('modello non trovato.');return normal(m,p)});
ok('chi non risponde esce, gli altri continuano',t.r.answer==='risposta unica'&&t.r.present.join()==='P1,P2'&&t.events.some(e=>e.type==='error'&&e.text.includes('Non viene sostituito'))&&t.calls.filter(c=>c.id==='P3').length===1);
t=await run((m,p)=>{if(m.id!=='P1')throw new Error('giù');return normal(m,p)});
ok('con meno di due si ferma',/meno di due/.test(t.e.message));
let asked=null;
t=await run((m,p)=>{if(m.id==='P1'&&p!=='Proposta')throw new Error('giù');return normal(m,p)},{control:{askCoordinator:async a=>{asked=a.map(m=>m.id);return a[1]}}});
ok('coordinatore caduto: chiede chi lo sostituisce',asked.join()==='P2,P3'&&t.r.coordinator.id==='P3');
t=await run((m,p)=>{if(m.id==='P1'&&p!=='Proposta')throw new Error('giù');return normal(m,p)},{control:{askCoordinator:async()=>null}});
ok('senza una scelta non ne inventa uno',/senza coordinatore/.test(t.e.message));

t=await run((m,p)=>m.id==='P3'?'testo libero, niente JSON':normal(m,p));
ok('risposta fuori formato: non modifica file e lo dice',t.r.files[0].content==='const x = 9;\n'&&t.events.some(e=>e.type==='info'&&e.text.includes('P3 non ha rispettato'))&&t.r.dissent.some(d=>d.who==='P3'));
t=await run((m,p)=>p==='Sintesi'?{note:'n',edits:[{name:'a.js',find:'non esiste',replace:'y'}],files:[{name:'segreto.js',content:'rubato'}]}:p==='Correzione'?{note:'n2',files:[{name:'a.js',content:'const x = 7;\n'},{name:'segreto.js',content:'rubato'}]}:normal(m,p));
ok('modifica che non combacia: chiede il file intero',t.r.files.map(f=>f.name+f.content).join()==='a.jsconst x = 7;\n');
ok('un file non letto non si può sovrascrivere',t.r.failed.includes('segreto.js'));

let now=false,stop=false;
t=await run((m,p)=>{if(p==='Proposta')now=true;return normal(m,p)},{rounds:3,control:{finishNow:()=>now}});
ok('“concludi ora” salta giri e controlli',t.calls.length===4&&!t.r.checked);
t=await run((m,p)=>{stop=true;return normal(m,p)},{control:{aborted:()=>stop}});
ok('“ferma” interrompe tutto',t.e.cancelled&&!t.calls.some(c=>c.phase.startsWith('Giro')));
let note=['usa 5'];
t=await run(normal,{control:{takeNotes:()=>note.splice(0)}});
ok('il messaggio dell’utente arriva ai partecipanti',t.calls.filter(c=>c.phase.startsWith('Giro')).every(c=>c.prompt.includes('usa 5')));
t=await run((m,p,prompt)=>normal(m,p),{history:[{q:'prima domanda',a:'prima risposta'}]});
ok('ricorda il discorso precedente',t.calls[0].prompt.includes('prima risposta'));
ok('la stima conta di più il coordinatore',estimate(3,1,1000,500,0)[0]>estimate(3,1,1000,500,0)[1]);
