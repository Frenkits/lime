# LIME

*Your Code. Your Intelligence. Your Rules.*

LIME è un editor di codice che funziona nel browser e si installa come un'app. Ha un editor multi-file, un'AI a scelta tua (anche locale), automazioni, un terminale di progetto e una dashboard.

## Indice
- [Avvio e installazione](#avvio-e-installazione)
- [Primi passi](#primi-passi)
- [La finestra](#la-finestra)
- [Progetti](#progetti)
- [Editor e file](#editor-e-file)
- [Architecture Map](#architecture-map)
- [Git](#git)
- [Plugin](#plugin)
- [Eseguire il codice](#eseguire-il-codice)
- [Terminale](#terminale)
- [Intelligenza artificiale](#intelligenza-artificiale)
- [Automazioni](#automazioni)
- [Command Center](#command-center)
- [Comandi e scorciatoie](#comandi-e-scorciatoie)
- [Snapshot, backup e dati](#snapshot-backup-e-dati)
- [Pubblicazione e aggiornamenti](#pubblicazione-e-aggiornamenti)
- [Sviluppo](#sviluppo)
- [Cosa LIME non fa ancora](#cosa-lime-non-fa-ancora)

## Avvio e installazione

**Dal web** (dopo la pubblicazione): apri `https://TUONOME.github.io/lime/` con Chrome o Edge e scegli **Installa** nella barra degli indirizzi. Poi LIME si avvia dal menu Start come un normale programma. Su Mac con Safari: **File → Aggiungi al Dock**.

**In locale** (serve [Node.js](https://nodejs.org)):

```bat
npm ci
npm run build
npx http-server dist -p 5500
```

Poi apri `http://localhost:5500` e lascia aperta la finestra del prompt.

L'app si apre anche offline, dopo il primo avvio. L'AI cloud richiede internet.

## App desktop (Windows, Linux, Mac)

La stessa LIME, come programma per computer. La versione web resta com'è.

**Ottenere il programma di installazione**
1. Pubblica le modifiche su GitHub.
2. Crea un tag (`git tag v1.2.0`, poi `git push origin v1.2.0`) oppure apri **Actions → App desktop → Run workflow**. Prima vengono eseguite le prove: se una fallisce (dopo un secondo tentativo), il programma non viene creato.
3. Quando è finito (spunta verde): con un **tag** gli installer compaiono nella pagina **Releases** del repository, da scaricare direttamente. Con **Run workflow** non si pubblica niente: sono tra gli **Artifacts**, in fondo all'esecuzione.
4. Avvia il file `LIME-Setup-….exe` (il numero è quello di `package.json`, che deve essere uguale al tag).

Il programma non è firmato con un certificato: Windows può mostrare "Windows ha protetto il PC". Premi **Ulteriori informazioni → Esegui comunque** solo se il file viene dal tuo repository.

**I tuoi progetti:** l'app ha dati suoi e parte vuota. Nel browser premi **App → Salva una copia di tutto**, poi nell'app **App → Ripristina una copia**. Nel browser non cambia niente. Chiavi e token non sono nella copia: inseriscili di nuovo.

**Chiavi:** nell'app, in **AI → Provider**, puoi scegliere **Ricorda su questo computer**: restano cifrate dal sistema operativo. **Dimentica tutte** le cancella.

**Aggiornamenti:** all'avvio e una volta al giorno l'app chiede a GitHub il numero dell'ultima versione. Se ce n'è una più nuova compare **Aggiorna** in alto, che apre la pagina di download nel browser: scarichi e installi sopra la vecchia. LIME non scarica e non installa niente da solo e non manda file né chiavi (GitHub vede la richiesta e il tuo indirizzo IP). Si spegne dal menu **App**.

**Differenze dal web:** nell'anteprima `prompt()` non è disponibile.

### Terminale Locale

Nel pannello in basso ci sono due terminali distinti: **Terminale** è la Sandbox di sempre (lavora solo sui file del progetto), **Locale** esegue comandi veri sul tuo computer e c'è solo nell'app.

1. Apri la scheda **Locale** e premi **Attiva il Terminale Locale**.
2. Leggi l'avviso, premi **Attiva** e scegli la cartella di lavoro.
3. Scrivi un comando (es. `npm -v`) e premi Invio. LIME chiede conferma: **Esegui una volta**, **Consenti per questa sessione** (solo quel comando preciso, in quella cartella) o **Annulla**.

- Se un programma fa una domanda, scrivi la risposta nella stessa casella. **Ferma** o **Ctrl+C** lo chiudono insieme ai processi che ha avviato.
- **+** apre altri terminali; sotto c'è l'elenco dei processi attivi. **Permessi** mostra i comandi consentiti e li revoca. **Strumenti** dice quali tra node, npm, python, pip e git sono installati.
- `cd` si muove solo dentro la cartella scelta. I comandi invece, una volta confermati, hanno i permessi del tuo utente: la cartella è il punto di partenza, non una gabbia.
- Chiudendo l'app, ricaricandola o premendo **Spegni** i programmi vengono chiusi, i permessi cancellati e il terminale torna spento.
- AI, automazioni, anteprima e codice Python non possono usarlo. Un plugin può solo **proporre** un comando (vedi [Plugin](#plugin)): lo confermi tu ogni volta.
- Non è un terminale completo: i programmi a tutto schermo (editor testuali, menu con le frecce) non funzionano. Usa le opzioni senza domande, per esempio `npm init -y`.
- I file della cartella non compaiono nell'Explorer di LIME: arriveranno con il collegamento alle cartelle (fase 3).

**Per chi sviluppa:** `npm run desktop` avvia l'app, `npm run pacchetto` crea l'installer in `release/`, `npm run test:desktop` la prova.

## Primi passi

1. Apri `main.js`, cambia qualcosa e premi **Esegui**. Il risultato compare in **Console**.
2. Premi **Ctrl+S**. Parte l'automazione già pronta, *Guardiano del salvataggio*.
3. Premi **AI** in alto, collega un provider e scegli il modello.
4. Premi **Ctrl+K** e scrivi cosa vuoi, per esempio "aggiungi una funzione per la media".
5. Controlla le differenze in **Attività AI**, poi **Applica modifiche** o **Scarta**.

## La finestra

**Barra in alto**

| Elemento | Cosa fa |
|---|---|
| Command Center | Apre o chiude la dashboard |
| Selettore modello | Sceglie il modello AI, con provider, tipo di connessione e stato |
| Auto | Compare quando il routing automatico è attivo |
| AI | Provider, modelli locali, agenti, consumi |
| App | Esporta, importa, aggiornamenti, installazione |
| Aggiorna | Compare quando c'è una versione nuova |
| Salva / Esegui | Salva il file attivo / avvia il progetto |
| Comandi | Apre la Command Palette |
| ☰ | Mostra o nasconde la barra laterale |

**Barra laterale** (tre gruppi: Codice, Progetto, Strumenti)

| Scheda | Cosa fa |
|---|---|
| Explorer | Apre, crea (**Nuovo file**) ed elimina (**×**) i file |
| Cerca | Cerca testo in tutti i file; un clic porta alla riga |
| Architecture Map | Mappa interattiva dell’architettura del progetto |
| Git | Commit, branch, cronologia e GitHub |
| Plugin | Installa, scrive e avvia plugin |
| Automazioni | Crea, avvia, modifica, sospende ed elimina le automazioni |
| Snapshot | Crea e ripristina copie del progetto |
| Stile | Cambia colore principale e dimensione del codice |

**Pannello in basso**: Console, Terminale, Locale, Problemi, Anteprima, Attività AI, Collaborazione.

La barra laterale si allarga trascinandone l'angolo, il pannello in basso trascinando la linea sopra di esso. Il pannello in basso si chiude con **▾** e si riapre da solo quando arriva un risultato. Sugli schermi piccoli la barra laterale si apre con **☰** sopra il contenuto.

## Progetti

Puoi tenere più progetti, ognuno con i **suoi** file, schede aperte, automazioni, snapshot, attività e stile (colore, dimensione, minimappa). Si cambia dal menu accanto al logo, o dalla Command Palette scrivendo `passa a`.

- **+ Nuovo progetto…**: parte da un sito web, da uno script JavaScript o vuoto.
- **Gestisci progetti…**: apri, rinomina, duplica (senza snapshot), elimina. L'eliminazione non si può annullare.
- I file che avevi prima sono nel progetto **Il mio progetto**.
- Modelli AI, chiavi, consumi e disposizione del Command Center sono comuni a tutti i progetti.
- Finché una richiesta AI o un'automazione è in corso non si cambia progetto.
- Usa LIME in **una finestra alla volta**: se ne usi due, quella rimasta indietro smette di salvare e chiede di ricaricare.

## Editor e file

- Più file aperti in schede; **×** chiude la scheda senza eliminare il file.
- Editor **Monaco** (il motore di VS Code): colori della sintassi, completamento automatico, errori in tempo reale (anche in Problemi), multi-cursore (**Alt+clic**), chiusura dei blocchi.
- **Ctrl+F** trova, **Ctrl+H** sostituisce, **Shift+Alt+F** formatta, **Ctrl+Shift+O** va al simbolo, **F2** rinomina, **F1** elenca i comandi dell'editor.
- **Stile**: minimappa e a capo automatico.
- Il completamento più ricco è per JavaScript, TypeScript, JSON, CSS e HTML; gli altri linguaggi hanno soprattutto i colori.
- Su schermi touch, o se Monaco non si carica, resta l'editor semplice.
- Le modifiche si salvano nel browser mentre scrivi. **Salva** serve anche ad avviare le automazioni "Al salvataggio".

## Architecture Map

Nella barra laterale, **Architecture Map** analizza i file del progetto e li disegna come un grafo. Al primo uso premi **Analyze Project**; poi la mappa si aggiorna da sola a ogni modifica e rilegge solo i file cambiati. L’analisi gira in un processo separato, quindi l’interfaccia non si blocca.

### Le viste

| Vista | Cosa mostra |
| --- | --- |
| Overview | Cartelle e file; nei progetti grandi le cartelle si aprono con un doppio clic |
| File Map | File e dipendenze, raggruppati per cartella |
| Function Map | Funzioni, metodi, classi, interfacce e chiamate |
| Dependency Map | Dipendenze interne ed esterne |
| Component Map | Classi, componenti (React e Vue) e moduli |
| Entry Points | I punti di ingresso e ciò che raggiungono |

### Muoversi

- La barra ha i comandi più usati e quattro menu: **Vista** (Reset, vicinato, disposizione, colori), **Analisi** (salute, problemi, impatto, confronto, aggiornamento), **AI** (azioni pronte) ed **Esporta**.
- Rotella o due dita per lo zoom, trascina lo sfondo o i nodi, mini-mappa, **Adatta**, **Reset**. Da tastiera: frecce, `+`, `-`, `0`.
- **Mini-mappa del codice** (nell'editor completo): accesa di serie, **⤢** cambia grandezza e **×** la nasconde; LIME ricorda la scelta. Segna errori (rosso), avvisi (arancione), selezione (bianco), risultati di **Cerca** (viola) e, sul bordo, le righe nuove (verde) e cambiate (azzurro) rispetto all'ultimo commit. In **Stile** scegli lettere o blocchetti. Se la finestra è stretta si nasconde da sola.
- **Cerca** mostra i primi 200 risultati e dice quanti sono in tutto.
- **Spazio:** i file dei progetti stanno nella memoria grande del browser (IndexedDB), quindi si possono superare i 5 MB. Finché sono piccoli (circa 2 MB) restano anche nel vecchio posto.
- **Python**: scrivi file `.py` e premi **Esegui** (o `run file.py` nel Terminale). Gira nel browser con Pyodide: la prima volta si scaricano alcuni MB, poi funziona anche senza internet. `print` ed errori vanno in Console, gli errori anche in Problemi (clic per andare alla riga), `input()` si scrive in un riquadro e **Ferma** chiude anche un ciclo infinito. Gli errori di sintassi sono segnati mentre scrivi; `check`, Guardiano e automazioni valgono anche per i `.py` (imposta l'estensione `.py`).
  - Il codice Python è isolato: non vede chiavi, progetti o cartella di sicurezza, non ha internet e non modifica i file del progetto.
  - Non ci sono: librerie da installare (pip, numpy…), server web (Flask, Django), finestre grafiche (tkinter), debugger per JavaScript, file veri sul PC. `input()` richiede Chrome o Edge recenti.
- **Apri dal PC** (menu **App** o Ctrl+K): scegli file o una cartella e diventano un progetto nuovo. Prima vedi quanti file entrano, quanto pesano e quali restano fuori (`node_modules`, `.git`, file non di testo o oltre 2 MB). I file con chiavi o password restano fuori se non li spunti. Gli originali vengono solo letti.
- **Apri cartella del PC** (solo app desktop): lavori sui file veri. L'elenco diventa un albero di cartelle; un pallino segna ciò che è da salvare.
  - Sul PC si scrive solo con **Ctrl+S**, **Salva tutto** (con l'elenco prima), e quando confermi di eliminare (va nel Cestino) o rinominare.
  - Se un file è cambiato fuori da LIME, ti viene chiesto quale versione tenere. Prima di sovrascrivere, LIME ne tiene una copia nei propri dati (ultime 5 per file).
  - Restano fuori `node_modules`, `.git`, ambienti Python, file non di testo o oltre 2 MB, collegamenti, e i file con chiavi o password (`.env` compreso): non entrano in LIME e nessuna AI li riceve. Limite: 3000 file o 20 MB.
  - **AI e cartella**: il modello che scegli (locale o API), la collaborazione e la Lavagna AI possono proporre file nuovi, modifiche, sottocartelle e cartelle vuote. Vedi l'elenco e il confronto; sul PC non cambia niente finché non premi **Applica e scrivi sul PC**. Lo stesso vale per le proposte dei plugin.
  - L'AI non può cancellare né rinominare. Un file cambiato fuori, o rimasto escluso, non viene sovrascritto. Una cartella vuota la elimini tu, con conferma.
  - Con un modello online, i file che l'AI legge vengono mandati a quel servizio.
- **Cartella di sicurezza** (Chrome ed Edge su computer, menu **App**): LIME ci salva da solo la copia di tutto, poco dopo le modifiche e solo mentre è aperto. Un file al giorno, gli ultimi 10; prima di sostituire la copia di oggi con una più povera la mette da parte. Niente chiavi o token di LIME.
- **I tuoi dati:** LIME chiede al browser di conservarli e, se non salvi una copia di tutto da 14 giorni, te lo ricorda.
- **Pubblicazione:** GitHub esegue tutti i test (circa 10 minuti) e pubblica solo se passano.
- **Mini-mappa di Architecture Map:** clic o trascinamento per spostarti, rotella per lo zoom. Mostra la selezione (anello bianco), i risultati della ricerca (arancione), i cicli (rosso) e segue **Colora per**. **⤢** cambia grandezza (piccola, media, grande), **×** la nasconde; LIME ricorda la scelta.
- **◀ ▶** (o `Alt`+frecce) tornano alle selezioni precedenti; in alto compare il percorso dell’elemento scelto.
- **Maiusc + clic** su due elementi, oppure **Percorso da qui verso…**, mostra il percorso che li unisce.
- **Mostra attorno alla selezione** isola i vicini; **Disposizione** (libera, a colonne, radiale, griglia) e **Colori** (per tipo, complessità, accoppiamento, condivisione, librerie) cambiano il modo di leggere la mappa.
- La **Legenda** in basso accende e spegne tipi di nodo e livelli di affidabilità. Nella barra laterale ci sono ricerca e filtri.

### Quanto è sicuro un collegamento

| Livello | Significato | Linea |
| --- | --- | --- |
| Certa | Scritta nel codice | continua |
| Probabile | Dedotta, per esempio dal nome di un metodo | tratteggiata |
| Dinamica | Decisa durante l’esecuzione: si mostrano i candidati | a punti |
| Non determinabile | Non si può sapere dal codice | tratteggiata |

### Pannelli

- **Dettagli:** righe, complessità, funzioni, import, export, chi usa l’elemento; **Apri nell’Editor** porta alla riga.
- **Salute:** punteggio da 0 a 100, media di otto metriche (cicli, accoppiamento, coesione, complessità, modularità, manutenibilità, riutilizzabilità, distribuzione delle responsabilità). Ogni metrica mostra formula, dato, affidabilità ed elementi coinvolti. Serve a confrontare il progetto con sé stesso, non è un voto assoluto.
- **Problemi:** cosa è stato trovato, dove, perché conta, come risolverlo e con che priorità.
- **Impatto:** chi dipende dall’elemento, direttamente o no, distinguendo l’impatto dimostrabile da quello ipotetico.
- **Confronta:** differenze tra due snapshot o tra uno snapshot e lo stato attuale.
- **AI:** domande libere e azioni pronte. Al modello vanno i dati della mappa, non il codice; ogni modifica resta da approvare.

Nel pannello **Problemi**, il pulsante **Controlla versioni su npm** segnala librerie vecchie o deprecate. Parte solo se lo premi e invia al registro npm soltanto i nomi delle librerie.

### Esportare

PNG, SVG, Mermaid, JSON e Markdown della vista corrente; JSON e documentazione di tutto il progetto; report HTML navigabile; report criticità; report del confronto. Il **PDF** si ottiene dalla finestra di stampa scegliendo “Salva come PDF”.

`node_modules`, `dist`, file minificati e simili sono ignorati; l’elenco si cambia nella barra laterale. Di `package-lock.json` si leggono solo le versioni installate.

### Limiti

- Linguaggi letti: JavaScript, TypeScript, Vue, HTML, CSS e JSON. Per aggiungerne altri si scrive un parser in `src/architecture/parsers/`.
- Le chiamate decise solo durante l’esecuzione (callback, `oggetto.metodo()` di tipo ignoto, nomi calcolati) non vengono collegate.
- I tipi TypeScript non vengono controllati e gli alias di `tsconfig` non vengono risolti.
- I principi SOLID non sono verificati in automatico: si possono chiedere all’AI, che deve distinguere ciò che è dimostrato.
- “Inutilizzato” e “mai richiamato” sono ipotesi: un codice può essere usato in modi che non dichiara.
- Oltre 1500 nodi in una vista vengono mostrati i più collegati.
- Funziona nell’app web o installata, non nella versione a file singolo.

## Git

Git vero (commit, branch, merge) salvato nel browser, **separato per ogni progetto**. Si apre dalla scheda **Git** a sinistra.

- **Inizializza Git**: crea il repository e il primo commit. Ti chiede il nome da scrivere nei commit.
- **Modifiche**: clicca un file per vedere le differenze, `↶` per tornare all'ultimo commit.
- **Aggiunta (git add)**: spunta i file da mettere nel prossimo commit, oppure **Aggiungi tutto**. Se non spunti niente, il commit prende tutto. Viene salvato il contenuto che il file ha al momento del commit.
- **Commit**: scrivi un messaggio e premi Invio o **Commit**.
- **Branch**: clicca **Branch: main** per crearne, cambiarli, unirli o eliminarli.
- **Conflitti**: se due branch cambiano le stesse righe, nel file compaiono `<<<<<<<`, `=======`, `>>>>>>>`. Tieni il testo giusto, cancella i segni e fai il commit. Oppure **Annulla merge**.
- **Cronologia**: gli ultimi 30 commit; cliccane uno per vedere cosa ha cambiato.
- Dal terminale: `git init`, `status`, `log`, `branch [NOME]`, `checkout NOME`, `commit -m "messaggio"`, `merge NOME`.

Per cambiare branch o fare un merge serve non avere modifiche in sospeso. Prima di sostituire i file LIME crea uno snapshot.

La cronologia sta in questo browser: non è inclusa in **Esporta progetto** né nella copia di un progetto duplicato. Il push su GitHub la mette al sicuro.

### GitHub

1. Nella scheda **Git** premi **Collega GitHub**, crea il token dal link, incollalo e premi **Collega**. Il token si dimentica quando chiudi LIME; con una passphrase viene salvato cifrato.
2. **Crea repository su GitHub**: mentre scrivi il nome LIME controlla se è libero sul tuo account. Scegli privato (consigliato) o pubblico.
3. **Push** invia i commit del branch attuale. **Pull** scarica quelli fatti altrove e li unisce.

Dal terminale: `git add FILE` o `.`, `git reset FILE`, `git push`, `git pull`, `git remote`.

- Il token va solo a `api.github.com`. I plugin non possono leggerlo. Non scriverlo in chat e non metterlo nei file del progetto.
- Il push non sovrascrive mai commit che non hai: ti chiede prima il Pull.
- **Cosa non fa:** clonare o collegare un repository già esistente, pull request, file non di testo, inviare l'eliminazione di un branch.

## Plugin

I plugin aggiungono comandi a LIME. Si gestiscono dalla scheda **Plugin**; i comandi compaiono anche nella Command Palette.

### Plugin Center
**Plugin → Apri Plugin Center** (o **Comandi → Plugin Center**).

- **Esplora**: il catalogo incluso nell'app (11 plugin), con ricerca, categorie, ordinamento e scheda di dettaglio. Non scarica niente da internet; recensioni e negozio online non ci sono.
- **Installati**: stato (attivo, disattivato, in esecuzione, con errori, mancano dipendenze), filtri, attiva, disattiva, ferma, riavvia, rimuovi e pagina di dettaglio con permessi, versioni, tempi, errori, attività e configurazione.
- **Permessi**: tutti i plugin in una tabella, con **Revoca tutti**.
- **Attività**: problemi, tempi, registro e **rapporto diagnostico** senza codice, dati, chiavi o token. La memoria del singolo plugin non si può misurare.
- **Developer Studio**: crea e prova i tuoi plugin (vedi sotto).
- **Impostazioni**: permessi di partenza, tempo massimo, pulizia del registro e dei dati dei plugin rimossi.

Nell'intestazione un plugin può indicare anche `category`, `icon` e `requires` (altri plugin necessari, per esempio `["Conta righe>=1.0.0"]`): se mancano, non parte.

- **Esempi**: Conta righe, Ordina righe, Spiega con AI.
- **Nuovo plugin**: crea un file di partenza nel progetto. Modificalo e premi **Installa il file attivo**.

### Developer Studio
- **Modelli**: saluto, vuoto, lettura dei file, proposta di modifica, uso dell'AI. Il file nasce nel progetto e si scrive nell'editor di LIME.
- **Intestazione**: nome, versione, autore, comandi, permessi e motivi si compilano da campi.
- **Controlla**: errori dell'intestazione e analisi di sicurezza. **Anteprima dell'installazione** mostra la finestra che vedrà chi lo installa.
- **Prova**: il comando gira su una copia dei file, con un'AI finta e dati vuoti. Vedi messaggi, errori, permessi usati, tempo e le modifiche che proporrebbe; nel progetto non cambia niente. Non c'è l'esecuzione passo passo. Una prova riuscita non dice che il plugin si comporta bene con un'AI vera o con altri file.
- **Esporta pacchetto** (anche firmato), **documentazione** delle funzioni e definizioni `.d.ts` da scaricare.
- **Importa un file .js o .limeplugin**: prima di installare vedi versione, analisi di sicurezza, permessi richiesti e codice.
- **Analisi di sicurezza**: cerca tentativi di usare internet, di eseguire codice creato al momento o di uscire dal recinto, chiavi scritte nel codice e parti rese illeggibili, e segnala i permessi delicati. Se trova un problema serve una conferma in più. Legge il testo senza eseguirlo: può sbagliare, e superarla **non** vuol dire che il plugin è sicuro.
- **Pacchetto `.limeplugin`**: dalla pagina del plugin, **Esporta pacchetto**. Contiene l'impronta SHA-256 del codice; se vuoi, la firma con la tua chiave. Un pacchetto alterato o con firma sbagliata non si installa. Un plugin firmato si aggiorna solo con la stessa firma. La firma dice quale chiave ha firmato, non chi è la persona; la chiave privata resta su questo computer (se cancelli i dati di LIME la perdi).
- **Permessi**: per ognuno scegli **Consenti**, **Chiedi ogni volta** o **Nega**, quando installi e poi da **Dettagli**.
- **Modifiche ai file**: un plugin le propone soltanto. Le vedi a confronto in **Attività AI** e scegli **Applica modifiche** o **Scarta**. Se il comando fallisce a metà, non viene proposto niente.
- **Aggiornare**: vedi le versioni, le novità, i permessi nuovi e cosa cambia nel codice. Dati e scelte restano, e un plugin disattivato resta disattivato. Un plugin con lo stesso nome ma di un altro autore viene installato a parte (l'autore è quello dichiarato nel file, non è verificato).
- **Dettagli**: permessi, ultime 3 versioni precedenti (con **Torna alla…**), attività recenti, salvataggio e ripristino della configurazione (dati e permessi).
- **Rimuovere**: i dati restano da parte, e reinstallando puoi recuperarli; per cancellarli spunta la casella.

### Scrivere un plugin

```js
/* lime-plugin {"name":"Saluto","version":"1.0.0","author":"Il tuo nome","permissions":["files:read"],"commands":["Saluta"],"reasons":{"files:read":"per contare i file"}} */
lime.command('Saluta', async () => {
  const file = await lime.files.list();
  await lime.ui.log('Ciao! Ci sono ' + file.length + ' file.');
});
```

| Funzione | Permesso |
|---|---|
| `lime.files.list()`, `read(nome)`, `lime.editor.active()` | `files:read` |
| `lime.files.write(nome, testo)` (propone la modifica: la approvi tu) | `files:write` |
| `lime.ai.ask(testo)` (massimo 5 per comando) | `ai` |
| `lime.ui.log`, `notify`, `ask` | nessuno |
| `lime.storage.get(chiave)`, `set(chiave, valore)` (50 KB) | nessuno |
| `lime.terminal.propose(comando)`: risponde solo `true` o `false` | `terminal` |
| `lime.clipboard.write(testo)` (non può leggere gli appunti) | `clipboard` |
| `lime.env.info()`: progetto, sistema operativo, versione | `info` |
| `lime.git.status()`, `log()`: sola lettura | `git:read` |

### Comandi proposti da un plugin
- Il permesso è **negato in partenza** e non esiste "Consenti sempre". Solo nell'app desktop, con il Terminale Locale acceso da te.
- A ogni comando una finestra di sistema mostra il testo intero e la cartella: parte solo se premi **Esegui**. Il plugin non vede l'uscita.
- Una riga, massimo 300 caratteri, 3 comandi per volta. Nella **Prova** del Developer Studio il comando viene solo mostrato.
- Un plugin non può chiedere insieme il terminale e l'AI, e da un'automazione non può proporre comandi né cambiare gli appunti.
- **Attenzione:** un comando eseguito è un comando vero. Può cancellare file o usare internet, anche se il plugin da solo non può.

**Sicurezza:** il plugin gira in un ambiente separato, senza accesso alla pagina, ai dati salvati, alle chiavi API o a internet (un comando che confermi nel terminale, invece, sì). I permessi vengono controllati da LIME. Applicando le modifiche proposte viene prima creato uno snapshot. Se si blocca, viene fermato dopo 20 secondi (il tempo si cambia nelle impostazioni). Installa comunque solo codice di cui ti fidi: con i permessi concessi può leggere o cambiare i tuoi file.

## Eseguire il codice

- **File `.js`**: l'output di `console.log` compare in Console, gli errori in Problemi.
- **File `.html`**: si vede in Anteprima. Gli script e i CSS del progetto richiamati dalla pagina vengono inclusi, anche con `type="module"`, `defer` o `async`. Funzionano gli `import` tra file del progetto (percorsi che iniziano con `./`, `../` o `/`); le librerie scritte solo per nome non sono incluse.
- **Esegui** avvia il progetto: la pagina aperta, altrimenti `index.html`, altrimenti il file aperto. Se hai aperto un `.js` vedi la Console; la pagina è nella scheda Anteprima. Per eseguire solo il file aperto: **Comandi → Esegui il file aperto**.
- In **Anteprima** funzionano `alert`, `confirm`, `prompt`, i moduli e `localStorage`. I dati di `localStorage` restano per progetto (**Comandi → Cancella i dati salvati dall'anteprima**) e la pagina non vede i dati di LIME. Non c'è un server: un modulo non gestito dalla pagina mostra in Console cosa avrebbe inviato.
- Le prove automatiche girano in un riquadro nascosto: non cambiano scheda, non toccano l'Anteprima e non fermano il tuo programma. Per questo, mentre hai un programma aperto, la prova di una **pagina** viene saltata (la Console lo dice): premi **Ferma** e salva per farla.
- **Ferma** (accanto a Esegui, o nei Comandi) chiude il programma in esecuzione, anche un ciclo infinito. I file `.js` che non usano la pagina girano in un Worker separato. **Limite:** per le pagine HTML (e i `.js` che usano la pagina), Chrome sul computer le tiene separate da LIME; con Firefox, Safari o sul telefono un ciclo infinito può bloccare l'app (in quel caso ricarica).
- Le automazioni partite da sole (al salvataggio, a tempo) **chiedono prima di chiamare l'AI**; le loro prove sono nascoste. Il passo **Esegui il file** prova la pagina che usa quel file.
- Gli avvisi compaiono anche in un riquadro in basso a destra. La proposta AI non ancora applicata resta anche se ricarichi. Nel Terminale **freccia su e giù** richiamano i comandi.
- Nell'Explorer, **✎** rinomina un file (gli `import` negli altri file non si aggiornano da soli).
- Il codice gira in un riquadro isolato, senza accesso ai tuoi file o alle chiavi AI.

## Debugger Python

Apri un file `.py` e premi **Debug** (in alto). Il programma si ferma davvero e puoi guardarlo passo passo.

- **Breakpoint:** clic a sinistra del numero di riga, oppure `F9`. Sul telefono tocca il numero. Senza breakpoint il debug si ferma alla prima riga.
- **Passi:** Continua (`F5`), Step Over (`F10`), Step Into (`F11`), Step Out (`Shift+F11`), Ferma (`Shift+F5`).
- **Variabili e call stack:** clicca una funzione dello stack per vedere le sue variabili; liste, dizionari e oggetti si aprono.
- **Watch:** espressioni calcolate a ogni pausa. Un'espressione che modifica i dati li modifica davvero.
- **Errori:** si ferma sugli errori non gestiti (le variabili restano visibili) e, se lo scegli, anche su quelli gestiti.

Funziona su Chrome ed Edge aggiornati. Il codice resta isolato come con **Esegui**: niente internet e niente accesso ai dati di LIME. Non c'è un pulsante "Pausa": per fermare un programma che gira senza incontrare breakpoint usa **Ferma**. Il JavaScript non ha ancora un debugger in LIME: usa quello del browser (`F12`).

## Lavagna delle AI (a blocchi)

Un secondo modo di organizzare la collaborazione: disegni chi fa cosa. Si apre da **Collaborazione → Lavagna a blocchi** o da **Comandi (Ctrl+K) → Lavagna delle AI a blocchi**.

**▶ Avvia** mostra prima chi lavora, quali file riceve, quante chiamate al massimo e cosa va online; poi le AI lavorano seguendo le frecce.

- I blocchi si illuminano; cliccane uno per leggere **cosa ha ricevuto e cosa ha risposto**.
- **Pausa** (le chiamate già partite finiscono), **Concludi ora**, **Ferma** e un campo per scrivere alle AI che devono ancora lavorare.
- Se un blocco non risponde, LIME si ferma e chiede: riprova, salta o ferma. Il modello non viene mai sostituito.
- Chi ha il ruolo Controlla giudica e rimanda indietro, ma non modifica i file.
- Risposta e domanda restano nella scheda **Collaborazione**. Le modifiche ai file si vedono a confronto e si applicano solo se le approvi.
- Se due blocchi cambiano lo stesso file in modo diverso e nessuno le unisce, quel file non viene proposto e LIME lo dice.
- Il registro dei blocchi resta finché LIME è aperto.

- **Blocchi:** la Richiesta (quello che scrivi tu) e fino a 8 AI. Cliccane uno per scegliere nome, modello (LOCALE o ONLINE), ruolo, istruzioni, file che può vedere e se può proporre modifiche.
- **Frecce:** trascina il pallino di un blocco su un altro. *Passa il lavoro*; *controllato da* (il secondo può rimandare indietro, da 1 a 3 giri); *consulta* (una domanda e una risposta).
- **Controlli:** senza selezione, a destra vedi cosa manca, l'ordine di lavoro, quante chiamate al massimo, la stima dei token e cosa andrebbe ai servizi online.
- **Schemi:** tre già pronti; ne salvi quanti vuoi (fino a 30) per progetto, li esporti e importi. Entrano in **Salva una copia di tutto**. Le chiavi e i token riconosciuti vengono nascosti.
- **Tasti:** frecce per spostare (con Maiusc più veloce), Canc elimina, Ctrl+D duplica, Ctrl+Z / Ctrl+Y, + − 0 per lo zoom, rotella e trascinamento dello sfondo.

## Terminale

Questo è il terminale Sandbox. I comandi veri sul computer stanno nella scheda [Locale dell'app desktop](#terminale-locale).

Lavora sui file del progetto LIME, **non** sul tuo computer.

| Comando | Cosa fa |
|---|---|
| `help` | Elenca i comandi |
| `ls` | Elenca i file |
| `cat FILE` | Mostra il contenuto |
| `touch FILE` | Crea un file vuoto |
| `mv DA A` | Rinomina |
| `rm FILE` | Elimina, dopo conferma |
| `grep TESTO` | Cerca nei file (distingue maiuscole e minuscole) |
| `check FILE` | Controlla la sintassi di `.js` e `.json` |
| `run FILE` | Esegue `.js` o `.html` |
| `snap NOME` | Crea uno snapshot |
| `ai OBIETTIVO` | Invia una richiesta all'AI |
| `clear` | Pulisce il terminale |

Il controllo sintassi non è disponibile per i file che usano `import` o `export`.

## Intelligenza artificiale

### Collegare un provider
**AI → Provider → Aggiungi un provider**, compila i campi e premi **Salva e prova**. Ogni scheda ha **Prova connessione**, **Gestisci** (nome, indirizzo, chiave, modello, rimozione) e **Usa** (predefinito).

- **Cloud**: Anthropic, OpenAI, Google Gemini, DeepSeek, Mistral, xAI, OpenRouter o un servizio compatibile OpenAI. Serve la tua chiave API, di solito a pagamento e separata dagli abbonamenti.
- Alcuni servizi potrebbero rifiutare le richieste dal browser (CORS). Lo dice la prova di connessione; in quel caso usa OpenRouter o un tuo proxy.

### Modelli locali
Non richiedono chiavi e non hanno costi per richiesta.

1. Installa [Ollama](https://ollama.com), LM Studio o llama.cpp e avvialo.
2. In LIME: **AI → Modelli locali → Rileva runtime**.
3. Con Ollama puoi scaricare modelli dalla libreria o scrivendone il nome, seguire l'avanzamento, provarli ed eliminarli.
4. **Diagnosi** misura velocità, caricamento e uso della scheda video sul tuo PC. Il tempo massimo di attesa vale sul silenzio del modello (almeno 10 minuti per quelli locali), non sulla durata totale. Con Qwen 3.5 usa Ollama 0.31.2 o successivo.

Per l'app pubblicata, Ollama deve autorizzare il suo indirizzo: imposta `OLLAMA_ORIGINS=https://TUONOME.github.io` e riavvialo.

- **Windows**: chiudi Ollama, apri "Modifica le variabili d'ambiente per l'account", aggiungi la variabile, riavvia Ollama.
- **Mac**: `launchctl setenv OLLAMA_ORIGINS "https://TUONOME.github.io"`
- **Linux**: `systemctl edit ollama.service`, aggiungi `Environment="OLLAMA_ORIGINS=https://TUONOME.github.io"`, poi riavvia il servizio.

In LM Studio attiva CORS nelle impostazioni del server. Chrome può chiedere il permesso di accedere alla rete locale; Safari può bloccarlo.

### Fare una richiesta
Scrivila nella Command Palette, oppure usa `ai ...` nel terminale. L'AI propone e **tu approvi**: in Attività AI vedi le differenze, poi **Applica modifiche** o **Scarta**. Prima di applicare viene creato uno snapshot. **Annulla richiesta** interrompe quella in corso.

- **Invia al modello** (in Attività AI): *File collegati* (predefinito: il file attivo, quelli che importa, chi lo usa e quelli che nomini), *Solo il file attivo* o *Tutto il progetto*. Analisi, revisioni, documentazione e richieste su “tutto” usano l’intero progetto anche con “File collegati”.
- Prima di inviare LIME scrive la dimensione stimata (circa un token ogni 3 caratteri). Oltre 8.000 token in locale, o 50.000 online, chiede conferma.
- Per i file esistenti il modello restituisce solo le parti da cambiare. Se non combaciano con il file, LIME lo dice e chiede il file intero.
- Mentre lavora vedi se sta leggendo o scrivendo e da quanti secondi; il testo grezzo è richiudibile.
- Se un servizio risponde con un errore (chiave, credito, limiti, dimensione, guasto) il messaggio dice cosa fare.

### Agenti, routing e squadra
In **AI → Agenti e routing**:

- **Agenti**: codice, analisi, debug, revisione, assistente locale, più quelli che crei. Per ognuno scegli modello, istruzioni, attività, contesto (progetto o file attivo), permesso di modifica e tempo massimo.
- **Routing automatico** (facoltativo): assegna un modello a ogni attività. L'attività è riconosciuta dalle parole della richiesta.
- **Preferisci un modello locale** quando non c'è una regola.
- **Riserva**: modello usato se quello scelto dà errore. LIME lo segnala. Se la riserva è un servizio cloud, il codice viene inviato lì.
- **Squadra**: spunta gli agenti nell'ordine voluto e scrivi l'obiettivo. Ognuno vede i risultati dei precedenti; alla fine approvi un solo diff.

Un agente con un modello assegnato usa sempre quello. Con il routing spento, gli altri usano il modello scelto in alto.

### Collaborazione tra più AI
Da 2 a 5 modelli lavorano **insieme** alla stessa richiesta e ti danno **una sola risposta**.

**Preparare la squadra** (scheda **Collaborazione** → **Squadra**): aggiungi i partecipanti (locali, online o misti, anche due dello stesso provider), dai a ognuno un ruolo se vuoi, scegli il **coordinatore** (★) e il numero massimo di giri (1, 2 o 3; di base 1). Puoi salvare la squadra con un nome. I modelli compaiono solo se il provider è collegato e provato.

**Usarla:** accendi **Collabora** (in alto). Da quel momento le richieste della Command Palette, di “Avvia AI Agent” e di `ai …` nel terminale vanno alla squadra; puoi anche scrivere nella scheda. Spento, LIME funziona come prima. Le azioni di Architecture Map, le automazioni e “Avvia squadra” (gli agenti in fila) restano con un modello per volta.

**Prima di partire** vedi chi è sul tuo PC e chi online, quali file ricevono, quante chiamate al massimo e i token stimati. Non parte nulla senza **Avvia**.

**Come lavorano:**
1. ognuno propone senza vedere gli altri;
2. a ogni giro legge le proposte altrui, le critica e corregge la sua (un solo messaggio); se sono d'accordo si fermano prima;
3. il coordinatore unisce tutto;
4. gli altri controllano; con obiezioni serie il coordinatore corregge una volta. Ciò che resta in disaccordo è scritto sotto la risposta.

Chiamate al massimo: partecipanti × (giri + 2) + 1. Con 3 partecipanti e 1 giro sono 10, con 5 e 3 giri sono 26.

**Durante:** vedi chi scrive, a chi risponde e la fase; puoi **intervenire**, **Concludi ora** (salta giri e controlli) o **Ferma tutto**. Alla fine approvi **un solo confronto dei file**: niente cambia senza il tuo sì. Puoi continuare con altre domande nella stessa chat (ricorda le ultime tre risposte). La chat resta nel progetto e nelle copie di sicurezza; **Cancella chat** la elimina.

**Errori:** chi non risponde viene segnalato ed escluso, mai sostituito. Con meno di due partecipanti ci si ferma. Se manca il coordinatore scegli tu chi lo sostituisce. Se ricarichi la pagina la discussione si interrompe.

**Da sapere:**
- Più modelli d'accordo non vuol dire risposta giusta, e a volte la squadra fa peggio del suo membro migliore. Controlla sempre il confronto.
- Con una squadra mista, ciò che scrivono i modelli locali (codice compreso) arriva anche ai servizi online.
- I modelli locali lavorano uno alla volta. Con più modelli Ollama diversi LIME libera la memoria dopo ognuno; con LM Studio e llama.cpp va gestita in quei programmi. L'avviso “modelli pesanti” è una stima: LIME non può misurare la memoria del PC.
- Il costo online con 3 partecipanti e 1 giro è indicativamente 10–20 volte quello di una richiesta normale.

### Consumi e limiti
In **AI → Consumi** trovi richieste, errori, token, consumo per provider e modello e cronologia. Puoi impostare un limite mensile di richieste, un budget e una soglia di avviso. I costi compaiono se il provider li comunica o se inserisci tu i prezzi; altrimenti risultano non disponibili. Imposta un limite anche sul sito del provider.

### Chiavi API
Per impostazione predefinita restano solo nella sessione. Puoi salvarle cifrate con una passphrase (**Salva cifrate**, poi **Sblocca**) o cancellarle (**Dimentica tutte**). Non è il portachiavi del sistema: mentre sono sbloccate, il codice della pagina può leggerle. Non inserirle su computer condivisi.

## Automazioni

Dalla scheda **Automazioni**. Ogni automazione ha un nome, quando parte (al salvataggio, all'esecuzione, manuale, ogni 5 minuti), un filtro sull'estensione e una lista di passi a blocchi.

**Nuova automazione** propone dei modelli: Guardiano del salvataggio, Controlla tutti i file JavaScript, Commit se non ci sono errori, Snapshot e revisione AI, oppure Vuota.

| Blocco | Cosa fa |
|---|---|
| Controlla errori, Esegui il file, Crea snapshot | passi semplici |
| Correzione AI, Revisione AI, Richiesta all'AI | chiedono al modello; le modifiche restano da approvare |
| Se / altrimenti | errori sì o no, contenuto o nome del file, valore di una variabile |
| Per ogni file | ripete i passi su tutti i file con quell'estensione |
| Ripeti | fino a 20 volte, anche fermandosi quando non ci sono errori |
| Variabile | assegna o aumenta un valore |
| Scrivi nel registro | scrive un messaggio |
| Commit Git | se il progetto ha Git attivo |
| Usa un'altra automazione | flussi riutilizzabili |
| Comando di un plugin | usa un plugin installato |
| Ferma qui | termina |

Nei testi puoi usare `{{file}}`, `{{errori}}`, `{{progetto}}`, `{{data}}` e le tue variabili.

**Avvia** e **Ferma** la comandano a mano. **Registro esecuzioni** mostra le ultime 20 di ogni progetto. Per evitare cicli infiniti ci sono dei limiti: 500 passi e 5 richieste AI per esecuzione, 5 richiami annidati. Le automazioni importate arrivano in pausa.

## Command Center

Dashboard con sette riquadri: progetto attivo, attività AI, automazioni, sistema, attività recente, azioni rapide e statistiche. Puoi spostarli (trascinando o con **↑**), allargarli, nasconderli e tornare al layout iniziale con **Ripristina layout**.

## Comandi e scorciatoie

| Scorciatoia | Azione |
|---|---|
| Ctrl+K o Ctrl+Shift+P | Command Palette |
| Ctrl+S | Salva |

Su Mac usa **Cmd** al posto di Ctrl.

Nella palette scrivi per filtrare, scorri con le frecce e premi Invio. Contiene comandi per file, viste, temi, azioni e AI; i più recenti compaiono per primi. Se quello che scrivi non è un comando, diventa una richiesta per l'AI.

## Snapshot, backup e dati

- **Snapshot**: copie dei file, create a mano o prima di operazioni rischiose. Restano le ultime 15 per progetto. Le copie stanno in uno spazio a parte del browser (IndexedDB), così non riempiono la memoria usata per salvare i file.
- **Esporta progetto** (menu App): salva nome, file, automazioni e stile del progetto aperto in un `.json`. Le chiavi non sono incluse.
- **Salva una copia di tutto** (menu App): un solo file con tutti i progetti, i loro snapshot, la cronologia Git e i plugin. **Ripristina una copia** aggiunge quei progetti a quelli presenti, senza cancellarne nessuno; automazioni e plugin tornano in pausa. Non contiene chiavi API, token di GitHub, impostazioni dei provider né i dati salvati dall'Anteprima. Se nei tuoi file c'è una chiave scritta a mano, LIME ti avvisa.
- **Importa**: crea un **nuovo** progetto, senza toccare quelli esistenti. Le automazioni importate arrivano in pausa.
- **I dati stanno nel browser.** Cancellando i dati del sito li perdi: esporta spesso.
- L'app online e quella locale hanno dati separati.

## Pubblicazione e aggiornamenti

Prima volta: crea un repository **pubblico** `lime`, imposta **Settings → Pages → Source: GitHub Actions**, poi:

```bat
git init
git add .
git commit -m "Prima versione di LIME"
git branch -M main
git remote add origin https://github.com/TUONOME/lime.git
git push -u origin main
```

Aggiornamenti:

```bat
git add .
git commit -m "Aggiornamento"
git push
```

GitHub pubblica da solo (scheda **Actions**). L'app mostra **Aggiorna**, oppure prende la versione nuova alla riapertura. I tuoi file restano.

GitHub Pages condivide la memoria del browser tra tutti i siti di `TUONOME.github.io`: pubblica lì solo pagine di cui ti fidi.

## Sviluppo

```
src/
  core/            stato, eventi, installazione e aggiornamenti
  editor/          editor, schede, explorer, sintassi
  git/             repository, merge, GitHub e pannello Git
  plugins/         sandbox, SDK, permessi e pannello
  ai/              adapters, core, agents, local, security, usage
  automation/      motore, nodi, esecuzione
  command-center/  dashboard e attività
  terminal/        terminale
  storage/         progetti, snapshot, esporta e importa
  ui/              componenti, pannelli, palette
public/            manifest, icone, service worker
```

- `npm run build` crea `dist/`.
- `npm test` richiede Python e Playwright.
- Nuovo comando: `register(categoria, nome, funzione)` in `src/ui/palette.js`.
- Nuovo provider: una riga in `src/ai/core/provider-manager.js`, più un adapter se usa un protocollo nuovo.

## Cosa LIME non fa ancora

- Niente clone di repository esistenti né pull request.
- Nessun accesso ai file o al terminale del computer.
- Niente split, breadcrumbs o estensioni di linguaggio.
- Il debugger c'è solo per Python. Niente negozio di plugin.
- Le automazioni girano solo mentre LIME è aperto.
- Fuori dalla collaborazione tra più AI non c'è una chat a più turni. L'AI non riceve immagini e non usa strumenti (tool calling).
- LIME non avvia né arresta i runtime locali.
