// Confronto delle modifiche: anche con file grandi non deve mai sembrare tutto uguale.
import assert from 'node:assert';
import {diff} from './src/ai/diff-manager.js';
const ok=(n,v)=>{console.log(n,!!v);assert(v,n)};
const lines=n=>Array.from({length:n},(_,i)=>'riga '+i);
const changes=d=>d.filter(x=>x[0]!==' ');
// Ricostruisce i due testi dal confronto: se tornano, il confronto è fedele.
const faithful=(a,b,d)=>d.filter(x=>x[0]!=='+').map(x=>x[1]).join('\n')===a&&d.filter(x=>x[0]!=='-').map(x=>x[1]).join('\n')===b;
for(const n of [10,1100,20000]){const a=lines(n),b=[...a];b[n>>1]='CAMBIATA';const A=a.join('\n'),B=b.join('\n'),d=diff(A,B);ok(n+' righe: una modifica',changes(d).length===2&&faithful(A,B,d)&&!d.coarse)}
{const a=lines(8000),b=[...a];b[5]='inizio';b.splice(4000,3);b[7900]='fine';b.push('in coda');const A=a.join('\n'),B=b.join('\n'),d=diff(A,B);ok('modifiche lontane in un file grande',changes(d).length<20&&faithful(A,B,d))}
{const A=Array(5000).fill('a').join('\n'),B=Array(5000).fill('b').join('\n'),d=diff(A,B);ok('troppo grande da allineare: si vede comunque e lo dice',d.coarse&&changes(d).length===10000&&faithful(A,B,d))}
{let good=true;for(let t=0;t<300;t++){const r=()=>Array.from({length:Math.random()*30|0},()=>'abcd'[Math.random()*4|0]).join('\n'),A=r(),B=r();good&&=faithful(A,B,diff(A,B))}ok('300 confronti casuali fedeli',good)}
