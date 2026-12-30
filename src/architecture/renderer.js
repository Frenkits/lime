// ArchitectureRenderer: disegna su canvas ciò che riceve. Non sa nulla del codice analizzato.
import {SHAPE,colors,radius,dashed,edgeColor,outline} from './style.js';
export function draw(ctx,{nodes,edges,pos,hulls,c,scale=1,selected,near,marked,highlight,found,labels=true,box,tint}){
const seen=p=>!box||p[0]>box[0]-80&&p[0]<box[2]+80&&p[1]>box[1]-80&&p[1]<box[3]+80;
if(hulls){const groups=new Map();for(const n of nodes){const p=pos[n.id];if(!p||!n.group||n.type==='folder'||n.type==='external'||n.type==='unresolved')continue;
const g=groups.get(n.group)||[p[0],p[1],p[0],p[1]];groups.set(n.group,[Math.min(g[0],p[0]),Math.min(g[1],p[1]),Math.max(g[2],p[0]),Math.max(g[3],p[1])])}
ctx.font='600 '+Math.min(26,12/Math.min(1,scale))+"px 'IBM Plex Sans',sans-serif";ctx.textAlign='left';
for(const[name,g]of groups){ctx.beginPath();ctx.roundRect(g[0]-36,g[1]-36,g[2]-g[0]+72,g[3]-g[1]+72,14);ctx.fillStyle='rgba(255,255,255,.022)';ctx.fill();ctx.strokeStyle=c.line;ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=c.muted;ctx.fillText(name,g[0]-30,g[1]-42)}}
const focus=highlight||selected&&near&&near;
for(const e of edges){const a=pos[e.from],b=pos[e.to];if(!a||!b)continue;if(box&&Math.max(a[0],b[0])<box[0]||box&&Math.min(a[0],b[0])>box[2]||box&&Math.max(a[1],b[1])<box[1]||box&&Math.min(a[1],b[1])>box[3])continue;
const hot=highlight?highlight.has(e.from)&&highlight.has(e.to)&&e.type!=='contains':focus&&(e.from===selected||e.to===selected),structure=e.type==='contains'||e.type==='defines';
ctx.globalAlpha=focus?(hot?1:.12):structure?.7:.8;ctx.strokeStyle=hot&&!e.cycle?c.text:edgeColor(e,c);ctx.lineWidth=(hot?2.2:e.cycle?1.8:1)*(e.weight>3?1.8:1);
ctx.setLineDash(e.certainty==='dynamic'?[2,5]:dashed(e)?[6,5]:e.lazy?[12,4,2,4]:e.type==='reexport'?[10,3]:[]);
if(e.from===e.to){ctx.beginPath();ctx.arc(a[0],a[1]-20,10,0,7);ctx.stroke();continue}
// Curva leggera: due collegamenti opposti restano distinti.
const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,bend=structure?0:Math.min(30,len*.09),mx=(a[0]+b[0])/2-dy/len*bend,my=(a[1]+b[1])/2+dx/len*bend;
ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(mx,my,b[0],b[1]);ctx.stroke();
// Collegamenti raggruppati tra cartelle: un numero dice quanti sono.
if(e.weight>1&&!structure&&scale>.35){ctx.setLineDash([]);ctx.fillStyle=c.text;ctx.font="11px 'IBM Plex Sans',sans-serif";ctx.textAlign='center';ctx.fillText('×'+e.weight,(a[0]+2*mx+b[0])/4,(a[1]+2*my+b[1])/4-3)}
if(!structure&&scale>.25){const tx=b[0]-mx,ty=b[1]-my,t=Math.hypot(tx,ty)||1,ux=tx/t,uy=ty/t,r=(e.r||16)+2,x=b[0]-ux*r,y=b[1]-uy*r;ctx.setLineDash([]);ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-ux*8-uy*4,y-uy*8+ux*4);ctx.lineTo(x-ux*8+uy*4,y-uy*8-ux*4);ctx.fill()}}
ctx.setLineDash([]);
const showText=labels&&(scale>.45||nodes.length<60);
for(const n of nodes){const p=pos[n.id];if(!p||!seen(p))continue;const r=radius(n),shape=SHAPE[n.type],color=tint?tint(n):n.cycle?c.cycle:c.nodes[n.type];
ctx.globalAlpha=focus&&!(highlight||near).has(n.id)?.18:n.unused||n.isolated?.6:1;
const path=grow=>{ctx.beginPath();const pts=outline(shape,r+grow);if(pts){pts.forEach(([x,y],i)=>i?ctx.lineTo(p[0]+x,p[1]+y):ctx.moveTo(p[0]+x,p[1]+y));ctx.closePath()}else ctx.arc(p[0],p[1],r+grow,0,Math.PI*2)};
if(n.entry){path(7);ctx.strokeStyle=c.nodes.file;ctx.lineWidth=2;ctx.shadowColor=c.nodes.file;ctx.shadowBlur=18;ctx.setLineDash(n.entry==='probable'?[5,4]:[]);ctx.stroke();ctx.shadowBlur=0;ctx.setLineDash([])}
if(found?.has(n.id)){path(11);ctx.strokeStyle=c.entry;ctx.lineWidth=2.5;ctx.stroke()}
if(marked?.has(n.id)&&n.id!==selected){path(5);ctx.strokeStyle=c.text;ctx.lineWidth=1.5;ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([])}
path(0);ctx.fillStyle=c.panel;ctx.fill();ctx.globalAlpha*=tint?.55:n.type==='folder'?.13:.2;ctx.fillStyle=color;ctx.fill();ctx.globalAlpha=focus&&!(highlight||near).has(n.id)?.18:1;ctx.strokeStyle=n.id===selected?c.text:color;ctx.lineWidth=n.id===selected?3:1.6;ctx.setLineDash(shape==='dashed'||n.skip?[4,3]:[]);ctx.stroke();ctx.setLineDash([]);
if(n.errors){ctx.fillStyle=c.cycle;ctx.beginPath();ctx.arc(p[0]+r,p[1]-r*.8,4,0,7);ctx.fill()}
if(showText||n.id===selected||found?.has(n.id)||n.type==='folder'){ctx.font="12px 'IBM Plex Sans',sans-serif";ctx.textAlign='center';ctx.fillStyle=n.id===selected?c.text:'#cfd6cc';
const text=n.name.length>28?n.name.slice(0,26)+'…':n.name;ctx.fillText(text+(n.type==='folder'&&n.count?' ('+n.count+')':''),p[0],p[1]+r+14)}}
ctx.globalAlpha=1}
export function bounds(nodes,pos){const xs=[],ys=[];for(const n of nodes){const p=pos[n.id];if(p){xs.push(p[0]);ys.push(p[1])}}
return xs.length?[xs.reduce((a,b)=>Math.min(a,b))-70,ys.reduce((a,b)=>Math.min(a,b))-70,xs.reduce((a,b)=>Math.max(a,b))+70,ys.reduce((a,b)=>Math.max(a,b))+70]:[-100,-100,100,100]}
export class Renderer{
constructor(canvas,mini,{onSelect,onOpen,onMove,onHover,getAccent}){Object.assign(this,{canvas,mini,onSelect,onOpen,onMove,onHover,getAccent});this.marked=new Set();this.highlight=null;this.tint=null;this.view={nodes:[],edges:[]};this.pos={};this.k=1;this.tx=0;this.ty=0;this.selected=null;this.found=null;this.pointers=new Map();this.frame=0;this.moves=0;this.dots=null;
canvas.addEventListener('pointerdown',e=>this.down(e));canvas.addEventListener('pointermove',e=>this.move(e));canvas.addEventListener('pointerup',e=>this.up(e));canvas.addEventListener('pointercancel',e=>this.up(e));canvas.addEventListener('pointerleave',()=>this.onHover?.(null));
canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)},{passive:false});
canvas.addEventListener('dblclick',e=>{const n=this.hit(e.offsetX,e.offsetY);if(n)this.onOpen(n)});
canvas.addEventListener('keydown',e=>{const d={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];if(d){this.tx+=d[0];this.ty+=d[1]}else if(e.key==='+'||e.key==='=')this.zoom(1.2);else if(e.key==='-')this.zoom(1/1.2);else if(e.key==='0')this.fit();else return;e.preventDefault();this.paint()});
const jump=e=>{if(!this.map)return;const{b,s,ox,oy}=this.map,x=(e.offsetX-ox)/s+b[0],y=(e.offsetY-oy)/s+b[1];this.moved=true;this.tx=canvas.clientWidth/2-x*this.k;this.ty=canvas.clientHeight/2-y*this.k;this.paint()};
// La rotellina sulla mini-mappa fa lo zoom attorno al punto indicato.
mini.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(-e.deltaY*.0015));jump(e)},{passive:false});
mini.addEventListener('pointerdown',e=>{mini.setPointerCapture(e.pointerId);jump(e)});mini.addEventListener('pointermove',e=>e.buttons&&jump(e));
this.observer=new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;if(this.size&&!this.moved)this.fit();else if(this.size){this.tx+=(w-this.size[0])/2;this.ty+=(h-this.size[1])/2}else if(this.pending)this.fit();this.size=[w,h];this.paint()});this.observer.observe(canvas)}
mark(ids){this.highlight=ids?.length?new Set(ids):null;this.paint()}
set(view,pos,{keep=false}={}){this.moves++;this.view=view;this.pos=pos;this.byId=new Map(view.nodes.map(n=>[n.id,n]));for(const e of view.edges){const t=this.byId.get(e.to);if(t)e.r=radius(t)+3}
if(!this.byId.has(this.selected))this.selected=null;if(!keep)this.fit();this.select(this.selected,false)}
select(id,notify=true){this.selected=id;this.near=null;if(id&&this.byId?.has(id)){this.near=new Set([id]);for(const e of this.view.edges){if(e.from===id)this.near.add(e.to);if(e.to===id)this.near.add(e.from)}}if(notify)this.onSelect(id);this.paint()}
focus(id){const p=this.pos[id];if(!p)return false;this.k=Math.max(this.k,1);this.tx=this.canvas.clientWidth/2-p[0]*this.k;this.ty=this.canvas.clientHeight/2-p[1]*this.k;this.moved=true;this.select(id);return true}
fit(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h){this.pending=true;return}this.pending=false;this.moved=false;const b=bounds(this.view.nodes,this.pos);this.k=Math.min(1.4,w/(b[2]-b[0]),h/(b[3]-b[1]));this.tx=w/2-(b[0]+b[2])/2*this.k;this.ty=h/2-(b[1]+b[3])/2*this.k;this.paint()}
zoom(f,x=this.canvas.clientWidth/2,y=this.canvas.clientHeight/2){const k=Math.max(.02,Math.min(4,this.k*f));this.tx=x-(x-this.tx)*k/this.k;this.ty=y-(y-this.ty)*k/this.k;this.k=k;this.moved=true;this.paint()}
hit(x,y){const wx=(x-this.tx)/this.k,wy=(y-this.ty)/this.k;let best=null,d=Infinity;for(const n of this.view.nodes){const p=this.pos[n.id];if(!p)continue;const q=Math.hypot(p[0]-wx,p[1]-wy),r=Math.max(radius(n)+5,12/this.k);if(q<r&&q<d){best=n;d=q}}return best}
down(e){this.onHover?.(null);this.canvas.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
if(this.pointers.size===1){const n=this.hit(e.offsetX,e.offsetY);this.drag={node:n,x:e.offsetX,y:e.offsetY,moved:false,add:e.shiftKey||e.ctrlKey||e.metaKey}}else this.drag=null}
move(e){const old=this.pointers.get(e.pointerId);if(!old){if(e.pointerType==='mouse')this.onHover?.(this.hit(e.offsetX,e.offsetY),e.offsetX,e.offsetY);return}const now=[e.offsetX,e.offsetY];
if(this.pointers.size===2){const other=[...this.pointers].find(([id])=>id!==e.pointerId)[1],a=Math.hypot(old[0]-other[0],old[1]-other[1]),b=Math.hypot(now[0]-other[0],now[1]-other[1]);if(a)this.zoom(b/a,(now[0]+other[0])/2,(now[1]+other[1])/2);this.tx+=(now[0]-old[0])/2;this.ty+=(now[1]-old[1])/2}
else if(this.drag){const d=this.drag;if(!d.moved&&Math.hypot(now[0]-d.x,now[1]-d.y)<5)return;d.moved=true;this.moved=true;
if(d.node){this.moves++;const p=this.pos[d.node.id];p[0]+=(now[0]-old[0])/this.k;p[1]+=(now[1]-old[1])/this.k}else{this.tx+=now[0]-old[0];this.ty+=now[1]-old[1]}}
this.pointers.set(e.pointerId,now);this.paint()}
up(e){this.pointers.delete(e.pointerId);const d=this.drag;this.drag=null;if(!d)return;if(d.moved){if(d.node)this.onMove?.();return}
const id=d.node?.id||null;this.highlight=null;
// Maiusc o Ctrl + clic: selezione multipla.
if(d.add&&id){if(!this.marked.size&&this.selected)this.marked.add(this.selected);this.marked.has(id)?this.marked.delete(id):this.marked.add(id)}else this.marked=new Set();this.select(id)}
paint(){if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.render()})}
render(){const{canvas:cv}=this,w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const dpr=devicePixelRatio||1;
if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
const ctx=cv.getContext('2d'),c=colors(this.getAccent());ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.setTransform(dpr*this.k,0,0,dpr*this.k,dpr*this.tx,dpr*this.ty);
const box=[-this.tx/this.k,-this.ty/this.k,(w-this.tx)/this.k,(h-this.ty)/this.k];
draw(ctx,{...this.view,pos:this.pos,c,scale:this.k,selected:this.selected,near:this.near,marked:this.marked,highlight:this.highlight,found:this.found,box,tint:this.tint});this.minimap(c,box)}
// Mini-mappa: i punti stanno su un disegno a parte, rifatto solo se cambiano; spostandosi si ridisegna solo il riquadro.
minimap(c,box){const m=this.mini,w=m.clientWidth,h=m.clientHeight;if(!w)return;const dpr=devicePixelRatio||1,W=Math.round(w*dpr),H=Math.round(h*dpr);
const key=[this.view,this.pos,this.found,this.tint,this.selected,this.marked,this.moves,W,H,this.getAccent()];
if(!this.dots||key.some((v,i)=>v!==this.dotsKey[i])){this.dotsKey=key;this.miniPoints(c,w,h,dpr,W,H)}
if(m.width!==W||m.height!==H){m.width=W;m.height=H}const g=m.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
// La zona visibile resta sempre dentro i bordi, anche quando vedi più di tutta la mappa.
const{b,s,ox,oy}=this.map,fit=(v,max)=>Math.max(1,Math.min(max-1,v)),span=(a,z,max)=>{let x=fit(a,max),y=fit(z,max);if(y-x<6){x=fit((x+y)/2-3,max-6);y=x+6}return[x,y]};
const[x0,x1]=span(ox+(box[0]-b[0])*s,ox+(box[2]-b[0])*s,w),[y0,y1]=span(oy+(box[1]-b[1])*s,oy+(box[3]-b[1])*s,h);
// Tinta sotto i punti (non ne cambia il colore), poi i punti già pronti, poi il bordo.
g.fillStyle=this.getAccent();g.globalAlpha=.14;g.fillRect(x0,y0,x1-x0,y1-y0);g.globalAlpha=1;g.setTransform(1,0,0,1,0,0);g.drawImage(this.dots,0,0);g.setTransform(dpr,0,0,dpr,0,0);g.strokeStyle=this.getAccent();g.lineWidth=1.5;g.strokeRect(x0,y0,x1-x0,y1-y0);this.view_box=[x0,y0,x1,y1]}
miniPoints(c,w,h,dpr,W,H){const d=this.dots??=document.createElement('canvas');d.width=W;d.height=H;const g=d.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
const b=bounds(this.view.nodes,this.pos),s=Math.min(w/(b[2]-b[0]),h/(b[3]-b[1])),ox=(w-(b[2]-b[0])*s)/2,oy=(h-(b[3]-b[1])*s)/2;this.map={b,s,ox,oy};
const at=n=>{const p=this.pos[n.id];return p&&[ox+(p[0]-b[0])*s,oy+(p[1]-b[1])*s]},r=this.view.nodes.length>300?1.5:2.8,special=[];
for(const n of this.view.nodes){const p=at(n);if(!p)continue;const q=n.type==='folder'?r*1.6:r;g.fillStyle=this.tint?this.tint(n):n.cycle?c.cycle:c.nodes[n.type];g.fillRect(p[0]-q,p[1]-q,q*2,q*2);
if(this.found?.has(n.id)||n.id===this.selected||this.marked.has(n.id))special.push([n,p])}
// Prima i risultati della ricerca, poi la selezione: la selezione resta sempre sopra.
const ring=(p,color,radius)=>{g.beginPath();g.arc(p[0],p[1],radius,0,Math.PI*2);g.strokeStyle=color;g.lineWidth=2;g.stroke()};
for(const[n,p]of special)if(this.found?.has(n.id))ring(p,c.potential,r+3);
for(const[n,p]of special)if(n.id===this.selected||this.marked.has(n.id))ring(p,c.text,r+5)}
destroy(){this.observer.disconnect();cancelAnimationFrame(this.frame)}}
