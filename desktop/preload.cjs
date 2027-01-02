// L'unico ponte tra la pagina di LIME e il sistema. Vale solo nella pagina principale:
// anteprima, Python e plugin girano in riquadri che non lo ricevono.
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('limeDesktop',Object.freeze({
platform:process.platform,
secrets:Object.freeze({status:()=>ipcRenderer.invoke('secrets:status'),save:text=>ipcRenderer.invoke('secrets:save',String(text)),load:()=>ipcRenderer.invoke('secrets:load'),clear:()=>ipcRenderer.invoke('secrets:clear')}),
// Cartella del PC: si passano nomi di file, mai percorsi.
folder:Object.freeze({open:()=>ipcRenderer.invoke('folder:open'),scan:id=>ipcRenderer.invoke('folder:scan',{id:String(id)}),
write:({id,name,content,expected,force})=>ipcRenderer.invoke('folder:write',{id:String(id),name:String(name),content:String(content),expected:expected==null?null:String(expected),force:force===true}),
mkdir:(id,name)=>ipcRenderer.invoke('folder:mkdir',{id:String(id),name:String(name)}),rmdir:(id,name)=>ipcRenderer.invoke('folder:rmdir',{id:String(id),name:String(name)}),
rename:(id,from,to)=>ipcRenderer.invoke('folder:rename',{id:String(id),from:String(from),to:String(to)}),trash:(id,name)=>ipcRenderer.invoke('folder:trash',{id:String(id),name:String(name)}),forget:id=>ipcRenderer.invoke('folder:forget',{id:String(id)})}),
// Terminale Locale: la pagina chiede, il sistema conferma.
terminal:Object.freeze({status:()=>ipcRenderer.invoke('terminal:status'),enable:()=>ipcRenderer.invoke('terminal:enable'),disable:()=>ipcRenderer.invoke('terminal:disable'),folder:()=>ipcRenderer.invoke('terminal:folder'),
run:(tab,command)=>ipcRenderer.invoke('terminal:run',{tab:Number(tab),command:String(command)}),propose:(plugin,command)=>ipcRenderer.invoke('terminal:propose',{plugin:String(plugin),command:String(command)}),input:(id,text)=>ipcRenderer.invoke('terminal:input',{id:Number(id),text:String(text)}),
stop:id=>ipcRenderer.invoke('terminal:stop',Number(id)),revoke:id=>ipcRenderer.invoke('terminal:revoke',Number(id)),tools:()=>ipcRenderer.invoke('terminal:tools'),
listen:callback=>{ipcRenderer.on('terminal:event',(_,event)=>callback(event))}})}));
