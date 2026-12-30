// Controllo facoltativo sul registro npm: invia solo i nomi delle librerie, e solo quando lo chiedi.
const major=v=>Number(String(v).match(/\d+/)?.[0]??NaN);
export async function checkVersions(externals,fetcher=fetch){const list=externals.filter(x=>x.kind==='pacchetto').slice(0,100),out=[];let at=0;
const one=async x=>{const local=x.installed||x.version;try{if(local&&/^(file|git|link|workspace|https?):/.test(local))throw new Error('non viene dal registro');
const r=await fetcher('https://registry.npmjs.org/'+x.name.split('/').map(encodeURIComponent).join('/')+'/latest');if(!r.ok)throw new Error(r.status===404?'non trovata su npm':'risposta '+r.status);const d=await r.json();
const behind=local?major(d.version)-major(local):NaN;out.push({name:x.name,installed:x.installed,declared:x.version,latest:d.version,deprecated:d.deprecated||'',status:d.deprecated?'deprecata':behind>0?'indietro di '+behind+' versione principale'+(behind>1?' (o più)':''):behind===0?'stessa versione principale':'non confrontabile'})}
catch(e){out.push({name:x.name,installed:x.installed,declared:x.version,status:'non controllata: '+e.message})}};
await Promise.all(Array.from({length:6},async()=>{while(at<list.length)await one(list[at++])}));
return out.sort((a,b)=>(b.deprecated?1:0)-(a.deprecated?1:0)||a.name.localeCompare(b.name))}
