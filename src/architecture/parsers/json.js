import {empty} from './javascript.js';
export function parseJSON(code,{name=''}={}){const out=empty();let data;
try{data=JSON.parse(code)}catch(e){// tsconfig e simili ammettono commenti
if(!/(^|\/)(tsconfig|jsconfig)[^/]*\.json$/.test(name))out.errors.push({line:1,message:'JSON non valido: '+e.message});return out}
if(/(^|\/)package\.json$/.test(name)&&data&&typeof data==='object'){
const deps=[];for(const[key,type]of[['dependencies','runtime'],['devDependencies','sviluppo'],['peerDependencies','peer'],['optionalDependencies','opzionale']])for(const[n,v]of Object.entries(data[key]||{}))deps.push({name:n,version:String(v),type});
const entries=[data.main,data.module,data.browser,...(typeof data.bin==='string'?[data.bin]:Object.values(data.bin||{}))].filter(x=>typeof x==='string');
for(const s of Object.values(data.scripts||{}))for(const m of String(s).matchAll(/(?:^|[\s=])((?:\.\/)?[\w@./-]+\.[cm]?[jt]sx?)(?=$|\s)/g))entries.push(m[1]);
out.pkg={deps,entries}}
// package-lock.json: versioni davvero installate e chi richiede cosa.
if(/(^|\/)package-lock\.json$/.test(name)&&data&&typeof data==='object'){const packages={};
const add=(path,p)=>{const i=path.lastIndexOf('node_modules/');if(i<0||!p?.version)return;const n=path.slice(i+13),e=packages[n]??={versions:[],deps:[]};
if(!e.versions.includes(p.version))e.versions.push(p.version);if(i===0){e.version=p.version;e.deps=Object.keys({...p.dependencies,...p.requires,...p.optionalDependencies}).filter(x=>typeof x==='string')}};
if(data.packages)for(const[k,p]of Object.entries(data.packages))add(k,p);
else for(const[k,p]of Object.entries(data.dependencies||{}))add('node_modules/'+k,p);
out.lock={packages}}
return out}
