// L'elenco dei file. In un progetto collegato a una cartella c'è l'albero, con ciò che è da salvare.
import {S} from '../core/state.js';
import {el,row,confirmBox} from '../ui/components.js';
import {render,side} from '../core/event-bus.js';
import {openFile} from './tabs.js';
import {renameFile,newFile} from './editor.js';
import {snapshot} from '../storage/snapshot-manager.js';
import {openFolder,sync,saveAll,status,removed,restore,unlink,ready,folderApi,removeFolder} from '../storage/linked.js';
const closed=new Set();
function entry(n,label,unsaved){const name=el('button',label,()=>openFile(n),unsaved?'unsaved':'');name.title=unsaved?n+' — da salvare sul PC':n;
const remove=()=>confirmBox(S.linked?'Eliminare '+n+'? Sul PC va nel Cestino.':'Eliminare '+n+'?',()=>{snapshot('Prima di eliminare '+n);delete S.files[n];S.open=S.open.filter(x=>x!==n);if(S.active===n)S.active=S.open[0]||'';render();if(S.linked)removed(n)});
return row(name,Object.assign(el('button','✎',()=>renameFile(n)),{title:'Rinomina',ariaLabel:'Rinomina '+n}),Object.assign(el('button','×',remove),{ariaLabel:'Elimina '+n}))}
function tree(box,names,prefix,unsaved,empty){const folders=new Map(),files=[];
for(const f of empty)if(f.startsWith(prefix)){const dir=f.slice(prefix.length).split('/')[0];if(!folders.has(dir))folders.set(dir,[])}
for(const n of names){const rest=n.slice(prefix.length),cut=rest.indexOf('/');if(cut<0)files.push(n);else{const dir=rest.slice(0,cut);if(!folders.has(dir))folders.set(dir,[]);folders.get(dir).push(n)}}
for(const[dir,inside]of[...folders].sort((a,b)=>a[0].localeCompare(b[0],'it'))){const path=prefix+dir+'/',key=S.project.id+':'+path,d=el('details','',null,'folder');d.open=!closed.has(key);d.ontoggle=()=>d.open?closed.delete(key):closed.add(key);
d.append(el('summary',dir));const body=el('div','',null,'folder-body');tree(body,inside,path,unsaved,empty);
if(!body.childElementCount){const name=path.slice(0,-1);body.append(row(el('small','cartella vuota'),Object.assign(el('button','×',()=>confirmBox('Eliminare la cartella vuota '+name+'?',()=>removeFolder(name))),{ariaLabel:'Elimina cartella '+name})))}d.append(body);box.append(d)}
for(const n of files.sort((a,b)=>a.localeCompare(b,'it')))box.append(entry(n,n.slice(prefix.length),unsaved.has(n)))}
function drawFiles(p){const names=Object.keys(S.files).sort();
if(!S.linked){if(S.folders.length){tree(p,names,'',new Set(),S.folders);p.append(el('button','Nuovo file',newFile,'p'));if(folderApi())p.append(el('button','Apri cartella del PC',openFolder));return}
names.forEach(n=>p.append(entry(n,n)));p.append(el('button','Nuovo file',newFile,'p'));if(folderApi())p.append(el('button','Apri cartella del PC',openFolder));return}
const s=status(),unsaved=new Set([...s.changed,...s.added]),count=unsaved.size;
const head=el('div','',null,'card linked');const where=el('small','Cartella: '+S.linked.path);head.append(where);
if(!folderApi())head.append(el('small','Qui non c’è l’app desktop: niente viene scritto sul PC.'));
else head.append(el('small',!ready()?'Cartella non letta.':count||s.removed.length?'Da salvare: '+count+(s.removed.length?' · tolti in LIME: '+s.removed.length:''):'Tutto salvato sul PC.'),
row(el('button','Salva tutto',saveAll,count?'p':''),el('button','Ricarica',sync),el('button','Scollega',unlink)));
p.append(head);tree(p,names,'',unsaved,S.folders);
for(const n of s.removed)p.append(row(el('small',n+' (tolto in LIME, è ancora sul PC)'),el('button','Recupera',()=>restore(n)),el('button','Cestino',()=>confirmBox('Spostare '+n+' nel Cestino?',()=>removed(n)))));
p.append(el('button','Nuovo file',newFile,'p'),...(folderApi()?[el('button','Apri cartella del PC',openFolder)]:[]))}
export {drawFiles};
