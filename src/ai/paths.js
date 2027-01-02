// Nomi di file e cartelle che un'AI (o un plugin) può proporre. Le stesse regole valgono poi sul PC (desktop/folder.cjs).
const SKIP=['node_modules','.git','__pycache__','.venv','venv'];
const bad=x=>!x||x==='.'||x==='..'||x==='__proto__'||/[\\:*?"<>|\u0000-\u001f]/.test(x)||/[. ]$/.test(x)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(x)||SKIP.includes(x.toLowerCase());
const validName=n=>typeof n==='string'&&n.length<=300&&!n.split('/').some(bad);
// I modelli scrivono spesso "./src/" invece di "src".
const tidyFolder=n=>typeof n==='string'?n.trim().replace(/^(\.?\/)+/,'').replace(/\/+$/,''):'';
const folderList=r=>(Array.isArray(r?.folders)?r.folders:[]).map(tidyFolder).filter(Boolean).slice(0,100);
export {validName,tidyFolder,folderList};
