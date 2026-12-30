// Componenti Vue a file singolo: lo <script> è letto come JavaScript o TypeScript,
// nel <template> si cercano solo i componenti importati.
import {parseFragment} from 'parse5';
import {parseJS,empty} from './javascript.js';
export function parseVue(code,{name=''}={}){const out=empty(),tree=parseFragment(code,{sourceCodeLocationInfo:true});let template='',at=1;
for(const n of tree.childNodes){const loc=n.sourceCodeLocation;
if(n.tagName==='script'){const text=n.childNodes?.[0];if(text)parseJS(text.value,{out,ext:n.attrs.find(a=>a.name==='lang')?.value==='ts'?'ts':'js',offset:text.sourceCodeLocation.startLine-1})}
else if(n.tagName==='template'&&loc){template=code.slice(loc.startOffset,loc.endOffset);at=loc.startLine}}
const file=name.split('/').pop().replace(/\.vue$/i,''),lines=code.split('\n').length;
let main=out.symbols.find(s=>s.id==='default');
if(!main){main={id:'default',kind:'class',name:file,parent:null,line:1,endLine:lines,params:[],unknown:[]};out.symbols.push(main)}
main.name=file;main.component=true;
const exp=out.exports.find(e=>e.name==='default');if(exp)exp.local??='default';else out.exports.push({name:'default',line:1,local:'default'});
const locals=new Map();for(const im of out.imports)for(const n of im.names)locals.set(n.local.toLowerCase(),{imp:im.spec,name:n.imported});
const seen=new Set();for(const m of template.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<([A-Za-z][\w-]*)/g)){const tag=m[1];if(!/[A-Z-]/.test(tag))continue;
const hit=locals.get(tag.replace(/-/g,'').toLowerCase());if(hit&&!seen.has(hit)){seen.add(hit);out.refs.push({from:'default',line:at,type:'render',imp:hit.imp,name:hit.name})}}
out.module=true;return out}
