// I passi semplici sono stringhe (come sempre); quelli con impostazioni sono oggetti {t:...}.
const STEPS={check:'Controlla errori',run:'Esegui il file',fix:'Se ci sono errori, proponi correzione AI',review:'Revisione AI',snap:'Crea snapshot'};
const BLOCKS={if:'Se / altrimenti',each:'Per ogni file',repeat:'Ripeti',set:'Variabile',log:'Scrivi nel registro',ai:'Richiesta all’AI',commit:'Commit Git',call:'Usa un’altra automazione',plugin:'Comando di un plugin',stop:'Ferma qui'};
const CONDS={errors:'ci sono errori',noerrors:'non ci sono errori',contains:'il file contiene',ends:'il nome del file finisce con',equals:'la variabile è uguale a',greater:'la variabile è maggiore di'};
const TRIG={save:'Al salvataggio',run:'All’esecuzione',manual:'Manuale',timer:'Ogni 5 minuti'};
const blank=t=>({if:{t,cond:{type:'errors',name:'',value:''},then:[],else:[]},each:{t,ext:'.js',do:[]},repeat:{t,times:3,until:'',do:[]},set:{t,name:'conta',op:'=',value:'0'},log:{t,text:'{{file}}: {{errori}} errori'},ai:{t,prompt:''},commit:{t,message:'Salvato {{file}}'},call:{t,flow:''},plugin:{t,id:'',command:''},stop:{t}})[t]??t;
// Ripulisce i passi arrivati da un file importato.
function clean(steps,depth=0){if(!Array.isArray(steps)||depth>5)return[];const str=(v,max=500)=>typeof v==='string'?v.slice(0,max):'';
return steps.slice(0,50).map(s=>{if(typeof s==='string')return Object.hasOwn(STEPS,s)?s:null;if(!s||!Object.hasOwn(BLOCKS,s.t))return null;const t=s.t;
if(t==='if')return{t,cond:{type:Object.hasOwn(CONDS,s.cond?.type)?s.cond.type:'errors',name:str(s.cond?.name,40),value:str(s.cond?.value)},then:clean(s.then,depth+1),else:clean(s.else,depth+1)};
if(t==='each')return{t,ext:str(s.ext,20),do:clean(s.do,depth+1)};
if(t==='repeat')return{t,times:Math.min(20,Math.max(1,Math.floor(+s.times)||1)),until:s.until==='noerrors'?'noerrors':'',do:clean(s.do,depth+1)};
if(t==='set')return{t,name:str(s.name,40),op:s.op==='+'?'+':'=',value:str(s.value)};
const o=blank(t);for(const k of Object.keys(o))if(k!=='t')o[k]=str(s[k]);return o}).filter(Boolean)}
const describe=steps=>steps.map(s=>typeof s==='string'?STEPS[s]:s.t==='if'?'se '+CONDS[s.cond.type]+(s.cond.value?' '+s.cond.value:''):s.t==='each'?'per ogni file '+(s.ext||''):s.t==='repeat'?'ripeti '+s.times+' volte':BLOCKS[s.t]).join(', poi ')||'nessun passo';
const G=(name,trigger,ext,steps)=>({name,trigger,ext,steps});
const TEMPLATES={
'Vuota':G('Nuova automazione','manual','',[]),
'Guardiano del salvataggio':G('Guardiano','save','.js',['check','run',{t:'if',cond:{type:'errors',name:'',value:''},then:['fix'],else:[]}]),
'Controlla tutti i file JavaScript':G('Controllo completo','manual','',[{t:'set',name:'rotti',op:'=',value:'0'},{t:'each',ext:'.js',do:['check',{t:'if',cond:{type:'errors',name:'',value:''},then:[{t:'set',name:'rotti',op:'+',value:'1'}],else:[]}]},{t:'log',text:'{{progetto}}: {{rotti}} file con errori'}]),
'Commit se non ci sono errori':G('Commit sicuro','save','.js',['check',{t:'if',cond:{type:'noerrors',name:'',value:''},then:[{t:'commit',message:'Salvato {{file}}'}],else:[{t:'log',text:'Niente commit: {{errori}} errori in {{file}}'}]}]),
'Snapshot e revisione AI':G('Revisione','manual','',['snap','review'])};
export {STEPS,BLOCKS,CONDS,TRIG,TEMPLATES,blank,clean,describe};
