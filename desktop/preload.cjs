// L'unico ponte tra la pagina di LIME e il sistema. Vale solo nella pagina principale:
// anteprima, Python e plugin girano in riquadri che non lo ricevono.
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('limeDesktop',Object.freeze({
platform:process.platform,
secrets:Object.freeze({status:()=>ipcRenderer.invoke('secrets:status'),save:text=>ipcRenderer.invoke('secrets:save',String(text)),load:()=>ipcRenderer.invoke('secrets:load'),clear:()=>ipcRenderer.invoke('secrets:clear')})}));
