// Claude integrato, disponibile solo quando LIME gira come pagina su claude.ai.
let sample=null;
const setSample=s=>{sample=s},hasSample=()=>!!sample;
async function listModels(){return[{id:'Claude (pagina)',caps:{}}]}
async function chat(c,{system,prompt}){if(!sample)throw new Error('Claude integrato non disponibile qui.');const r=await sample(system+'\n\n'+prompt,{cache:false});return{text:r.text,truncated:r.truncated,usage:{}}}
export {setSample,hasSample,listModels,chat};
