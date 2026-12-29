// CSS: si scorre il testo saltando commenti e stringhe, cercando solo @import e url().
import {empty} from './javascript.js';
export function parseCSS(code){const out=empty();let i=0,line=1;const n=code.length;
const move=to=>{for(;i<to&&i<n;i++)if(code[i]==='\n')line++};
const string=()=>{const q=code[i];let j=i+1,v='';while(j<n&&code[j]!==q&&code[j]!=='\n'){if(code[j]==='\\')j++;v+=code[j++]||''}move(j+1);return v};
const space=()=>{let j=i;while(/\s/.test(code[j]||''))j++;move(j)};
const add=(spec,kind,at)=>spec&&!spec.startsWith('#')&&!/^data:/i.test(spec)&&out.imports.push({spec,line:at,kind,names:[]});
function url(){move(i+4);space();let v='';if(code[i]==='"'||code[i]==="'")v=string();else{let j=code.indexOf(')',i);if(j<0)j=n;v=code.slice(i,j).trim();move(j)}return v}
while(i<n){const c=code[i];
if(c==='/'&&code[i+1]==='*'){const j=code.indexOf('*/',i+2);if(j<0)out.errors.push({line,message:'Commento CSS non chiuso'});move(j<0?n:j+2)}
else if(c==='"'||c==="'")string();
else if(code.startsWith('@import',i)){const at=line;move(i+7);space();const v=code[i]==='"'||code[i]==="'"?string():code.startsWith('url(',i)?url():'';add(v,'css-import',at)}
else if(code.startsWith('url(',i)&&!/[\w-]/.test(code[i-1]||'')){const at=line;add(url(),'asset',at)}
else move(i+1)}
return out}
