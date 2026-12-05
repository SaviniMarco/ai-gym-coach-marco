# Architettura

App Expo (React Native) per Android. È solo locale: niente server e niente account.

```
App.tsx              Stato, azioni e schermate (Home, Schede, Allenamento, Progressi, Altro) + pannelli modali
src/data.ts          Costanti: versione, impostazioni di default, brief ChatGPT, libreria esercizi di base
src/logic.ts         Logica pura (nessun import React): normalizzazione JSON, serie, record, date, migrazione dati
src/storage.ts       Persistenza su file, snapshot, foto, backup esterno (SAF)
src/notify.ts        Notifica locale di fine recupero
src/components.tsx   Componenti UI riutilizzabili (Card, Btn, Chip, Sheet, TabBar, RestBar, grafici…)
src/theme.ts         Colori e stili
schemas/             Template JSON v4 (scheda) e richiesta per ChatGPT
tests/               Test della logica (node:test): `npm test`
```

## Flusso dati

1. All'avvio `loadState()` legge, nell'ordine: il file `gymcoach_data.json`, poi AsyncStorage (≤ v10), poi l'ultimo snapshot. Il risultato passa sempre da `migrateState()`.
2. Ogni modifica allo stato viene salvata dopo 500 ms (scrittura atomica: file temporaneo → sostituzione), e subito quando l'app va in background.
3. I record (`records`) non vengono salvati come fonte di verità: si ricalcolano sempre con `rebuildRecords(history)`. Così modifiche, cancellazioni e import non lasciano statistiche sbagliate.
4. Lo storico (`history`) contiene due tipi di voce:
   - `kind:'workout'`: la sessione, con `exercises[].log`
   - `kind:'exercise'`: una voce per esercizio, usata per storico, grafici e record (`exerciseId`, `trackingMode`, `targetReps`, `log`)

## Formato schede

`ai_gym_coach_bundle_v4`. Si accettano anche v3, backup v1/v2 e JSON "liberi" con nomi di campo alternativi (`exercises`, `giorni`, `muscoli`…). Vedi `schemas/ai_gym_coach_bundle_v4_template.json`.

`tracking.mode` decide cosa si registra:

- `weight_reps`: kg + ripetizioni
- `reps`: solo ripetizioni
- `duration`: tempo
- `distance_time`: km + tempo
- `rounds_time`: round + tempo

## Regole per chi modifica il codice (ChatGPT o Claude)

- **Mai** cambiare `STORE_KEY`, il nome del file dati o `android.package`: i dati dell'utente sono legati a questi valori.
- Ogni cambio nella struttura dei dati va gestito in `migrateState()` e coperto da un test in `tests/logic.test.ts`. `DATA_VERSION` va incrementato.
- `npm run typecheck && npm test` devono passare: la CI blocca la build se falliscono.
- Annota le modifiche in `CHANGELOG.md` e lo stato delle funzioni in `docs/BACKLOG.md`.
