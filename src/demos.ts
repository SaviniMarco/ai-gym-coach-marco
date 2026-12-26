// Dimostrazioni esercizio (posizione iniziale → finale) dal Free Exercise DB, dominio pubblico (Unlicense):
// https://github.com/yuhonas/free-exercise-db. Due fotogrammi per esercizio, alternati in loop come mini-video.
// La regola è sul nome dell'esercizio (+ attrezzo): le voci più specifiche vanno prima.

export const DEMO_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

const RULES:[RegExp, string][] = [
  // cardio
  [/cyclette|bike|bici/, 'Bicycling_Stationary'],
  [/ellittica|elliptical/, 'Elliptical_Trainer'],
  [/vogatore|rower|rowing machine/, 'Rowing_Stationary'],
  [/tapis|camminata in salita|treadmill/, 'Walking_Treadmill'],
  // circuiti
  [/circuito a alle macchine/, 'Machine_Bench_Press'],
  [/circuito a a corpo libero/, 'Pushups'],
  [/circuito b alle macchine/, 'Ab_Crunch_Machine'],
  [/circuito b leggero/, 'Plank'],
  [/circuito a|swing|emom/, 'One-Arm_Kettlebell_Swings'],
  [/circuito b|farmer|contadino/, 'Farmers_Walk'],
  [/tabata|mountain climber/, 'Mountain_Climbers'],
  // gambe
  [/calf.*leg press|calf su leg press/, 'Calf_Press_On_The_Leg_Press_Machine'],
  [/calf.*multipower|calf in piedi/, 'Smith_Machine_Calf_Raise'],
  [/calf seduto/, 'Seated_Calf_Raise'],
  [/calf/, 'Standing_Dumbbell_Calf_Raise'],
  [/leg extension unilaterale/, 'Single-Leg_Leg_Extension'],
  [/leg extension/, 'Leg_Extensions'],
  [/sissy/, 'Weighted_Sissy_Squat'],
  [/leg curl sdraiato|prono/, 'Lying_Leg_Curls'],
  [/leg curl con fitball|fitball/, 'Ball_Leg_Curl'],
  [/leg curl/, 'Seated_Leg_Curl'],
  [/leg press/, 'Leg_Press'],
  [/hack squat|squat al multipower/, 'Smith_Machine_Squat'],
  [/front squat/, 'Front_Barbell_Squat'],
  [/goblet/, 'Goblet_Squat'],
  [/split squat bulgaro|bulgaro/, 'One_Leg_Barbell_Squat'],
  [/affondi al multipower/, 'Smith_Single-Leg_Split_Squat'],
  [/affondi camminati/, 'Bodyweight_Walking_Lunge'],
  [/affondi/, 'Dumbbell_Rear_Lunge'],
  [/step-?up/, 'Dumbbell_Step_Ups'],
  [/stacco rumeno bilanciere/, 'Romanian_Deadlift'],
  [/stacco rumeno|stiff/, 'Stiff-Legged_Dumbbell_Deadlift'],
  [/good morning/, 'Good_Morning'],
  [/pull-?through/, 'Pull_Through'],
  [/glute bridge|ponte glutei/, 'Butt_Lift_Bridge'],
  [/hip thrust/, 'Barbell_Hip_Thrust'],
  [/hyperextension|back extension|lower back/, 'Hyperextensions_Back_Extensions'],
  [/superman/, 'Superman'],
  [/abductor|multi hip/, 'Thigh_Abductor'],
  // petto
  [/reverse pec|upper back/, 'Reverse_Machine_Flyes'],
  [/super declined|decline chest/, 'Leverage_Decline_Chest_Press'],
  [/chest incline|panca inclinata al multipower/, 'Leverage_Incline_Chest_Press'],
  [/chest press a dischi/, 'Leverage_Chest_Press'],
  [/chest press/, 'Machine_Bench_Press'],
  [/panca inclinata manubri|inclinata manubri/, 'Incline_Dumbbell_Press'],
  [/panca piana manubri|panca manubri/, 'Dumbbell_Bench_Press'],
  [/croci ai cavi dal basso/, 'Low_Cable_Crossover'],
  [/croci ai cavi/, 'Cable_Crossover'],
  [/croci manubri/, 'Dumbbell_Flyes'],
  [/pectoral|butterfly|pec deck/, 'Butterfly'],
  [/push-?up/, 'Pushups'],
  // spalle
  [/arnold/, 'Arnold_Dumbbell_Press'],
  [/military/, 'Seated_Dumbbell_Press'],
  [/shoulder press/, 'Machine_Shoulder_Military_Press'],
  [/alzate laterali al cavo/, 'Cable_Seated_Lateral_Raise'],
  [/alzate laterali su panca/, 'One-Arm_Incline_Lateral_Raise'],
  [/delts|alzate laterali/, 'Side_Lateral_Raise'],
  [/reverse fly/, 'Reverse_Flyes'],
  [/face pull|rematore alto al cavo/, 'Face_Pull'],
  [/pull-apart|pull apart/, 'Band_Pull_Apart'],
  // dorso
  [/trazioni/, 'Band_Assisted_Pull-Up'],
  [/presa inversa/, 'Underhand_Cable_Pulldowns'],
  [/lat machine presa larga|lat machine/, 'Wide-Grip_Lat_Pulldown'],
  [/vertical traction/, 'Close-Grip_Front_Lat_Pulldown'],
  [/iso-?laterale/, 'Leverage_Iso_Row'],
  [/t-bar/, 'T-Bar_Row_with_Handle'],
  [/rematore (con |al |a un braccio con )?manubri|rematore a un braccio/, 'One-Arm_Dumbbell_Row'],
  [/low row|pulley basso|rematore al cavo/, 'Seated_Cable_Rows'],
  // braccia
  [/push-?down/, 'Triceps_Pushdown_-_Rope_Attachment'],
  [/french press/, 'Seated_Triceps_Press'],
  [/dip/, 'Bench_Dips'],
  [/arm extension/, 'Machine_Triceps_Extension'],
  [/martello/, 'Hammer_Curls'],
  [/curl al cavo/, 'Standing_Biceps_Cable_Curl'],
  [/curl manubri/, 'Dumbbell_Alternate_Bicep_Curl'],
  [/arm curl/, 'Machine_Bicep_Curl'],
  // core
  [/crunch al cavo/, 'Cable_Crunch'],
  [/total abdominal|crunch/, 'Ab_Crunch_Machine'],
  [/pallof/, 'Pallof_Press'],
  [/woodchopper|wood chop/, 'Standing_Cable_Wood_Chop'],
  [/plank laterale/, 'Side_Bridge'],
  [/ab wheel|ruota/, 'Ab_Roller'],
  [/dead bug/, 'Dead_Bug'],
  [/plank/, 'Plank']
];

export function demoIdFor(block:any):string {
  if (block?.demoId) return String(block.demoId);
  const name = String(block?.exerciseName ?? '').toLowerCase();
  const all = `${name} ${String(block?.equipmentName ?? '').toLowerCase()}`;
  // prima solo il nome (più affidabile), poi nome + attrezzo
  for (const text of [name, all]) {
    const hit = RULES.find(([re]) => re.test(text));
    if (hit) return hit[1];
  }
  return '';
}

export function demoFrames(block:any):string[] {
  const id = demoIdFor(block);
  return id ? [`${DEMO_BASE}${id}/0.jpg`, `${DEMO_BASE}${id}/1.jpg`] : [];
}

/** Video: link del produttore/scheda se presente, altrimenti ricerca YouTube con il nome esatto dell'esercizio. */
export function videoSearchUrl(block:any) {
  const q = `${block?.exerciseName || ''} ${block?.brand && /technogym/i.test(block.brand) ? 'Technogym' : ''} esecuzione corretta`.replace(/\s+/g, ' ').trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}
