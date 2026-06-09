# AI Gym Coach Marco

App personale Android per schede palestra JSON-driven.

## Cosa fa

- Import scheda JSON
- Demo integrata
- Multi-scheda
- Selezione scheda
- Scheda pesi / corpo libero / CrossFit-style
- Allenamento live
- Timer recupero / blocco
- Log set
- Salvataggio pesi
- Progressione base
- Calendario base
- Storico
- Storage locale su smartphone

## Creare APK con GitHub

1. Carica tutti questi file nella repo GitHub.
2. Vai su `Actions`.
3. Seleziona `Build Android APK`.
4. Premi `Run workflow`.
5. Attendi build verde.
6. Scarica artifact `ai-gym-coach-marco-debug-apk`.
7. Dentro trovi `app-debug.apk`.
8. Installa APK su Android.

## File principali

- `App.tsx` = app mobile
- `package.json` = dipendenze
- `app.json` = configurazione Expo
- `.github/workflows/build-android-apk.yml` = build APK automatica
- `schemas/ai_gym_bundle_v3.template.json` = esempio scheda JSON
