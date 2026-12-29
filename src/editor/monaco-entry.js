// Pacchetto separato: si carica dopo l'avvio, così l'app parte subito.
import * as monaco from 'monaco-editor/esm/vs/editor/editor.main.js';
const WORKER={json:'json',css:'css',scss:'css',less:'css',html:'html',handlebars:'html',razor:'html',typescript:'ts',javascript:'ts'};
self.MonacoEnvironment={getWorker:(_,label)=>new Worker('monaco/'+(WORKER[label]||'editor')+'.worker.js')};
self.limeMonaco=monaco;
