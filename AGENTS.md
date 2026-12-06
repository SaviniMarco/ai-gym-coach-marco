# Istruzioni per agenti AI (Claude, ChatGPT/Codex)

Prima di modificare il codice leggi `docs/ARCHITETTURA.md` e `docs/BACKLOG.md`.

Regole non negoziabili:
- I dati dell'utente sono la priorità P0. Non cambiare `STORE_KEY`, il file `gymcoach_data.json` o `android.package`.
- Ogni cambio nella struttura dei dati va gestito in `migrateState()` (`src/logic.ts`), con un test in `tests/logic.test.ts` e `DATA_VERSION` incrementato.
- Le dipendenze restano fisse sulla versione dell'SDK Expo: niente `latest`. Aggiornale solo insieme all'SDK.
- Prima di ogni commit: `npm run typecheck && npm test`.
- Lavora su un branch e apri una PR: la CI produce un APK di prova.
- Aggiorna `CHANGELOG.md`, e `docs/BACKLOG.md` per le voci completate.
- Lingua dell'interfaccia e dei messaggi: italiano.
