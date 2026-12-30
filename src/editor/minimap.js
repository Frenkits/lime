// La mini-mappa dell'editor (quella con il codice in piccolo): grandezza, comandi e segni colorati.
// Il testo selezionato lo segna Monaco da sé. Errori e avvisi da sé occupano solo il carattere sbagliato
// (un pixel): qui si segna tutta la riga. In più: le ricerche di LIME e le righe nuove o cambiate rispetto all'ultimo commit.
import {S,persist,ui} from '../core/state.js';
import {$,el} from '../ui/components.js';
import {on,side} from '../core/event-bus.js';
import {diff} from '../ai/diff-manager.js';
import {headFiles} from '../git/repo.js';
const SIZES={s:{maxColumn:60,scale:1},m:{maxColumn:100,scale:1},l:{maxColumn:90,scale:2}},NAMES={s:'piccola',m:'media',l:'grande'};
const MANY=50,NARROW=560,COLORS={added:'#80D923',changed:'#5fd4ff',search:'#d59bff'};
let monaco=null,editor=null,bar=null,sizeB=null,hideB=null,marks=null,found=null,issues=null,narrow=false,query='',head=null,timer=0,seq=0;
const size=()=>SIZES[S.set.miniSize]?S.set.miniSize:'m';
// Accesa di serie: resta spenta solo se l'hai spenta tu.
const wanted=()=>S.set.minimap!==false;
const miniColors=a=>({'minimap.background':'#0b0e0c','minimap.errorHighlight':'#ff7b72','minimap.warningHighlight':'#ffb454','minimap.selectionHighlight':'#F1F5EF','minimap.findMatchHighlight':COLORS.search,
'minimapSlider.background':a+'30','minimapSlider.hoverBackground':a+'45','minimapSlider.activeBackground':a+'5c'});
// Gli errori per ultimi: sulla stessa riga vincono sugli avvisi.
function problems(model){return monaco.editor.getModelMarkers({resource:model.uri}).filter(x=>x.severity>=monaco.MarkerSeverity.Warning).sort((a,b)=>a.severity-b.severity)
.map(x=>mark(x.startLineNumber,x.severity===monaco.MarkerSeverity.Error?'#ff7b72':'#ffb454',monaco.editor.MinimapPosition.Inline))}
const miniOptions=()=>({enabled:wanted()&&!narrow,renderCharacters:!S.set.miniBlocks,showSlider:'always',...SIZES[size()]});
function controls(){const shown=wanted();bar.hidden=narrow;bar.classList.toggle('off',!shown);
sizeB.hidden=!shown;sizeB.title=sizeB.ariaLabel='Grandezza della mini-mappa del codice: '+NAMES[size()]+' (premi per cambiare)';
hideB.textContent=shown?'×':'▣ Mini-mappa';hideB.title=hideB.ariaLabel=(shown?'Nascondi':'Mostra')+' la mini-mappa del codice'}
function apply(){editor.updateOptions({minimap:miniOptions()});controls();later(0)}
// Le righe nuove o cambiate, confrontando il testo attuale con quello dell'ultimo commit.
// In un blocco di differenze le righe tolte e aggiunte arrivano in qualsiasi ordine:
// tante aggiunte quante tolte sono "cambiate", quelle in più sono "nuove".
function changedLines(before,after){const out=[];let line=0,removed=0,added=[];
const flush=()=>{added.forEach((l,i)=>out.push([l,i<removed?'changed':'added']));added=[];removed=0};
for(const[s]of diff(before,after)){if(s==='-'){removed++;continue}line++;if(s==='+')added.push(line);else flush()}
flush();return out}
const mark=(line,color,position)=>({range:new monaco.Range(line,1,line,1),options:{isWholeLine:true,minimap:{color,position}}});
async function paint(){const n=++seq,model=editor.getModel();
if(!model||!wanted()||narrow){clear();return}
issues.set(problems(model));
const q=ui.view==='Cerca'?query.toLowerCase():'';
// Con molti risultati, righe colorate per intero coprirebbero il codice: resta solo la striscia sul bordo.
const hits=q?model.getLinesContent().flatMap((t,i)=>t.toLowerCase().includes(q)?[i+1]:[]):[],many=hits.length>MANY||hits.length>Math.max(8,model.getLineCount()*.3),where=monaco.editor.MinimapPosition[many?'Gutter':'Inline'];
found.set(hits.map(l=>mark(l,COLORS.search,where)));
if(!S.git)return marks.clear();
const id=S.project.id,name=S.active;
try{if(head?.id!==id){const files=await headFiles(id);head={id,files}}}catch{head=null;return marks.clear()}
if(n!==seq||id!==S.project.id||editor.getModel()!==model||!head)return;
if(!head.files)return marks.clear();
const before=Object.hasOwn(head.files,name)?head.files[name]:null,after=model.getValue(),last=model.getLineCount();
const lines=before===null?Array.from({length:last},(_,i)=>[i+1,'added']):before===after?[]:changedLines(before,after);
// Una striscia sul bordo, più un velo sulla riga: la sola striscia è larga due pixel.
marks.set(lines.filter(([l])=>l<=last).flatMap(([l,kind])=>[mark(l,COLORS[kind],monaco.editor.MinimapPosition.Gutter),mark(l,COLORS[kind]+'55',monaco.editor.MinimapPosition.Inline)]))}
// Dopo una breve pausa, così scrivere in un file grande resta veloce.
function later(ms=400){if(!editor)return;clearTimeout(timer);timer=setTimeout(paint,ms)}
const clear=()=>{marks?.clear();found?.clear();issues?.clear()};
function setupMinimap(m,e){monaco=m;editor=e;marks=e.createDecorationsCollection();issues=e.createDecorationsCollection();found=e.createDecorationsCollection();
sizeB=el('button','⤢',()=>{S.set.miniSize={s:'m',m:'l',l:'s'}[size()];persist();apply()});
hideB=el('button','',()=>{S.set.minimap=!wanted();persist();apply();if(ui.view==='Stile')side()});
bar=el('div','',null,'edmini');bar.append(sizeB,hideB);$('ed').append(bar);
// Se manca spazio si nasconde da sola, senza cambiare la scelta.
new ResizeObserver(([x])=>{const w=x.contentRect.width;if(!w)return;const now=w<NARROW;if(now!==narrow){narrow=now;apply()}else controls()}).observe($('mon'));
editor.onDidChangeModel(()=>{clear();later(0)});monaco.editor.onDidChangeMarkers(()=>later(150));editor.onDidChangeModelContent(()=>later());controls();later(0)}
on('search:changed',q=>{query=q;later(150)});
on('side',()=>later(150));
on('git:changed',()=>{head=null;later(0)});
on('project:switched',()=>{head=null;clear()});
export {setupMinimap,miniOptions,miniColors};
