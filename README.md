# AI Gym Coach Marco v5

Versione personale senza schede precaricate.

## Funzioni principali

- Nessuna scheda demo/precaricata
- Import JSON scheda
- Import backup
- Export richiesta per ChatGPT
- Export scheda
- Export storico
- Export backup
- Setup dati utente / palestra / attrezzi
- Multi-scheda
- Selezione giorno
- Live workout
- Timer
- Log kg / reps / score / fatica
- Progressione base
- Salvataggio pesi
- Calendario mensile
- Editor esercizi in app
- Editor JSON completo
- Foto esercizio/attrezzo da galleria
- Foto esercizio/attrezzo da fotocamera
- Immagini tramite URL
- PR personali
- Recovery muscolare
- Analytics volume / aderenza
- Warm-up calculator
- Plate calculator
- APK release via GitHub Actions


## v5.1
Fix import/export per Expo SDK 54: uso `expo-file-system/legacy`.


## v5.2
Fix stabilità import JSON: normalizzazione schema, rimozione flat/flatMap, load storage protetto.


## v5.3
Fix definitivo crash import Android release: rimosso anche l'ultimo `.flat()` da Analytics e normalizzato anche il bundle da backup.
