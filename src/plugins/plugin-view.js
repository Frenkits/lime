import {S,ui,persist} from '../core/state.js';
import {el,row,modal,close} from '../ui/components.js';
import {openFile} from '../editor/tabs.js';
import {on,emit,side} from '../core/event-bus.js';
import {PERMISSIONS,parse,install,run,stop,isRunning} from './host.js';
import {openCenter,create,askRemove} from './center.js';
import {EXAMPLES} from './examples.js';
const installable=()=>{try{return parse(S.files[S.active]??'')}catch{return null}};
function examples(){modal(el('p','Plugin di esempio'),...Object.entries(EXAMPLES).map(([n,code])=>row(el('button',n,()=>{close();install(code)}))),row(el('button','Chiudi',close)))}
function draw(p){p.append(el('button','Apri Plugin Center',()=>openCenter(),'p'));const file=el('input','');file.type='file';file.accept='.js,.limeplugin';file.ariaLabel='Importa plugin';file.onchange=async()=>{const f=file.files[0];if(f)install(await f.text())};
for(const[id,x]of Object.entries(S.plugins)){const box=el('div','',null,'card');
box.append(el('b',x.name),el('small',x.description),el('small','Versione '+(x.version||'1.0.0')+(x.author?' · '+x.author:'')),el('small',x.permissions.length?'Permessi: '+x.permissions.map(q=>PERMISSIONS[q].split(' (')[0]).join('; '):'Nessun permesso'));
if(isRunning(id))box.append(el('button','Ferma',()=>stop(id),'p'));else if(x.enabled)for(const c of x.commands)box.append(el('button','▶ '+c,()=>run(id,c),'p'));
box.append(row(el('button',x.enabled?'Attivo':'Disattivato',()=>{x.enabled=!x.enabled;if(!x.enabled)stop(id);persist();emit('plugins:changed')},x.enabled?'on':''),
el('button','Codice',()=>{const n=id.slice(2)+'.plugin.js';if(!Object.hasOwn(S.files,n))S.files[n]=x.code;openFile(n)}),
el('button','Dettagli',()=>openCenter('installed',id)),el('button','×',()=>askRemove(id,x))));p.append(box)}
if(!Object.keys(S.plugins).length)p.append(el('small','I plugin aggiungono comandi a LIME. Prova un esempio.'));
if(installable())p.append(el('button','Installa il file attivo',()=>install(S.files[S.active]),'p'));
p.append(el('button','Esempi',examples),el('button','Nuovo plugin',create),el('small','Importa un file .js o .limeplugin'),file)}
on('plugins:changed',()=>{if(ui.view==='Plugin')side()});
export {draw as drawPlugins};
