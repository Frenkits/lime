// Forme e colori comuni a schermo ed esportazione. Il colore dei file segue lo Stile di LIME.
export const TYPES={folder:'Cartelle',file:'File',function:'Funzioni',method:'Metodi',class:'Classi',interface:'Interfacce',namespace:'Namespace',external:'Dipendenze esterne',unresolved:'Non risolti'};
export const EDGES={contains:'Appartenenza',defines:'Definizioni',import:'Import',reexport:'Export',asset:'Risorse',call:'Chiamate',use:'Riferimenti',render:'Componenti',extends:'Eredita',implements:'Implementa',declares:'Dichiarate'};
export const SHAPE={folder:'folder',file:'rect',function:'circle',method:'dot',class:'hexagon',interface:'hexagon',namespace:'folder',external:'diamond',unresolved:'dashed'};
export const CERTAINTY={verified:'Certa',potential:'Probabile',dynamic:'Dinamica',unknown:'Non determinabile'};
export const SYMBOL=/^(function|method|class|interface|namespace)$/;
export const colors=accent=>({bg:'#080A09',panel:'#101411',text:'#F1F5EF',muted:'#777F78',line:'#232b25',
nodes:{folder:'#8a948b',file:accent,function:'#5fd4ff',method:'#8fb8ff',class:'#d59bff',interface:'#f2a7d8',namespace:'#9fb0a3',external:'#ffb454',unresolved:'#ff7b72'},
edges:{contains:'#2c352e',defines:'#2c352e',import:'#8ea393',reexport:'#80D923',asset:'#6d7a70',call:'#5fd4ff',use:'#4b7f92',render:'#d59bff',extends:'#d59bff',implements:'#f2a7d8',declares:'#54493a'},
cycle:'#ff7b72',potential:'#ffb454',dynamic:'#e58cff',entry:'#ffffff'});
export const radius=n=>(n.in>3&&n.type!=='folder'?Math.min(7,(n.in-3)*.8):0)+(n.type==='folder'?16+Math.min(30,Math.sqrt(n.count||1)*4):n.type==='file'?13+Math.min(9,Math.sqrt(n.lines||0)/3):n.type==='method'?7:n.type==='class'||n.type==='interface'?14:n.type==='external'?12:10);
export const dashed=e=>e.certainty!=='verified';
export const edgeColor=(e,c)=>e.cycle?c.cycle:e.certainty==='potential'?c.potential:e.certainty==='dynamic'?c.dynamic:c.edges[e.type]||c.muted;
// Punti di ogni forma attorno all'origine.
export function outline(shape,r){if(shape==='diamond')return[[0,-r*1.25],[r*1.25,0],[0,r*1.25],[-r*1.25,0]];
if(shape==='hexagon')return[0,1,2,3,4,5].map(i=>[Math.cos(i*Math.PI/3)*r*1.15,Math.sin(i*Math.PI/3)*r*1.15]);
if(shape==='folder')return[[-r*1.3,-r*.8],[-r*.4,-r*.8],[-r*.15,-r*.5],[r*1.3,-r*.5],[r*1.3,r*.85],[-r*1.3,r*.85]];
if(shape==='rect'||shape==='dashed')return[[-r*1.15,-r*.8],[r*1.15,-r*.8],[r*1.15,r*.8],[-r*1.15,r*.8]];
return null}
// Colori "a calore": dal verde (poco) al rosso (tanto), rispetto al massimo della vista.
export const METRICS={type:['Tipo'],complexity:['Complessità',n=>n.maxCx??n.cx??0],coupling:['Accoppiamento',n=>(n.in||0)+(n.out||0)],shared:['Condivisione (usato da)',n=>n.in||0],libs:['Librerie esterne',n=>n.external||0]};
export function heat(metric,nodes){const value=METRICS[metric]?.[1];if(!value)return null;const max=Math.max(1,...nodes.map(value));
return n=>{if(n.type==='external'&&metric!=='shared'||n.type==='unresolved')return'#5a615b';const t=Math.min(1,value(n)/max);return'hsl('+Math.round(120-120*t)+' 75% '+Math.round(46+t*12)+'%)'}}
