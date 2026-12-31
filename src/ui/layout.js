import {S,ui,out,persist} from '../core/state.js';
import {$,el} from './components.js';
import {emit,bottom} from '../core/event-bus.js';
let seen='';
function drawPanel(){
// Se arriva qualcosa di nuovo (output, scheda, anteprima) il pannello chiuso si riapre da solo.
const now=ui.tab+Object.values(out).map(v=>Array.isArray(v)?v.length+':'+v.at(-1):'').join()+(out.frame?.srcdoc||'').length;
if(seen&&now!==seen&&S.set.noBot){S.set.noBot=false;persist()}seen=now;
const HELP={Console:'Messaggi dei programmi avviati',Terminale:'Sandbox: comandi sui file del progetto',Locale:'Comandi veri sul computer (app desktop)',Problemi:'Errori trovati',Anteprima:'La pagina in esecuzione','Attività AI':'Richieste e proposte dell’AI',Debug:'Esegui Python passo passo',Collaborazione:'Più AI che lavorano insieme'};
const fold=el('button',S.set.noBot?'▴':'▾',()=>{S.set.noBot=!S.set.noBot;persist();bottom()},'fold');fold.ariaLabel=S.set.noBot?'Apri il pannello':'Chiudi il pannello';fold.title=fold.ariaLabel;
$('bot').classList.toggle('closed',!!S.set.noBot);
// Le schede scorrono in un loro spazio: la freccia non ne copre nessuna.
let list=$('blist');if(!list){list=el('div','');list.id='blist';$('btabs').replaceChildren(list)}
list.replaceChildren(...['Console','Terminale','Locale','Problemi','Debug','Anteprima','Attività AI','Collaborazione'].map(t=>el('button',t,()=>{ui.tab=t;S.set.noBot=false;persist();bottom()},t===ui.tab?'on':'')));
$('btabs').replaceChildren(list,fold);
for(const b of list.children)b.title||=HELP[b.textContent]||'';
const on=list.querySelector('.on'),a=on.getBoundingClientRect(),z=list.getBoundingClientRect();if(a.width&&a.left<z.left)list.scrollLeft-=z.left-a.left;else if(a.width&&a.right>z.right)list.scrollLeft+=a.right-z.right;
let host=$('prev');if(!host){host=el('div','');host.id='prev';host.style.cssText='height:160px;flex:none';$('bot').append(host)}
// Il riquadro di Python non si sposta: spostare un iframe lo fa ripartire.
if(out.frame&&!out.frame.limeStop&&out.frame.parentNode!==host)host.replaceChildren(out.frame);
host.style.cssText=ui.tab==='Anteprima'?'flex:3':'height:0;overflow:hidden';
$('cli').hidden=ui.tab!=='Terminale';const o=$('out');o.replaceChildren(...(out[ui.tab]||[]).map(m=>{const at=ui.tab==='Problemi'&&/^(.+?):(\d+) /.exec(m);
// Un errore con file e riga si apre con un clic.
if(!at||!Object.hasOwn(S.files,at[1]))return el('pre',m);const p=el('pre',m,()=>emit('goto',{name:at[1],line:+at[2]}),'goto');p.title='Vai a '+at[1]+', riga '+at[2];return p}));
emit('panel:extra',o);o.scrollTop=['Attività AI','Debug','Locale'].includes(ui.tab)?0:o.scrollHeight}

export {drawPanel};
