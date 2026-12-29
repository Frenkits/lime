import {empty} from './javascript.js';
export function parseJSON(code,{name=''}={}){const out=empty();let data;
try{data=JSON.parse(code)}catch(e){// tsconfig e simili ammettono commenti
if(!/(^|\/)(tsconfig|jsconfig)[^/]*\.json$/.test(name))out.errors.push({line:1,message:'JSON non valido: '+e.message});return out}
if(/(^|\/)package\.json$/.test(name)&&data&&typeof data==='object'){
const deps=[];for(const[key,type]of[['dependencies','runtime'],['devDependencies','sviluppo'],['peerDependencies','peer'],['optionalDependencies','opzionale']])for(const[n,v]of Object.entries(data[key]||{}))deps.push({name:n,version:String(v),type});
const entries=[data.main,data.module,data.browser,...(typeof data.bin==='string'?[data.bin]:Object.values(data.bin||{}))].filter(x=>typeof x==='string');
for(const s of Object.values(data.scripts||{}))for(const m of String(s).matchAll(/(?:^|[\s=])((?:\.\/)?[\w@./-]+\.[cm]?[jt]sx?)(?=$|\s)/g))entries.push(m[1]);
out.pkg={deps,entries}}
return out}
