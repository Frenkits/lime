import {S,ui,persist} from '../core/state.js';
import {el,row,modal,close,confirmBox} from '../ui/components.js';
import {openFile} from '../editor/tabs.js';
import {on,emit,side} from '../core/event-bus.js';
import {PERMISSIONS,parse,install,remove,run,stop,isRunning} from './host.js';
import {EXAMPLES,STARTER} from './examples.js';
function create(){let n='mio-plugin.js',i=2;while(Object.hasOwn(S.files,n))n='mio-plugin-'+i++ +'.js';S.files[n]=STARTER;openFile(n);emit('file:created',n)}
const installable=()=>{try{return parse(S.files[S.active]??'')}catch{return null}};
function examples(){modal(el('p','Plugin di esempio'),...Object.entries(EXAMPLES).map(([n,code])=>row(el('button',n,()=>{close();install(code)}))),row(el('button','Chiudi',close)))}
function draw(p){const file=el('input','');file.type='file';file.accept='.js';file.ariaLabel='Importa plugin';file.onchange=async()=>{const f=file.files[0];if(f)install(await f.text())};
for(const[id,x]of Object.entries(S.plugins)){const box=el('div','',null,'card');
box.append(el('b',x.name),el('small',x.description),el('small',x.permissions.length?'Permessi: '+x.permissions.map(q=>PERMISSIONS[q].split(' (')[0]).join('; '):'Nessun permesso'));
if(isRunning(id))box.append(el('button','Ferma',()=>stop(id),'p'));else if(x.enabled)for(const c of x.commands)box.append(el('button','▶ '+c,()=>run(id,c),'p'));
box.append(row(el('button',x.enabled?'Attivo':'Disattivato',()=>{x.enabled=!x.enabled;if(!x.enabled)stop(id);persist();emit('plugins:changed')},x.enabled?'on':''),
el('button','Codice',()=>{const n=id.slice(2)+'.plugin.js';if(!Object.hasOwn(S.files,n))S.files[n]=x.code;openFile(n)}),
el('button','×',()=>confirmBox('Rimuovere il plugin “'+x.name+'”?',()=>{stop(id);remove(id)}))));p.append(box)}
if(!Object.keys(S.plugins).length)p.append(el('small','I plugin aggiungono comandi a LIME. Prova un esempio.'));
if(installable())p.append(el('button','Installa il file attivo',()=>install(S.files[S.active]),'p'));
p.append(el('button','Esempi',examples),el('button','Nuovo plugin',create),el('small','Importa un file .js'),file)}
on('plugins:changed',()=>{if(ui.view==='Plugin')side()});
export {draw as drawPlugins};
