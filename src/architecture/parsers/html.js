import {parse} from 'parse5';
import {parseJS,empty} from './javascript.js';
const LINKS=new Set(['stylesheet','preload','modulepreload','manifest','icon','apple-touch-icon']);
export function parseHTML(code){const out=empty();out.scripts=[];
const attr=(n,a)=>n.attrs?.find(x=>x.name===a)?.value;
const stack=[parse(code,{sourceCodeLocationInfo:true})];
while(stack.length){const n=stack.pop(),line=n.sourceCodeLocation?.startLine||1,tag=n.tagName;
const add=(spec,kind)=>spec&&!spec.startsWith('#')&&!/^(data|mailto|tel|javascript|blob):/i.test(spec)&&out.imports.push({spec:spec.trim(),line,kind,names:[],html:true});
if(tag==='script'){const src=attr(n,'src'),type=(attr(n,'type')||'').toLowerCase(),module=type==='module';
if(src){add(src,'script');out.scripts.push({spec:src.trim(),module,line})}
else if(!type||module||/javascript/.test(type)){const text=n.childNodes?.[0];if(text?.value.trim())parseJS(text.value,{out,offset:(text.sourceCodeLocation?.startLine||line)-1})}}
else if(tag==='link'){const rel=(attr(n,'rel')||'').toLowerCase().split(/\s+/);if(rel.some(r=>LINKS.has(r)))add(attr(n,'href'),'link')}
else if(tag==='a'){const h=attr(n,'href');if(h&&/\.html?([?#]|$)/i.test(h))add(h,'page')}
else if(/^(img|iframe|audio|video|source|embed)$/.test(tag||''))add(attr(n,'src'),'asset');
// onclick="salva()": si sa solo il nome, quindi il collegamento resta "potenziale".
for(const a of n.attrs||[])if(/^on[a-z]+$/.test(a.name))for(const m of a.value.matchAll(/(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g))out.refs.push({from:null,line,type:'call',global:m[2],handler:true});
for(const c of[...(n.childNodes||[]),...(n.content?.childNodes||[])].reverse())stack.push(c)}
return out}
