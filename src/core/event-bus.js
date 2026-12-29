const L={};
const on=(e,f)=>(L[e]??=[]).push(f);
const emit=(e,d)=>(L[e]||[]).forEach(f=>{try{f(d)}catch(x){console.error(e,x)}});
const render=()=>emit('render'),side=()=>emit('side'),bottom=()=>emit('panel');

export {L,on,emit,render,side,bottom};
