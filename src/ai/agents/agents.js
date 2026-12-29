import {S} from '../../core/state.js';
const A=(id,name,task,instructions,write=true)=>({id,name,task,instructions,model:'',context:'project',write,timeout:300});
S.ai.agents??=[A('coder','Agente di codice','code','Implementa la richiesta con modifiche minime e complete.'),
A('research','Agente di analisi','analysis','Analizza il progetto e spiega cosa trovi. Non modificare file.',false),
A('debug','Agente di debug','debug','Trova la causa degli errori e correggila.'),
A('review','Agente revisore','review','Rivedi il codice e le modifiche proposte: segnala problemi e correggili.'),
A('local','Assistente locale','simple','Rispondi in modo breve e chiaro.',false)];
const agentFor=(task,id)=>S.ai.agents.find(a=>a.id===id)||S.ai.agents.find(a=>a.task===task);
export {agentFor,A};
