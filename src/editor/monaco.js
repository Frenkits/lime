// Monaco affianca l'editor semplice, che resta come riserva se Monaco non si carica.
import {S,persist,ui} from '../core/state.js';
import {$,el} from '../ui/components.js';
import {on,emit,bottom} from '../core/event-bus.js';
import {setupMinimap,miniOptions,miniColors} from './minimap.js';
let monaco=null,editor=null,shown='',syncing=false;
const models=new Map(),views=new Map();
const LANG={js:'javascript',mjs:'javascript',jsx:'javascript',ts:'typescript',tsx:'typescript',json:'json',html:'html',htm:'html',css:'css',scss:'scss',md:'markdown',py:'python',rs:'rust',go:'go',java:'java',c:'c',h:'c',cpp:'cpp',cs:'csharp',php:'php',rb:'ruby',sh:'shell',yml:'yaml',yaml:'yaml',xml:'xml',sql:'sql'};
const lang=n=>LANG[n.split('.').pop().toLowerCase()]||'plaintext';
const active=()=>!!editor;
function theme(){const a=/^#[0-9a-f]{6}$/i.test(S.set.accent)?S.set.accent:'#B7FF35';
monaco.editor.defineTheme('lime',{base:'vs-dark',inherit:true,rules:[{token:'keyword',foreground:a.slice(1)},{token:'string',foreground:'80D923'},{token:'comment',foreground:'777F78'},{token:'number',foreground:'e6d37a'}],
colors:{'editor.background':'#080A09','editor.foreground':'#F1F5EF','editorCursor.foreground':a,'editorLineNumber.foreground':'#777F78','editorLineNumber.activeForeground':a,'editor.selectionBackground':'#B7FF3533','editor.lineHighlightBackground':'#101411','editorWidget.background':'#101411','editorSuggestWidget.selectedBackground':'#232b25','focusBorder':'#80D923',...miniColors(a)}});
monaco.editor.setTheme('lime')}
function modelFor(n){let m=models.get(n);if(m)return m;
m=monaco.editor.createModel(S.files[n],lang(n),monaco.Uri.from({scheme:'file',path:'/'+n}));
m.updateOptions({tabSize:lang(n)==='python'?4:2,insertSpaces:true});
m.onDidChangeContent(()=>{if(syncing||!Object.hasOwn(S.files,n))return;S.files[n]=m.getValue();$('code').value=S.files[n];persist();emit('editor:changed',n)});
models.set(n,m);return m}
// Allinea Monaco ai file: schede, AI, snapshot, terminale e importazioni passano tutti da qui.
function syncEditor(){if(!editor)return;syncing=true;
for(const[n,m]of models)if(!Object.hasOwn(S.files,n)){m.dispose();models.delete(n)}
for(const n of Object.keys(S.files)){const m=modelFor(n);if(m.getValue()!==S.files[n]){m.pushStackElement();m.pushEditOperations([],[{range:m.getFullModelRange(),text:S.files[n]}],()=>null);m.pushStackElement()}}
const has=Object.hasOwn(S.files,S.active);
if(shown!==S.active||!has){if(shown)views.set(shown,editor.saveViewState());
editor.setModel(has?models.get(S.active):null);if(has&&views.get(S.active))editor.restoreViewState(views.get(S.active));shown=S.active}
theme();editor.updateOptions({fontSize:S.set.size,minimap:miniOptions(),wordWrap:S.set.wrap?'on':'off'});syncing=false}
function reveal(line,column,length){if(editor){const r={startLineNumber:line,startColumn:column,endLineNumber:line,endColumn:column+length};editor.setSelection(r);editor.revealRangeInCenter(r);editor.focus();return}
const at=$('code').value.split('\n').slice(0,line-1).join('\n').length+(line>1?1:0)+column-1;$('code').focus();$('code').setSelectionRange(at,at+length)}
const action=id=>()=>{if(!editor)return emit('notice','Funzione disponibile solo con Monaco.');editor.focus();editor.getAction(id)?.run()};
const load=(tag,attrs)=>new Promise((ok,no)=>{const e=Object.assign(document.createElement(tag),attrs);e.onload=ok;e.onerror=no;document.head.append(e)});
async function startMonaco({save,palette}){
// Non in claude.ai, né da file, né su schermi touch: lì l'editor semplice funziona meglio.
if(window.claude||!location.protocol.startsWith('http')||matchMedia('(pointer: coarse)').matches)return;
try{await Promise.all([load('link',{rel:'stylesheet',href:'monaco/main.css'}),load('script',{src:'monaco/main.js'})]);monaco=window.limeMonaco;
const js=monaco.languages.typescript.javascriptDefaults;
js.setCompilerOptions({allowJs:true,checkJs:true,allowNonTsExtensions:true,noImplicitAny:false,strict:false,target:monaco.languages.typescript.ScriptTarget.ES2020});
// Ignora avvisi fuorvianti per script che condividono lo stesso spazio globale.
js.setDiagnosticsOptions({diagnosticCodesToIgnore:[2339,2451,2300,7044,80001,80004,80005]});
js.setEagerModelSync(true);
// Suggerimenti per chi scrive plugin in LIME.
js.addExtraLib(`declare const lime:{command(nome:string,azione:()=>unknown):void;
files:{list():Promise<string[]>;read(nome:string):Promise<string>;write(nome:string,testo:string):Promise<boolean>};
editor:{active():Promise<{name:string,text:string}|null>};
ui:{log(messaggio:string):Promise<boolean>;notify(messaggio:string):Promise<boolean>;ask(domanda:string):Promise<string|null>};
ai:{ask(richiesta:string):Promise<string>};
storage:{get(chiave:string):Promise<any>;set(chiave:string,valore:any):Promise<boolean>}};`,'file:///lime-plugin.d.ts');
theme();editor=monaco.editor.create($('mon'),{model:null,automaticLayout:true,fontFamily:"'JetBrains Mono',monospace",scrollBeyondLastLine:false,fixedOverflowWidgets:true,ariaLabel:'Editor'});
const K=monaco.KeyMod.CtrlCmd;
editor.addCommand(K|monaco.KeyCode.KeyS,save);editor.addCommand(K|monaco.KeyCode.KeyK,palette);editor.addCommand(K|monaco.KeyMod.Shift|monaco.KeyCode.KeyP,palette);
monaco.editor.onDidChangeMarkers(()=>{if(ui.tab==='Problemi')bottom()});
setupMinimap(monaco,editor);$('mon').hidden=false;$('ed').classList.add('mon');syncEditor();document.fonts?.ready.then(()=>monaco.editor.remeasureFonts())}
catch{editor=null;emit('notice','Monaco non si è caricato: uso l’editor semplice.')}}
// Un altro progetto può avere file con gli stessi nomi: si riparte da modelli puliti (niente Annulla tra progetti).
on('project:switched',()=>{if(!editor)return;editor.setModel(null);for(const m of models.values())m.dispose();models.clear();views.clear();shown=''});
// Errori in tempo reale nel pannello Problemi.
on('panel:extra',o=>{if(ui.tab!=='Problemi'||!editor)return;
for(const x of monaco.editor.getModelMarkers({}).filter(x=>x.severity>=monaco.MarkerSeverity.Warning)){const n=x.resource.path.slice(1);if(!Object.hasOwn(S.files,n))continue;
o.append(el('pre',n+':'+x.startLineNumber+' '+x.message,()=>{S.active=n;if(!S.open.includes(n))S.open.push(n);emit('render');reveal(x.startLineNumber,x.startColumn,1)}))}});
// Segna nell'editor gli errori trovati da LIME (per Python).
function mark(n,list){const m=models.get(n);if(!monaco||!m)return;monaco.editor.setModelMarkers(m,'lime',list.map(e=>{const line=Math.min(m.getLineCount(),Math.max(1,e.line)),col=Math.max(1,Math.min(m.getLineMaxColumn(line)-1,e.column));return{severity:monaco.MarkerSeverity.Error,message:e.message,startLineNumber:line,startColumn:col,endLineNumber:line,endColumn:m.getLineMaxColumn(line)}}))}
export {startMonaco,syncEditor,reveal,action,active,mark};
