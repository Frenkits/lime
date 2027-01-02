// Solo per i test (non entra nell'app): le finestre di sistema rispondono da un file, poi parte LIME.
const {dialog,shell}=require('electron'),fs=require('node:fs');
const file=process.env.LIME_DIALOGS,read=()=>JSON.parse(fs.readFileSync(file,'utf8')),write=s=>fs.writeFileSync(file,JSON.stringify(s));
dialog.showMessageBox=async(...args)=>{const o=args.at(-1),s=read(),response=s.answers.length?s.answers.shift():o.cancelId;s.seen.push({message:o.message,detail:o.detail,defaultId:o.defaultId,buttons:o.buttons});write(s);return{response}};
dialog.showOpenDialog=async()=>{const s=read();return s.folder?{canceled:false,filePaths:[s.folder]}:{canceled:true,filePaths:[]}};
// Nei test il browser non si apre: si annota solo l'indirizzo.
shell.openExternal=async url=>{const s=read();(s.opened??=[]).push(url);write(s)};
require('../desktop/main.cjs');
