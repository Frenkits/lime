// Applica le modifiche "trova e sostituisci" del modello. Se un punto non è certo, non tocca il file.
function applyOne(text,find,replace){
const at=text.indexOf(find);if(at>=0)return text.indexOf(find,at+1)<0?text.slice(0,at)+replace+text.slice(at+find.length):null;
// Tollera solo spazi a fine riga; il rientro deve combaciare.
const lines=text.split('\n'),want=find.replace(/\n$/,'').split('\n').map(l=>l.trimEnd()),hits=[];
for(let i=0;i+want.length<=lines.length;i++)if(want.every((w,k)=>lines[i+k].trimEnd()===w))hits.push(i);
if(hits.length!==1)return null;lines.splice(hits[0],want.length,...replace.replace(/\n$/,'').split('\n'));return lines.join('\n')}
function applyEdits(files,edits){const out={},failed=new Set();
for(const e of edits){if(!e||typeof e.name!=='string')continue;const{name}=e;
if(!Object.hasOwn(files,name)||typeof e.find!=='string'||!e.find.trim()||typeof e.replace!=='string'){failed.add(name);continue}
const before=out[name]??files[name],crlf=before.includes('\r\n'),lf=s=>s.replace(/\r\n/g,'\n');
const next=applyOne(lf(before),lf(e.find),lf(e.replace));
if(next===null)failed.add(name);else out[name]=crlf?next.replace(/\n/g,'\r\n'):next}
for(const n of failed)delete out[n];
return{changed:Object.entries(out).map(([name,content])=>({name,content})),failed:[...failed]}}
export {applyEdits};
