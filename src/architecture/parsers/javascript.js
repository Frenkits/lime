// JavaScript e TypeScript: tutto viene dall'albero sintattico (AST), non da espressioni regolari.
// Si registra solo ciò che il codice dimostra; il resto resta "non determinabile".
import {parse} from '@babel/parser';
const SKIP=new Set(['loc','start','end','type','extra','leadingComments','trailingComments','innerComments','comments','typeAnnotation','returnType','typeParameters','typeArguments','superTypeArguments','superTypeParameters','implements','predicate']);
const isFn=n=>n&&/^(ArrowFunctionExpression|FunctionExpression|FunctionDeclaration)$/.test(n.type);
const kids=n=>{const r=[];for(const k in n){if(SKIP.has(k))continue;const v=n[k];if(Array.isArray(v))r.push(...v.filter(x=>x?.type));else if(v?.type)r.push(v)}return r};
const literal=n=>n?.type==='StringLiteral'?n.value:n?.type==='TemplateLiteral'&&!n.expressions.length?n.quasis[0].value.cooked:null;
const idName=n=>n?.type==='Identifier'||n?.type==='JSXIdentifier'?n.name:n?.type==='PrivateName'?'#'+n.id.name:n?.type==='StringLiteral'?n.value:null;
function patternNames(p,out=[]){if(!p)return out;if(p.type==='Identifier')out.push(p.name);else if(p.type==='ObjectPattern')p.properties.forEach(x=>patternNames(x.type==='RestElement'?x.argument:x.value,out));else if(p.type==='ArrayPattern')p.elements.forEach(x=>patternNames(x,out));else if(p.type==='AssignmentPattern')patternNames(p.left,out);else if(p.type==='RestElement')patternNames(p.argument,out);else if(p.type==='TSParameterProperty')patternNames(p.parameter,out);return out}
function paramText(p,code){return code.slice(p.start,p.end).replace(/\s+/g,' ').slice(0,60)}
const requireSpec=n=>{if(n?.type==='AwaitExpression')n=n.argument;if(n?.type==='CallExpression'&&n.callee.type==='Identifier'&&n.callee.name==='require')return literal(n.arguments[0]);if(n?.type==='ImportExpression')return literal(n.source);if(n?.type==='CallExpression'&&n.callee.type==='Import')return literal(n.arguments[0]);return null};

export function parseJS(code,{ext='js',offset=0,out=empty()}={}){
const ts=/^[cm]?tsx?$/.test(ext),plugins=ts?['typescript','decorators-legacy',...(ext==='tsx'?['jsx']:[])]:['jsx','decorators-legacy'];
let ast;try{ast=parse(code,{sourceType:'unambiguous',errorRecovery:true,plugins,allowReturnOutsideFunction:true})}
catch(e){out.errors.push({line:(e.loc?.line||1)+offset,message:e.message.replace(/ \(\d+:\d+\)$/,'')});return out}
for(const e of ast.errors||[])out.errors.push({line:(e.loc?.line||1)+offset,message:e.message||e.reasonCode});
const program=ast.program;
const module=program.body.some(n=>/^(Import|Export)/.test(n.type));
out.module||=module;
const L=n=>n.loc.start.line+offset,byId=new Map();
function addSymbol(kind,name,node,parent,fn){let id=parent?parent.id+'.'+name:name;if(byId.has(id))id+='@'+L(node);
const s={id,kind,name,parent:parent?.id||null,line:L(node),endLine:node.loc.end.line+offset,params:(fn?.params||[]).map(p=>paramText(p,code)),unknown:[]};
if(isFn(fn)||/Method$/.test(fn?.type||'')){s.cx=1;const fp=fingerprint(fn);if(fp)s.fp=fp;if(kind==='function'&&/^use[A-Z0-9]/.test(name))s.hook=true}
byId.set(id,s);out.symbols.push(s);return s}
const found=new Map(); // nodo AST → simbolo
let cond=0,inside=0; // dentro un ramo condizionale / dentro una funzione
const addImport=(spec,node,kind,names=[],extra)=>out.imports.push({spec,line:L(node),kind,names,...(cond?{conditional:true}:0),...(kind==='dynamic'||kind==='require'&&inside?{lazy:true}:0),...extra});
// Impronta del corpo senza commenti e spazi: due funzioni con la stessa impronta sono copie.
function fingerprint(fn){const b=fn.body;if(!b||b.loc.end.line-b.loc.start.line<5)return;let text='',at=b.start;
for(const c of ast.comments||[])if(c.start>=at&&c.end<=b.end){text+=code.slice(at,c.start);at=c.end}text=(text+code.slice(at,b.end)).replace(/\s+/g,'');
if(text.length<80)return;let h=0x811c9dc5,g=0;for(let i=0;i<text.length;i++){h=Math.imul(h^text.charCodeAt(i),16777619);g=Math.imul(g+text.charCodeAt(i),31)|0}return(h>>>0).toString(36)+(g>>>0).toString(36)+text.length}
// Dichiarazioni di un blocco, prima di visitarlo (le funzioni si possono usare prima di definirle).
function declare(body,scope,owner){for(let st of body){let exported=false;
if(st.type==='ExportNamedDeclaration'||st.type==='ExportDefaultDeclaration'){exported=st.type;st=st.declaration;if(!st)continue}
if(st.type==='ImportDeclaration'){const spec=st.source.value,names=st.specifiers.map(s=>({local:s.local.name,imported:s.type==='ImportDefaultSpecifier'?'default':s.type==='ImportNamespaceSpecifier'?'*':idName(s.imported)}));
addImport(spec,st,st.importKind==='type'?'type':'import',names);for(const n of names)scope.set(n.local,{imp:spec,name:n.imported});continue}
if(st.type==='FunctionDeclaration'||st.type==='TSDeclareFunction'){if(st.type!=='FunctionDeclaration')continue;const name=st.id?.name||'default',s=addSymbol('function',name,st,owner,st);found.set(st,s);scope.set(name,{sym:s.id})}
else if(st.type==='ClassDeclaration'){const name=st.id?.name||'default',s=addSymbol('class',name,st,owner);found.set(st,s);scope.set(name,{sym:s.id})}
else if(st.type==='VariableDeclaration'){for(const d of st.declarations){const spec=requireSpec(d.init);
if(spec!==null){const names=d.id.type==='Identifier'?[{local:d.id.name,imported:'*'}]:d.id.type==='ObjectPattern'?d.id.properties.filter(p=>p.key).map(p=>({local:patternNames(p.value)[0],imported:idName(p.key)})):[];
for(const n of names)scope.set(n.local,{imp:spec,name:n.imported});found.set(d,{names,spec});continue}
if(d.id.type==='Identifier'&&(isFn(d.init)||d.init?.type==='ClassExpression')){const s=addSymbol(d.init.type==='ClassExpression'?'class':'function',d.id.name,d,owner,d.init);found.set(d.init,s);scope.set(d.id.name,{sym:s.id})}
else for(const n of patternNames(d.id))scope.set(n,{local:true})}}
else if(st.type==='TSInterfaceDeclaration'){const s=addSymbol('interface',st.id.name,st,owner);found.set(st,s);scope.set(st.id.name,{sym:s.id})}
else if(st.type==='TSModuleDeclaration'&&st.id?.type==='Identifier'&&!st.declare){const s=addSymbol('namespace',st.id.name,st,owner);found.set(st,s);scope.set(st.id.name,{sym:s.id})}
else if(st.id?.type==='Identifier')scope.set(st.id.name,{local:true})}}
const lookup=(name,scopes)=>{for(let i=scopes.length-1;i>=0;i--){const v=scopes[i].get(name);if(v)return v}return null};
const unknown=(owner,text)=>{const u=owner?owner.unknown:out.unknown;if(u.length<30&&!u.includes(text))u.push(text)};
const ref=(owner,line,type,target)=>out.refs.push({from:owner?.id||null,line,type,...target});
// Cosa viene chiamato? Si collega solo se il nome porta a una definizione certa.
function call(callee,type,ctx){const{scopes,owner,cls}=ctx,line=L(callee);
if(callee.type==='Identifier'||callee.type==='JSXIdentifier'){const b=lookup(callee.name,scopes);
if(!b)return ref(owner,line,type,{global:callee.name});if(b.sym)return ref(owner,line,type,{sym:b.sym});if(b.imp!==undefined)return ref(owner,line,type,{imp:b.imp,name:b.name});return unknown(owner,callee.name+'()')}
if(callee.type==='MemberExpression'||callee.type==='OptionalMemberExpression'||callee.type==='JSXMemberExpression'){
const obj=callee.object,prop=callee.computed?literal(callee.property):idName(callee.property);
if(prop==null)return unknown(owner,'chiamata con nome calcolato');
if(obj.type==='ThisExpression'&&cls)return ref(owner,line,type,{sym:cls.id+'.'+prop,soft:'this.'+prop+'()'});
const name=idName(obj);if(name){const b=lookup(name,scopes);
if(b?.imp!==undefined)return b.name==='*'?ref(owner,line,type,{imp:b.imp,name:prop}):ref(owner,line,type,{imp:b.imp,name:b.name,member:prop});
if(b?.sym)return ref(owner,line,type,{sym:b.sym+'.'+prop,soft:name+'.'+prop+'()'});
if(!b)return; // API del linguaggio o del browser: console.log, Math.max…
return unknown(owner,name+'.'+prop+'()')}
return}
if(callee.type!=='Import'&&callee.type!=='Super'&&!isFn(callee))unknown(owner,'chiamata indiretta')}
// Nome di un tipo (A oppure spazio.A): collegamento solo se si sa da dove viene.
function typeRef(x,type,ctx,from){const e=x.expression||x.typeName,name=e&&idName(e);if(!name)return;const b=lookup(name,ctx.scopes);if(b?.sym)ref(from,L(x),type,{sym:b.sym});else if(b?.imp!==undefined&&b.name!=='*')ref(from,L(x),type,{imp:b.imp,name:b.name})}
const guarded=(x,ctx)=>{if(!x)return;cond++;visit(x,ctx);cond--};
function visit(n,ctx){if(!n)return;const t=n.type,me=ctx.owner;
if(me?.cx&&(/^(IfStatement|ForStatement|ForInStatement|ForOfStatement|WhileStatement|DoWhileStatement|CatchClause|ConditionalExpression|LogicalExpression)$/.test(t)||t==='SwitchCase'&&n.test))me.cx++;
if(t==='IfStatement'){visit(n.test,ctx);guarded(n.consequent,ctx);guarded(n.alternate,ctx);return}
if(t==='ConditionalExpression'){visit(n.test,ctx);guarded(n.consequent,ctx);guarded(n.alternate,ctx);return}
if(t==='LogicalExpression'){visit(n.left,ctx);guarded(n.right,ctx);return}
if(t==='SwitchCase'){visit(n.test,ctx);cond++;n.consequent.forEach(x=>visit(x,ctx));cond--;return}
if(t==='TryStatement'){guarded(n.block,ctx);visit(n.handler,ctx);visit(n.finalizer,ctx);return}
if(t==='TSInterfaceDeclaration'){const s=found.get(n);for(const x of n.extends||[])typeRef(x,'extends',ctx,s||me);return}
if(t==='TSModuleDeclaration'){const s=found.get(n);if(n.body?.body){const scope=new Map();declare(n.body.body,scope,s||me);const inner={...ctx,scopes:[...ctx.scopes,scope],owner:s||me,depth:ctx.depth+1};n.body.body.forEach(x=>visit(x,inner))}return}
if(t.startsWith('TS')){if(t!=='TSEnumDeclaration'&&n.expression)visit(n.expression,ctx);return}
if(t==='ImportDeclaration')return;
if(t==='ExportAllDeclaration'){out.exports.push({name:'*',line:L(n),from:n.source.value});addImport(n.source.value,n,'reexport');return}
if(t==='ExportNamedDeclaration'){if(n.source){const names=n.specifiers.map(s=>({local:idName(s.local)||'*',imported:idName(s.local)||'*'}));addImport(n.source.value,n,'reexport',names);
for(const s of n.specifiers)out.exports.push({name:idName(s.exported),line:L(n),from:n.source.value,local:idName(s.local)||'*'});return}
const d=n.declaration;if(d){const names=d.type==='VariableDeclaration'?d.declarations.flatMap(x=>patternNames(x.id)):d.id?[d.id.name]:[];for(const name of names)out.exports.push({name,line:L(n),local:name});visit(d,ctx)}
else for(const s of n.specifiers)out.exports.push({name:idName(s.exported),line:L(n),local:idName(s.local)});return}
if(t==='ExportDefaultDeclaration'){const d=n.declaration;let local=d.id?.name||(d.type==='Identifier'?d.name:null);
if(!local&&(isFn(d)||d.type==='ClassExpression')){const s=addSymbol(isFn(d)?'function':'class','default',n,null,d);found.set(d,s);local=s.id}
out.exports.push({name:'default',line:L(n),local:local||null});if(d.type!=='Identifier')visit(d,ctx);return}
if(t==='VariableDeclarator'){const r=found.get(n);if(r?.spec!==undefined){addImport(r.spec,n,'require',r.names);return}
const init=n.init;
// Un oggetto con funzioni: const api = { salva() {} }
if(init?.type==='ObjectExpression'&&n.id.type==='Identifier'&&ctx.depth===0){const holder={id:n.id.name};ctx.scopes.at(-1).set(n.id.name,{sym:holder.id});
for(const p of init.properties){const name=p.key&&!p.computed&&idName(p.key);if(!name)continue;const fn=p.type==='ObjectMethod'?p:isFn(p.value)?p.value:null;if(fn){const s=addSymbol('method',name,p,holder,fn);s.parent=null;s.name=n.id.name+'.'+name;found.set(fn,s)}}}
visit(init,ctx);return}
if(isFn(n)||t==='ObjectMethod'||t==='ClassMethod'||t==='ClassPrivateMethod'){let s=found.get(n);
if(n.computed)visit(n.key,ctx);
const scope=new Map();for(const p of n.params)for(const x of patternNames(p))scope.set(x,{local:true});if(n.id&&t==='FunctionExpression')scope.set(n.id.name,s?{sym:s.id}:{local:true});
const inner={...ctx,scopes:[...ctx.scopes,scope],owner:s||ctx.owner,depth:ctx.depth+1},outer=cond;cond=0;inside++;
n.params.forEach(p=>p.type==='AssignmentPattern'&&visit(p.right,inner));
if(n.body.type==='BlockStatement'){declare(n.body.body,scope,s||ctx.owner);n.body.body.forEach(x=>visit(x,inner))}else visit(n.body,inner);inside--;cond=outer;return}
if(t==='ClassDeclaration'||t==='ClassExpression'){const s=found.get(n);
for(const x of n.implements||[])typeRef(x,'implements',ctx,s||ctx.owner);
if(n.superClass){const base=idName(n.superClass)||idName(n.superClass.property);if(s)s.base=base;
if(n.superClass.type==='Identifier')call(n.superClass,'extends',{...ctx,owner:s||ctx.owner});else if(n.superClass.object&&idName(n.superClass.object)){const b=lookup(n.superClass.object.name,ctx.scopes);if(b?.imp!==undefined)ref(s,L(n),'extends',{imp:b.imp,name:base})}
if(s&&/^(HTMLElement|Component|PureComponent|LitElement)$/.test(base||''))s.component=true}
const members=n.body.body.map(m=>{const name=idName(m.key),fn=/Method$/.test(m.type)?m:isFn(m.value)?m.value:null;if(s&&fn&&name){const ms=addSymbol('method',name,m,s,fn);found.set(fn,ms)}return fn||m.value||m});
members.forEach(m=>m&&visit(m,{...ctx,owner:s||ctx.owner,cls:s||ctx.cls,depth:ctx.depth+1}));return}
if(t==='BlockStatement'||t==='StaticBlock'){const scope=new Map();declare(n.body,scope,ctx.owner);const inner={...ctx,scopes:[...ctx.scopes,scope],depth:ctx.depth+1};n.body.forEach(x=>visit(x,inner));return}
if(t==='CatchClause'||t==='ForStatement'||t==='ForInStatement'||t==='ForOfStatement'){const scope=new Map();for(const x of patternNames(n.param))scope.set(x,{local:true});const d=n.init||n.left;if(d?.type==='VariableDeclaration')d.declarations.forEach(v=>patternNames(v.id).forEach(x=>scope.set(x,{local:true})));
const inner={...ctx,scopes:[...ctx.scopes,scope]};kids(n).forEach(x=>visit(x,inner));return}
// entryPoints di una build (esbuild, rollup…): i file indicati partono da qui.
if(t==='ObjectProperty'&&(n.key.name||n.key.value)==='entryPoints'){const v=n.value,list=v.type==='ArrayExpression'?v.elements:v.type==='ObjectExpression'?v.properties.map(p=>p.value):[v];for(const x of list){const s=x&&literal(x);if(s&&!/^node_modules/.test(s))(out.builds??=[]).push(s)}}
if(t==='ImportExpression'||t==='CallExpression'&&n.callee.type==='Import'){const x=n.source||n.arguments[0],spec=literal(x);
// import(`./pagine/${nome}.js`): si conoscono l'inizio e la fine del percorso.
let pattern;if(spec===null){if(x?.type==='TemplateLiteral')pattern=[x.quasis[0].value.cooked,x.quasis.at(-1).value.cooked];else if(x?.type==='BinaryExpression'&&x.operator==='+'){let l=x;while(l.type==='BinaryExpression')l=l.left;pattern=[literal(l)||'',literal(x.right)||'']}visit(x,ctx)}
addImport(spec,n,'dynamic',[],pattern?{pattern}:0);return}
if(t==='CallExpression'||t==='OptionalCallExpression'||t==='NewExpression'){const c=n.callee,name=idName(c),args=n.arguments;
if(name==='require'&&!lookup(name,ctx.scopes)){addImport(literal(args[0]),n,'require');return}
if(t==='NewExpression'&&(name==='Worker'||name==='SharedWorker')&&literal(args[0]))addImport(literal(args[0]),n,'asset');
if(t==='NewExpression'&&name==='URL'&&literal(args[0])&&args[1]?.type==='MemberExpression'&&args[1].object.type==='MetaProperty')addImport(literal(args[0]),n,'asset');
if(name==='importScripts')args.forEach(a=>literal(a)&&addImport(literal(a),n,'asset'));
if(name==='fetch'&&literal(args[0]))addImport(literal(args[0]),n,'fetch');
if(c.type==='MemberExpression'&&idName(c.property)==='define'&&idName(c.object)==='customElements'){const b=idName(args[1])&&lookup(args[1].name,ctx.scopes);if(b?.sym&&byId.get(b.sym))byId.get(b.sym).component=true}
call(c,'call',ctx);
if(c.type!=='Identifier'&&c.type!=='Import')visit(c.type.endsWith('MemberExpression')?c.object:c,ctx);
if(c.computed)visit(c.property,ctx);args.forEach(a=>visit(a,ctx));return}
if(t==='TaggedTemplateExpression'){call(n.tag,'call',ctx);visit(n.quasi,ctx);return}
if(t==='JSXElement'||t==='JSXFragment'){if(ctx.owner)ctx.owner.jsx=true;const name=n.openingElement?.name;
if(name&&(name.type==='JSXMemberExpression'||/^[A-Z]/.test(name.name||'')))call(name,'render',ctx);
(n.openingElement?.attributes||[]).forEach(a=>visit(a.value||a.argument,ctx));n.children.forEach(x=>visit(x,ctx));return}
// module.exports = … / exports.nome = …
if(t==='AssignmentExpression'&&n.left.type==='MemberExpression'){const o=idName(n.left.object),p=idName(n.left.property);
if(o==='module'&&p==='exports'&&!lookup(o,ctx.scopes)){if(n.right.type==='ObjectExpression')n.right.properties.forEach(x=>x.key&&out.exports.push({name:idName(x.key),line:L(x),local:idName(x.value)}));else out.exports.push({name:'default',line:L(n),local:idName(n.right)})}
else if((o==='exports'&&!lookup(o,ctx.scopes))||(n.left.object.type==='MemberExpression'&&idName(n.left.object.object)==='module'&&idName(n.left.object.property)==='exports')){
if(isFn(n.right)){const s=addSymbol('function',p,n,null,n.right);found.set(n.right,s);out.exports.push({name:p,line:L(n),local:s.id})}else out.exports.push({name:p,line:L(n),local:idName(n.right)})}
visit(n.left.object,ctx);visit(n.right,ctx);return}
// Funzione passata o assegnata senza chiamarla: è comunque un uso dimostrabile.
if(t==='Identifier'){const b=lookup(n.name,ctx.scopes);if(b?.sym&&byId.has(b.sym))ref(ctx.owner,L(n),'use',{sym:b.sym});else if(b?.imp!==undefined&&b.name!=='*')ref(ctx.owner,L(n),'use',{imp:b.imp,name:b.name});return}
if(t==='MemberExpression'||t==='OptionalMemberExpression'){const b=n.object.type==='Identifier'&&lookup(n.object.name,ctx.scopes);if(b&&b.imp!==undefined&&b.name==='*'&&!n.computed){ref(ctx.owner,L(n),'use',{imp:b.imp,name:idName(n.property)});return}visit(n.object,ctx);if(n.computed)visit(n.property,ctx);return}
if(t==='ObjectProperty'||t==='ClassProperty'){if(n.computed)visit(n.key,ctx);visit(n.value,ctx);return}
if(t==='LabeledStatement'){visit(n.body,ctx);return}
if(t==='BreakStatement'||t==='ContinueStatement'||t==='MetaProperty')return;
if(t==='VariableDeclaration'){n.declarations.forEach(d=>visit(d,ctx));return}
kids(n).forEach(x=>visit(x,ctx))}
const root=new Map();declare(program.body,root,null);
const ctx={scopes:[root],owner:null,cls:null,depth:0};program.body.forEach(n=>visit(n,ctx));
for(const s of out.symbols)if(s.jsx&&s.kind!=='method'&&/^[A-Z]|^default/.test(s.name))s.component=true;
// Script classici: ciò che è in cima al file è visibile agli altri script della stessa pagina.
if(!module)out.globals.push(...out.symbols.filter(s=>!s.parent&&s.id===s.name).map(s=>s.id));
return out}
export const empty=()=>({imports:[],exports:[],symbols:[],refs:[],errors:[],unknown:[],globals:[],module:false});
