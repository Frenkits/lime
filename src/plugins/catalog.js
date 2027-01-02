// Il catalogo che sta dentro l'app. Niente arriva da internet: le voci sono codice incluso in LIME.
// Per un negozio online, in futuro, basterà una seconda fonte che restituisca voci con la stessa forma.
import {EXAMPLES} from './examples.js';
const DATE='2027-01-02';
const head=h=>'/* lime-plugin '+JSON.stringify({version:'1.0.0',author:'LIME',...h})+' */\n';
const TODO=head({name:'Trova i TODO',description:'Elenca le note TODO e FIXME di tutti i file.',category:'Sviluppo',icon:'✓',permissions:['files:read'],commands:['Trova i TODO'],reasons:{'files:read':'per cercare nei file'}})+String.raw`lime.command('Trova i TODO', async () => {
  const trovati = [];
  for (const nome of await lime.files.list()) {
    const righe = (await lime.files.read(nome)).split('\n');
    righe.forEach((riga, i) => { if (/\b(TODO|FIXME)\b/.test(riga)) trovati.push(nome + ':' + (i + 1) + '  ' + riga.trim().slice(0, 120)); });
  }
  await lime.ui.log(trovati.length ? trovati.slice(0, 100).join('\n') : 'Nessun TODO.');
});
`;
const STATS=head({name:'Statistiche dei file',description:'Righe e dimensione di ogni file, dal più lungo.',category:'Produttività',icon:'Σ',permissions:['files:read'],commands:['Statistiche dei file'],reasons:{'files:read':'per contare le righe'}})+String.raw`lime.command('Statistiche dei file', async () => {
  const dati = [];
  for (const nome of await lime.files.list()) {
    const testo = await lime.files.read(nome);
    dati.push({ nome, righe: testo.split('\n').length, kb: (testo.length / 1024).toFixed(1) });
  }
  dati.sort((a, b) => b.righe - a.righe);
  await lime.ui.log(dati.map(d => d.nome + ': ' + d.righe + ' righe, ' + d.kb + ' KB').join('\n') || 'Nessun file.');
});
`;
const INDEX=head({name:'Indice delle funzioni',description:'Prepara INDICE.md con le funzioni di ogni file JavaScript e Python.',category:'Sviluppo',icon:'≡',permissions:['files:read','files:write'],commands:['Crea indice delle funzioni'],reasons:{'files:read':'per leggere il codice','files:write':'per proporre INDICE.md'}})+String.raw`lime.command('Crea indice delle funzioni', async () => {
  let testo = '# Indice delle funzioni\n';
  for (const nome of await lime.files.list()) {
    if (!/\.(m?js|ts|py)$/.test(nome)) continue;
    const codice = await lime.files.read(nome);
    const nomi = [...codice.matchAll(/^\s*(?:export\s+)?(?:async\s+)?(?:function\s+|def\s+)([\w$]+)|^\s*(?:export\s+)?const\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>/gm)].map(m => m[1] || m[2]);
    if (nomi.length) testo += '\n## ' + nome + '\n' + nomi.map(n => '- ' + n).join('\n') + '\n';
  }
  await lime.files.write('INDICE.md', testo);
});
`;
const DOCS=head({name:'Documentazione con AI',description:'Chiede al modello la documentazione del file attivo e la propone come file .md.',category:'Intelligenza artificiale',icon:'AI',permissions:['files:read','files:write','ai'],commands:['Documenta il file attivo'],reasons:{'files:read':'per leggere il file attivo','files:write':'per proporre il file di documentazione','ai':'il file attivo viene mandato al modello scelto'}})+String.raw`lime.command('Documenta il file attivo', async () => {
  const file = await lime.editor.active();
  if (!file) return lime.ui.notify('Apri prima un file.');
  const testo = await lime.ai.ask('Scrivi in italiano una breve documentazione Markdown di questo file, ' + file.name + ':\n' + file.text);
  await lime.files.write(file.name + '.md', testo);
});
`;
const TESTS=head({name:'Genera test con AI',description:'Chiede al modello dei test per il file attivo e li propone in un file a parte.',category:'Intelligenza artificiale',icon:'AI',permissions:['files:read','files:write','ai'],commands:['Genera test del file attivo'],reasons:{'files:read':'per leggere il file attivo','files:write':'per proporre il file dei test','ai':'il file attivo viene mandato al modello scelto'}})+String.raw`lime.command('Genera test del file attivo', async () => {
  const file = await lime.editor.active();
  if (!file) return lime.ui.notify('Apri prima un file.');
  const testo = await lime.ai.ask('Scrivi dei test per questo file, ' + file.name + '. Rispondi solo con il codice, senza spiegazioni:\n' + file.text);
  const punto = file.name.lastIndexOf('.');
  const nome = punto > 0 ? file.name.slice(0, punto) + '.test' + file.name.slice(punto) : file.name + '.test';
  await lime.files.write(nome, testo.replace(/^\s*\x60{3}\w*\n|\n\x60{3}\s*$/g, ''));
});
`;
const TRANSLATE=head({name:'Traduci il codice con AI',description:'Riscrive il file attivo in un altro linguaggio e lo propone come file nuovo.',category:'Intelligenza artificiale',icon:'AI',permissions:['files:read','files:write','ai'],commands:['Traduci il file attivo'],reasons:{'files:read':'per leggere il file attivo','files:write':'per proporre il file tradotto','ai':'il file attivo viene mandato al modello scelto'}})+String.raw`lime.command('Traduci il file attivo', async () => {
  const file = await lime.editor.active();
  if (!file) return lime.ui.notify('Apri prima un file.');
  const lingua = await lime.ui.ask('In quale linguaggio? (per esempio: python, typescript)');
  if (!lingua) return;
  const testo = await lime.ai.ask('Traduci questo file in ' + lingua + '. Rispondi solo con il codice:\n' + file.text);
  const estensioni = { python: 'py', typescript: 'ts', javascript: 'js', java: 'java', go: 'go', rust: 'rs' };
  const punto = file.name.lastIndexOf('.');
  const nome = (punto > 0 ? file.name.slice(0, punto) : file.name) + '.' + (estensioni[lingua.trim().toLowerCase()] || 'txt');
  await lime.files.write(nome === file.name ? 'tradotto-' + nome : nome, testo.replace(/^\s*\x60{3}\w*\n|\n\x60{3}\s*$/g, ''));
});
`;
const SUMMARY=head({name:'Riassunto del progetto',description:'Copia negli appunti nome del progetto, branch e file cambiati.',category:'Git',icon:'Gi',permissions:['info','git:read','clipboard'],commands:['Copia il riassunto'],reasons:{info:'per il nome del progetto','git:read':'per il branch e i file cambiati',clipboard:'per copiare il riassunto'}})+String.raw`lime.command('Copia il riassunto', async () => {
  const info = await lime.env.info();
  const git = await lime.git.status();
  const righe = ['Progetto: ' + info.project + ' (LIME ' + info.lime + ', ' + info.os + ')'];
  if (!git) righe.push('Git non è attivo.');
  else {
    righe.push('Branch: ' + git.branch);
    for (const f of git.changes) righe.push('- ' + f.name + ' (' + f.state + ')');
    if (!git.changes.length) righe.push('Nessuna modifica.');
  }
  await lime.clipboard.write(righe.join('\n'));
  await lime.ui.log(righe.join('\n'));
});
`;
const VERSIONS=head({name:'Controlla Node e npm',description:'Propone i comandi per vedere le versioni di Node e npm sul tuo computer. Solo nell’app desktop.',category:'Sviluppo',icon:'>_',permissions:['terminal'],commands:['Controlla le versioni'],reasons:{terminal:'per proporre node --version e npm --version'}})+String.raw`lime.command('Controlla le versioni', async () => {
  for (const comando of ['node --version', 'npm --version']) {
    if (!await lime.terminal.propose(comando)) return lime.ui.log('Comando non eseguito.');
  }
  await lime.ui.log('Guarda la scheda Locale.');
});
`;
const CATALOG=[{code:EXAMPLES['Conta righe'],category:'Produttività',icon:'#'},{code:EXAMPLES['Ordina righe'],category:'Produttività',icon:'↕'},{code:EXAMPLES['Spiega con AI'],category:'Intelligenza artificiale',icon:'AI'},
{code:TODO},{code:STATS},{code:INDEX},{code:DOCS},{code:TESTS},{code:TRANSLATE},{code:SUMMARY},{code:VERSIONS}].map(x=>({...x,date:DATE}));
export {CATALOG};
