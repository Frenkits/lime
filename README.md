# LIME

## Pubblicare l'app (una volta sola)
1. Su github.com crea un repository chiamato `lime`, pubblico (con un account gratuito GitHub Pages lo richiede).
2. Carica tutto il contenuto di questa cartella, compresa `.github` (è nascosta: controlla che ci sia).
3. Nel repository: Settings, Pages, Source: **GitHub Actions**.
4. Actions, "Pubblica LIME", Run workflow. L'indirizzo è `https://TUONOME.github.io/lime/`.

## Installare
Apri l'indirizzo con Chrome o Edge e scegli "Installa" nella barra degli indirizzi. Su Mac con Safari: File, Aggiungi al Dock.

## Aggiornare
Ogni modifica caricata sul ramo main viene pubblicata da sola. L'app mostra "Aggiorna"; anche riaprendola prende la versione nuova. I tuoi file restano.

## AI
Pulsante "AI": aggiungi uno o più provider e premi "Salva e prova". Poi scegli il modello nel selettore in alto.
- Cloud: Anthropic, OpenAI, Gemini, DeepSeek, Mistral, xAI, OpenRouter, o un servizio compatibile OpenAI. Serve la tua chiave.
  Alcuni potrebbero rifiutare richieste dal browser (CORS): la prova di connessione lo dice; in quel caso usa OpenRouter o un tuo proxy.
- Locali: Ollama, LM Studio, llama.cpp. Senza chiavi e senza costi per richiesta.
  Ollama: imposta OLLAMA_ORIGINS=https://TUONOME.github.io e riavvialo
  (Mac: `launchctl setenv OLLAMA_ORIGINS "..."`; Windows: variabili d'ambiente utente; Linux: `systemctl edit ollama.service`).
  LM Studio: attiva CORS nelle impostazioni del server. Chrome può chiedere il permesso di accedere alla rete locale; Safari può bloccarlo.
- Chiavi: solo in sessione, oppure cifrate con passphrase. Non è il portachiavi del sistema.
- Per aggiungere un provider: una riga in src/ai/core/provider-manager.js (più un adapter se usa un protocollo nuovo).

Non ancora presenti: tool/function calling usato dagli agenti (le capacità sono solo mostrate), immagini in ingresso,
scelta automatica per velocità o costo, chat a più turni, avvio/arresto dei runtime, portachiavi di sistema, plugin AI.

## Sviluppo
`npm ci && npm run build` crea dist/. `npm test` richiede Python e Playwright.

## Limiti
Un solo progetto; dati nel browser (usa Esporta per il backup); terminale non di sistema; flussi lineari; l'AI richiede internet.
