// Python: si legge riga per riga, seguendo i rientri. Si registra solo ciò che il codice mostra.
import {empty} from './javascript.js';
const KEYWORDS=new Set('if elif while for return and or not in is lambda yield await assert del raise with except print def class else try from import global nonlocal pass match case'.split(' '));
// Toglie commenti e stringhe e riunisce le righe spezzate (parentesi aperte o \ finale).
function logical(code){const lines=[];let text='',line=1,start=1,depth=0,indent=null;
const push=()=>{if(text.trim())lines.push({line:start,end:line,indent:indent??0,text:text.trim()});text='';indent=null};
for(let i=0;i<code.length;i++){const c=code[i];
if(indent===null){if(c===' '||c==='\t'){let w=0;while(code[i]===' '||code[i]==='\t')w+=code[i++]==='\t'?8-w%8:1;i--;if(!text)indent=w;continue}indent=0;start=line}
if(!text.trim())start=line;
if(c==='#'){while(i<code.length&&code[i]!=='\n')i++;i--;continue}
if(c==='"'||c==="'"){const q=code.startsWith(c+c+c,i)?c+c+c:c;i+=q.length;while(i<code.length&&!code.startsWith(q,i)){if(code[i]==='\\')i++;if(code[i]==='\n'){line++;if(q.length===1)break}i++}i+=q.length-1;text+=q.length===1&&code[i]!==c?'':'""';continue}
if(c==='\\'&&code[i+1]==='\n'){i++;line++;text+=' ';continue}
if('([{'.includes(c))depth++;else if(')]}'.includes(c))depth=Math.max(0,depth-1);
if(c==='\n'){if(depth){text+=' ';line++;continue}push();line++;continue}
if(c!=='\r')text+=c}
push();return lines}
const names=list=>list.replace(/[()]/g,'').split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const[a,,b]=x.split(/\s+/);return{a,b}});
export function parsePython(code,{name=''}={}){const out=empty(),lines=logical(code),ids=new Set(),defs=new Map(),imported=new Map(),calls=[];
const stack=[]; // blocchi aperti: {indent, sym, kind}
const symbolOf=()=>{for(let i=stack.length-1;i>=0;i--)if(stack[i].sym)return stack[i].sym;return null};
const addImport=(spec,line,list=[])=>{const inside=stack.some(b=>b.sym&&b.sym.kind!=='class');
out.imports.push({spec,line,kind:'import',names:list,...(stack.some(b=>b.cond)?{conditional:true}:{}),...(inside?{lazy:true}:{})})};
let decorated=0;
for(const l of lines){while(stack.length&&l.indent<=stack.at(-1).indent)stack.pop();
for(const b of stack)if(b.sym)b.sym.endLine=l.end;
const t=l.text,owner=symbolOf();let m;
if(t.startsWith('@')){decorated||=l.line;calls.push({text:t,line:l.line,owner});continue}
if(m=t.match(/^(?:async\s+)?(def|class)\s+([\p{L}_][\p{L}\p{N}_]*)\s*(?:\[[^\]]*\]\s*)?(?:\((.*?)\))?\s*(?:->[^:]*)?:(.*)$/u)){
const[,what,label,inner='',rest]=m,cls=what==='class',kind=cls?'class':owner?.kind==='class'?'method':'function';
let id=owner?owner.id+'.'+label:label;if(ids.has(id))id+='@'+l.line;ids.add(id);
const s={id,kind,name:label,parent:owner?.id||null,line:decorated||l.line,endLine:l.end,params:cls?[]:inner.split(/,(?![^\[\](){}]*[\])}])/).map(x=>x.trim()).filter(x=>x&&x!=='self'&&x!=='cls').map(x=>x.slice(0,60)),unknown:[],...(cls?{}:{cx:1})};
decorated=0;out.symbols.push(s);
(defs.get(owner?.id||'')||defs.set(owner?.id||'',new Map()).get(owner?.id||'')).set(label,s);
if(!owner){out.exports.push({name:label,local:label,line:s.line});}
if(cls)for(const base of inner.split(',').map(x=>x.trim()).filter(x=>/^[\w.]+$/.test(x)&&x!=='object'))calls.push({base,line:l.line,owner:s,scope:owner});
stack.push({indent:l.indent,sym:s});if(rest.trim())calls.push({text:rest,line:l.line,owner:s});continue}
decorated=0;
if(m=t.match(/^from\s+([.\p{L}\p{N}_]+)\s+import\s+(.+)$/u)){const spec=m[1],list=m[2].trim()==='*'?[]:names(m[2]).map(({a,b})=>({local:b||a,imported:a}));
addImport(spec,l.line,list);for(const n of list){imported.set(n.local,{imp:spec,name:n.imported});
// In un __init__.py ciò che si importa viene offerto anche a chi importa il pacchetto.
if(!owner&&/(^|\/)__init__\.py$/.test(name))out.exports.push({name:n.local,local:n.local,line:l.line})}continue}
if(m=t.match(/^import\s+(.+)$/)){for(const{a,b}of names(m[1])){addImport(a,l.line);imported.set(b||a,{imp:a,name:'*'})}continue}
if(/^if\s+\(?\s*__name__\s*==/.test(t)&&!owner)out.main=true;
if(owner?.cx)owner.cx+=(t.match(/(^|[^\w.])(if|elif|for|while|except|and|or|case)(?![\w])/g)||[]).length;
if(/:\s*$/.test(t)&&/^(if|elif|else|try|except|finally|with|for|while)\b/.test(t))stack.push({indent:l.indent,cond:/^(if|elif|else|try|except)\b/.test(t)});
calls.push({text:t,line:l.line,owner})}
// Le chiamate si collegano alla fine: in Python si può chiamare una funzione definita più sotto.
const find=(label,owner)=>{for(let o=owner;o;o=out.symbols.find(s=>s.id===o.parent)){const hit=o.kind!=='class'&&defs.get(o.id)?.get(label);if(hit)return hit}return defs.get('')?.get(label)};
const ref=(owner,line,type,target)=>out.refs.push({from:owner?.id||null,line,type,...target});
const resolve=(path,line,owner,type)=>{const parts=path.split('.'),last=parts.at(-1);
if(parts.length===1){if(KEYWORDS.has(path))return;const imp=imported.get(path);if(imp&&imp.name!=='*')return ref(owner,line,type,{imp:imp.imp,name:imp.name});const s=find(path,owner);if(s)ref(owner,line,type,{sym:s.id});return}
if(parts[0]==='self'||parts[0]==='cls'){let c=owner;while(c&&c.kind!=='class')c=out.symbols.find(s=>s.id===c.parent);if(c&&parts.length===2)ref(owner,line,type,{sym:c.id+'.'+last,soft:path+'()'});return}
for(let i=parts.length-1;i>0;i--){const head=parts.slice(0,i).join('.'),imp=imported.get(head),tail=parts.slice(i);if(!imp)continue;
if(imp.name==='*')return tail.length===1?ref(owner,line,type,{imp:imp.imp,name:tail[0]}):ref(owner,line,type,{imp:imp.imp,name:tail[0],member:tail[1]});
return ref(owner,line,type,{imp:imp.imp,name:imp.name,member:tail[0]})}
const s=find(parts[0],owner);if(s?.kind==='class'&&parts.length===2)ref(owner,line,type,{sym:s.id+'.'+last,soft:path+'()'})};
for(const c of calls){if(c.base){resolve(c.base,c.line,c.owner,'extends');continue}
for(const m of c.text.matchAll(/(?<![\p{L}\p{N}_.)\]])([\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)*)\s*\(/gu))resolve(m[1],c.line,c.owner,'call');
if(c.text.startsWith('@')&&!c.text.includes('('))resolve(c.text.slice(1),c.line,c.owner,'use')}
out.module=true;return out}
