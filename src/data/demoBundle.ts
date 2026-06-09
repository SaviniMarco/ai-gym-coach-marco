export const DEMO_BUNDLE = {
  "schema": "ai_gym_coach_bundle_v3",
  "createdAt": "2026-06-09T00:00:00.000Z",
  "athlete": {
    "name": "Marco",
    "goal": "ricomposizione",
    "level": "intermedio",
    "gym": "Demo Gym"
  },
  "programs": [
    {
      "id": "strength-3d",
      "title": "Pesi + corpo libero — 3 giorni",
      "durationWeeks": 6,
      "goal": "ricomposizione",
      "style": "strength_mixed",
      "days": [
        {
          "name": "Giorno 1 — Push",
          "blocks": [
            {
              "type": "strength",
              "id": "d1-chest",
              "exerciseName": "Chest Press Machine",
              "equipmentName": "Selection 900 Chest Press",
              "brand": "Technogym",
              "line": "Selection 900",
              "imageLabel": "CP",
              "targetMuscles": [
                "Petto",
                "Tricipiti",
                "Spalle"
              ],
              "sets": 3,
              "reps": "8-10",
              "targetWeight": "45 kg",
              "restSeconds": 90,
              "execution": "Regola il sedile con le maniglie all'altezza del petto. Spingi controllato senza bloccare i gomiti.",
              "notes": "Scapole stabili. Se chiudi tutte le serie pulite, aumenta la seduta successiva.",
              "supersetGroup": ""
            },
            {
              "type": "strength",
              "id": "d1-shoulder",
              "exerciseName": "Shoulder Press Machine",
              "equipmentName": "Selection 900 Shoulder Press",
              "brand": "Technogym",
              "line": "Selection 900",
              "imageLabel": "SP",
              "targetMuscles": [
                "Spalle",
                "Tricipiti"
              ],
              "sets": 3,
              "reps": "8-10",
              "targetWeight": "25 kg",
              "restSeconds": 90,
              "execution": "Schiena appoggiata, traiettoria verticale controllata, non inarcare la zona lombare.",
              "notes": "Riduci ROM se senti fastidio alla spalla.",
              "supersetGroup": ""
            },
            {
              "type": "bodyweight",
              "id": "d1-plank",
              "exerciseName": "Plank",
              "equipmentName": "Corpo libero",
              "brand": "Bodyweight",
              "line": "Core",
              "imageLabel": "PL",
              "targetMuscles": [
                "Addome"
              ],
              "sets": 3,
              "reps": "30-45 sec",
              "targetWeight": "corpo libero",
              "restSeconds": 60,
              "execution": "Bacino neutro, addome contratto, non collassare con la schiena.",
              "notes": "Registra i secondi nel campo reps/sec."
            }
          ]
        },
        {
          "name": "Giorno 2 — Pull",
          "blocks": [
            {
              "type": "strength",
              "id": "d2-traction",
              "exerciseName": "Vertical Traction",
              "equipmentName": "Selection 900 Vertical Traction",
              "brand": "Technogym",
              "line": "Selection 900",
              "imageLabel": "VT",
              "targetMuscles": [
                "Dorso",
                "Bicipiti"
              ],
              "sets": 3,
              "reps": "8-12",
              "targetWeight": "50 kg",
              "restSeconds": 90,
              "execution": "Petto alto, scapole basse, tira con i gomiti verso il basso.",
              "notes": "Non dondolare col busto."
            },
            {
              "type": "strength",
              "id": "d2-pulley",
              "exerciseName": "Pulley basso",
              "equipmentName": "Selection 900 Pulley",
              "brand": "Technogym",
              "line": "Selection 900",
              "imageLabel": "PY",
              "targetMuscles": [
                "Dorso",
                "Bicipiti"
              ],
              "sets": 3,
              "reps": "10-12",
              "targetWeight": "45 kg",
              "restSeconds": 75,
              "execution": "Busto fermo, tira verso l'addome, controlla la fase di ritorno.",
              "notes": "Non usare slancio."
            }
          ]
        },
        {
          "name": "Giorno 3 — Legs",
          "blocks": [
            {
              "type": "strength",
              "id": "d3-legpress",
              "exerciseName": "Leg Press Machine",
              "equipmentName": "Selection 900 Leg Press",
              "brand": "Technogym",
              "line": "Selection 900",
              "imageLabel": "LP",
              "targetMuscles": [
                "Quadricipiti",
                "Glutei",
                "Femorali"
              ],
              "sets": 3,
              "reps": "10-12",
              "targetWeight": "100 kg",
              "restSeconds": 120,
              "execution": "Piedi stabili, ginocchia in linea con le punte, scendi controllato.",
              "notes": "Non chiudere violentemente le ginocchia."
            },
            {
              "type": "bodyweight",
              "id": "d3-glute",
              "exerciseName": "Glute Bridge",
              "equipmentName": "Corpo libero",
              "brand": "Bodyweight",
              "line": "Base",
              "imageLabel": "GB",
              "targetMuscles": [
                "Glutei",
                "Femorali"
              ],
              "sets": 3,
              "reps": "12-15",
              "targetWeight": "corpo libero",
              "restSeconds": 60,
              "execution": "Spingi coi talloni, contrai i glutei in alto, non iperestendere la schiena.",
              "notes": "Se facile, passa a hip thrust o aggiungi carico."
            }
          ]
        }
      ]
    },
    {
      "id": "crossfit-2d",
      "title": "Bodyweight / CrossFit-style — 2 giorni",
      "durationWeeks": 4,
      "goal": "conditioning",
      "style": "crossfit_bodyweight",
      "days": [
        {
          "name": "WOD A — AMRAP 12'",
          "blocks": [
            {
              "type": "amrap",
              "id": "wod-a-amrap",
              "exerciseName": "AMRAP 12 minuti",
              "equipmentName": "Corpo libero",
              "brand": "Bodyweight",
              "line": "Conditioning",
              "imageLabel": "12",
              "targetMuscles": [
                "Full body"
              ],
              "sets": 1,
              "reps": "12 min",
              "targetWeight": "round",
              "restSeconds": 720,
              "execution": "In 12 minuti fai più round possibili: 8 push-up, 12 squat, 10 mountain climber per lato.",
              "notes": "Registra round totali nel campo reps/sec.",
              "circuit": [
                {
                  "exerciseName": "Push-up",
                  "reps": "8"
                },
                {
                  "exerciseName": "Bodyweight Squat",
                  "reps": "12"
                },
                {
                  "exerciseName": "Mountain Climber",
                  "reps": "10+10"
                }
              ]
            }
          ]
        },
        {
          "name": "WOD B — EMOM 10'",
          "blocks": [
            {
              "type": "emom",
              "id": "wod-b-emom",
              "exerciseName": "EMOM 10 minuti",
              "equipmentName": "Corpo libero",
              "brand": "Bodyweight",
              "line": "Conditioning",
              "imageLabel": "10",
              "targetMuscles": [
                "Full body",
                "Core"
              ],
              "sets": 10,
              "reps": "ogni minuto",
              "targetWeight": "round",
              "restSeconds": 60,
              "execution": "Ogni minuto: 6 burpee semplificati + 20 sec plank. Recupera il tempo che resta nel minuto.",
              "notes": "Completa 10 round. Scala i burpee se serve.",
              "circuit": [
                {
                  "exerciseName": "Burpee semplificato",
                  "reps": "6"
                },
                {
                  "exerciseName": "Plank",
                  "reps": "20 sec"
                }
              ]
            }
          ]
        }
      ]
    }
  ]
};
