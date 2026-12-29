const EXAMPLES={
'Conta righe':`/* lime-plugin {"name":"Conta righe","description":"Conta righe e parole di tutti i file.","permissions":["files:read"],"commands":["Conta righe"]} */
lime.command('Conta righe', async () => {
  let righe = 0, parole = 0;
  for (const nome of await lime.files.list()) {
    const testo = await lime.files.read(nome);
    righe += testo.split('\\n').length;
    parole += testo.split(/\\s+/).filter(Boolean).length;
  }
  await lime.ui.log(righe + ' righe, ' + parole + ' parole');
});
`,
'Ordina righe':`/* lime-plugin {"name":"Ordina righe","description":"Mette in ordine alfabetico le righe del file attivo.","permissions":["files:read","files:write"],"commands":["Ordina righe del file attivo"]} */
lime.command('Ordina righe del file attivo', async () => {
  const file = await lime.editor.active();
  if (!file) return lime.ui.notify('Apri prima un file.');
  const righe = file.text.replace(/\\n$/, '').split('\\n').sort((a, b) => a.localeCompare(b));
  await lime.files.write(file.name, righe.join('\\n') + '\\n');
});
`,
'Spiega con AI':`/* lime-plugin {"name":"Spiega con AI","description":"Chiede al modello di spiegare il file attivo.","permissions":["files:read","ai"],"commands":["Spiega il file con AI"]} */
lime.command('Spiega il file con AI', async () => {
  const file = await lime.editor.active();
  if (!file) return lime.ui.notify('Apri prima un file.');
  await lime.ui.log(await lime.ai.ask('Spiega in poche righe questo file, ' + file.name + ':\\n' + file.text));
});
`};
const STARTER=`/* lime-plugin {"name":"Il mio plugin","description":"Saluta e conta i file.","permissions":["files:read"],"commands":["Saluta"]} */
// Cambia nome, permessi e comandi qui sopra, poi: Plugin > Installa il file attivo.
// Funzioni: lime.files.list/read/write, lime.editor.active, lime.ui.log/notify/ask,
// lime.ai.ask, lime.storage.get/set. Non ci sono pagina, internet o localStorage.
lime.command('Saluta', async () => {
  const nome = await lime.ui.ask('Come ti chiami?');
  const file = await lime.files.list();
  await lime.ui.log('Ciao ' + (nome || 'tu') + ', il progetto ha ' + file.length + ' file.');
});
`;
export {EXAMPLES,STARTER};
