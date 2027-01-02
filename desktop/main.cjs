// L'app desktop: una finestra che mostra gli stessi file della versione web (dist/), da un indirizzo
// proprio (app://lime). La pagina non ha accesso al sistema: può solo ciò che è elencato qui e nel preload.
const {app,BrowserWindow,Menu,protocol,ipcMain,safeStorage,shell,session,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const terminal=require('./terminal.cjs'),folder=require('./folder.cjs');
let local=null;
const ROOT=path.join(__dirname,'..','dist'),HOME='app://lime/';
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,codeCache:true}}]);
// Solo per i test: dati in una cartella a parte.
if(process.env.LIME_DATA)app.setPath('userData',process.env.LIME_DATA);
let win=null;
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',wasm:'application/wasm',zip:'application/zip',png:'image/png',ttf:'font/ttf',webmanifest:'application/manifest+json'};
async function serve(request){const url=new URL(request.url);
if(url.host!=='lime')return new Response('',{status:404});
let name=decodeURIComponent(url.pathname);if(name==='/')name='/index.html';
const file=path.join(ROOT,name);if(!file.startsWith(ROOT+path.sep))return new Response('',{status:403});
try{return new Response(await fs.promises.readFile(file),{headers:{'Content-Type':TYPES[path.extname(file).slice(1)]||'application/octet-stream'}})}
catch{return new Response('',{status:404})}}
// Fuori da LIME si apre solo il browser del sistema, e solo per indirizzi https.
const outside=url=>{if(/^https:\/\//i.test(url))shell.openExternal(url)};
// Permessi: solo quelli che servono a LIME, e solo alla sua pagina (mai ad anteprima, Python o plugin).
const ALLOWED=new Set(['clipboard-read','clipboard-sanitized-write','fileSystem','persistent-storage','local-network-access','local-network','loopback-network']);
const ours=url=>String(url||'').startsWith('app://lime');
// Le richieste dal preload valgono solo se arrivano dalla pagina principale di LIME.
const trusted=e=>!!win&&e.senderFrame===win.webContents.mainFrame&&ours(e.senderFrame.url);
const handle=(name,fn)=>ipcMain.handle(name,(e,arg)=>{if(!trusted(e))throw new Error('richiesta non permessa');return fn(arg)});
// Chiavi e token protetti dal sistema operativo (portachiavi di Windows, Mac o Linux).
const vault=()=>path.join(app.getPath('userData'),'chiavi.bin');
const protectedStore=()=>safeStorage.isEncryptionAvailable()&&!(process.platform==='linux'&&safeStorage.getSelectedStorageBackend()==='basic_text');
function secrets(){
handle('secrets:status',()=>({available:protectedStore(),saved:fs.existsSync(vault())}));
handle('secrets:save',text=>{if(!protectedStore())throw new Error('su questo computer non c’è un portachiavi di sistema: usa la passphrase.');
if(typeof text!=='string'||text.length>100000)throw new Error('dati non validi');fs.writeFileSync(vault(),safeStorage.encryptString(text),{mode:0o600})});
handle('secrets:load',()=>{try{return protectedStore()?safeStorage.decryptString(fs.readFileSync(vault())):null}catch{return null}});
handle('secrets:clear',()=>{fs.rmSync(vault(),{force:true})})}
function createWindow(){
win=new BrowserWindow({width:1400,height:900,minWidth:380,minHeight:500,backgroundColor:'#080A09',title:'LIME',autoHideMenuBar:true,
icon:path.join(ROOT,'icon-512.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webviewTag:false,spellcheck:false}});
win.webContents.setWindowOpenHandler(({url})=>{outside(url);return{action:'deny'}});
win.webContents.on('will-navigate',(e,url)=>{if(!ours(url)){e.preventDefault();outside(url)}});
// Il browser chiederebbe "lasciare la pagina?" quando c'è qualcosa non salvato: qui va chiesto a mano.
win.webContents.on('will-prevent-unload',e=>{const choice=dialog.showMessageBoxSync(win,{type:'warning',buttons:['Resta','Chiudi comunque'],defaultId:0,cancelId:0,message:'Ci sono modifiche non ancora salvate.'});if(choice===1)e.preventDefault()});
win.on('closed',()=>{local?.off();win=null});
win.webContents.on('did-start-navigation',(e)=>{if(e.isMainFrame&&!e.isSameDocument)local?.off()});
win.webContents.on('render-process-gone',()=>local?.off());
win.loadURL(HOME+(process.env.LIME_QUERY||''))}
function menu(){Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform==='darwin'?[{role:'appMenu'}]:[]),
{role:'editMenu',label:'Modifica'},{label:'Vista',submenu:[{role:'resetZoom',label:'Zoom normale'},{role:'zoomIn',label:'Ingrandisci'},{role:'zoomOut',label:'Riduci'},{role:'togglefullscreen',label:'Schermo intero'}]},{role:'windowMenu',label:'Finestra'}]))}
// Una sola finestra: due si sovrascriverebbero i dati.
if(!app.requestSingleInstanceLock())app.quit();else{
app.on('second-instance',()=>{if(!win)return;if(win.isMinimized())win.restore();win.focus()});
app.whenReady().then(()=>{protocol.handle('app',serve);
session.defaultSession.setPermissionRequestHandler((wc,permission,done,details)=>done(ALLOWED.has(permission)&&details.isMainFrame!==false&&ours(details.requestingUrl)));
session.defaultSession.setPermissionCheckHandler((wc,permission,origin,details)=>ALLOWED.has(permission)&&details.isMainFrame!==false&&ours(origin));
session.defaultSession.setSpellCheckerEnabled(false);secrets();folder({handle,window:()=>win,app,dialog,shell});local=terminal({handle,window:()=>win});menu();createWindow();app.on('activate',()=>{if(!win)createWindow()})});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()})}
