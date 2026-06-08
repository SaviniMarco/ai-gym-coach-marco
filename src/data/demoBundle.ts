export const DEMO_BUNDLE = {
  "schema": "ai_gym_coach_bundle_v3",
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
              "imageLabel": "CP",
              "targetMuscles": [
                "Petto",
                "Tricipiti"
              ],
              "sets": 3,
              "reps": "8-10",
              "targetWeight": "45 kg",
              "restSeconds": 90,
              "execution": "Regola sedile e spingi controllato.",
              "notes": "Scapole stabili."
            },
            {
              "type": "bodyweight",
              "id": "d1-plank",
              "exerciseName": "Plank",
              "equipmentName": "Corpo libero",
              "brand": "Bodyweight",
              "imageLabel": "PL",
              "targetMuscles": [
                "Addome"
              ],
              "sets": 3,
              "reps": "30-45 sec",
              "targetWeight": "corpo libero",
              "restSeconds": 60,
              "execution": "Bacino neutro e addome contratto.",
              "notes": "Registra secondi."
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
              "imageLabel": "VT",
              "targetMuscles": [
                "Dorso",
                "Bicipiti"
              ],
              "sets": 3,
              "reps": "8-12",
              "targetWeight": "50 kg",
              "restSeconds": 90,
              "execution": "Petto alto e tira con i gomiti.",
              "notes": "Non dondolare."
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
              "imageLabel": "LP",
              "targetMuscles": [
                "Quadricipiti",
                "Glutei"
              ],
              "sets": 3,
              "reps": "10-12",
              "targetWeight": "100 kg",
              "restSeconds": 120,
              "execution": "Ginocchia in linea e discesa controllata.",
              "notes": "Non chiudere violentemente le ginocchia."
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
              "id": "wod-a",
              "exerciseName": "AMRAP 12 minuti",
              "equipmentName": "Corpo libero",
              "brand": "Bodyweight",
              "imageLabel": "12",
              "targetMuscles": [
                "Full body"
              ],
              "sets": 1,
              "reps": "12 min",
              "targetWeight": "round",
              "restSeconds": 720,
              "execution": "Più round possibili: 8 push-up, 12 squat, 10 mountain climber per lato.",
              "notes": "Registra round totali."
            }
          ]
        }
      ]
    }
  ]
};
