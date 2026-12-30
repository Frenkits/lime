import {el} from '../ui/components.js';
// Confronto riga per riga. Non restituisce mai "tutto uguale" se i testi sono diversi:
// quando un tratto è troppo grande da allineare, lo mostra come vecchio tolto e nuovo aggiunto.
const LIMIT=4e6;
function diff(a,b){a=a.split('\n');b=b.split('\n');const r=[];r.coarse=false;compare(a,0,a.length,b,0,b.length,r);return r}
function compare(a,i,n,b,j,m,r){
while(i<n&&j<m&&a[i]===b[j]){r.push([' ',a[i]]);i++;j++}
const tail=[];while(i<n&&j<m&&a[n-1]===b[m-1]){tail.push([' ',a[n-1]]);n--;m--}
if(i===n)for(;j<m;j++)r.push(['+',b[j]]);else if(j===m)for(;i<n;i++)r.push(['-',a[i]]);
else if((n-i)*(m-j)<=LIMIT)table(a.slice(i,n),b.slice(j,m),r);
else{const marks=anchors(a,i,n,b,j,m);
if(marks.length){for(const[x,y]of marks){compare(a,i,x,b,j,y,r);r.push([' ',a[x]]);i=x+1;j=y+1}compare(a,i,n,b,j,m,r)}
else{r.coarse=true;for(;i<n;i++)r.push(['-',a[i]]);for(;j<m;j++)r.push(['+',b[j]])}}
for(let k=tail.length;k--;)r.push(tail[k])}
// Allineamento preciso (sottosequenza comune più lunga).
function table(a,b,r){const w=b.length+1,t=new Int32Array((a.length+1)*w);
for(let i=a.length;i--;)for(let j=b.length;j--;)t[i*w+j]=a[i]===b[j]?t[(i+1)*w+j+1]+1:Math.max(t[(i+1)*w+j],t[i*w+j+1]);
let i=0,j=0;while(i<a.length||j<b.length){if(i<a.length&&a[i]===b[j]){r.push([' ',a[i++]]);j++}else if(j<b.length&&(i>=a.length||t[i*w+j+1]>=t[(i+1)*w+j]))r.push(['+',b[j++]]);else r.push(['-',a[i++]])}}
// Per i file grandi: le righe che compaiono una volta sola da entrambe le parti fanno da punti fermi.
function anchors(a,i,n,b,j,m){const seen=new Map();
for(let x=i;x<n;x++){const s=seen.get(a[x]);if(s)s.na++;else seen.set(a[x],{na:1,nb:0,x,y:0})}
for(let y=j;y<m;y++){const s=seen.get(b[y]);if(s){s.nb++;s.y=y}}
const pairs=[...seen.values()].filter(s=>s.na===1&&s.nb===1).sort((p,q)=>p.x-q.x);
// Tra le coppie si tiene la serie più lunga che avanza in entrambi i testi.
const ends=[],back=[];pairs.forEach((p,k)=>{let lo=0,hi=ends.length;while(lo<hi){const h=lo+hi>>1;if(pairs[ends[h]].y<p.y)lo=h+1;else hi=h}back[k]=lo?ends[lo-1]:-1;ends[lo]=k});
const out=[];for(let k=ends.length?ends[ends.length-1]:-1;k>=0;k=back[k])out.push([pairs[k].x,pairs[k].y]);return out.reverse()}
// Le righe da mostrare. Nei file lunghi quelle uguali lontane dalle modifiche si riassumono.
const SHOWN=4000;
function diffNodes(before,after){const d=diff(before,after),changed=d.reduce((s,x)=>s+(x[0]!==' '),0),out=[];
if(d.coarse)out.push(el('small','File troppo grande per allineare tutte le righe: in questo tratto vedi il testo vecchio tolto e poi quello nuovo.'));
if(before!==after&&!changed)out.push(el('small','Il contenuto è cambiato ma le righe risultano uguali: controlla gli a capo.'));
const near=new Uint8Array(d.length);const long=d.length>300;
if(long)d.forEach((x,i)=>{if(x[0]!==' ')near.fill(1,Math.max(0,i-3),i+4)});
if(long&&changed)out.push(el('small',changed+' righe cambiate; delle altre mostro solo quelle vicine.'));
let shown=0,i=0;
for(;i<d.length&&shown<SHOWN;){if(long&&!near[i]){let k=i;while(k<d.length&&!near[k])k++;out.push(el('small','… '+(k-i)+' righe uguali'));i=k;continue}
const[s,l]=d[i++];out.push(el('pre',s+' '+l,null,s==='+'?'add':s==='-'?'del':''));shown++}
const rest=d.slice(i).reduce((s,x)=>s+(x[0]!==' '),0);
if(rest)out.push(el('small','ATTENZIONE: ci sono altre '+rest+' righe cambiate che qui non sono mostrate.','','del'));
return out}

export {diff,diffNodes};
