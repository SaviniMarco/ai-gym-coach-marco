// Catalogo attrezzi con foto ufficiali del produttore (pagine prodotto technogym.com, linea Selection 900/700).
// Le foto mostrano il modello attuale: la palestra può avere una versione precedente della stessa macchina.
// Usato quando un esercizio non ha imageUrl: l'app mostra la foto della macchina originale invece di una foto personale.

const TG = 'https://webapi-prod.technogym.com/dw/image/v2/BFLQ_PRD/on/demandware.static/-/Sites-tg-catalog-master/default';

export const EQUIPMENT_CATALOG = [
  {key:'tg-chest-press', brand:'Technogym', line:'Selection 900', model:'Chest Press', match:/chest press/, imageUrl:`${TG}/dw7e696278/product/MNFP/selection_900_chest_press_related.jpg`},
  {key:'tg-pectoral', brand:'Technogym', line:'Selection 900', model:'Pectoral', match:/pectoral/, imageUrl:`${TG}/dw68779118/product/MNTP/selection_900_pectoral_related.jpg`},
  {key:'tg-vertical-traction', brand:'Technogym', line:'Selection 900', model:'Vertical Traction', match:/vertical traction/, imageUrl:`${TG}/dwd109d623/product/MNGP/selection_900_vertical_traction_related.jpg`},
  {key:'tg-low-row', brand:'Technogym', line:'Selection 700', model:'Low Row', match:/low row/, imageUrl:`${TG}/dw6ac78576/product/MNHC/selection_700_low_row_related_2.jpg`},
  {key:'tg-upper-back', brand:'Technogym', line:'Selection 900', model:'Upper Back', match:/upper back/, imageUrl:`${TG}/dwaab4bb56/product/MN1P/selection_900_upper_back_related.jpg`},
  {key:'tg-shoulder-press', brand:'Technogym', line:'Selection 700', model:'Shoulder Press', match:/shoulder press/, imageUrl:`${TG}/dwbb4fed3b/product/MNEC/selection_700_shoulder_press_related_2.jpg`},
  {key:'tg-delts', brand:'Technogym', line:'Selection 900', model:'Delts Machine', match:/delts/, imageUrl:`${TG}/dw99e450b7/product/MNKP/selection_900_delts_machine_related.jpg`},
  {key:'tg-arm-curl', brand:'Technogym', line:'Selection 900', model:'Arm Curl', match:/arm curl/, imageUrl:`${TG}/dw4947807e/product/MNRP/selection_900_arm_curl_related.jpg`},
  {key:'tg-arm-extension', brand:'Technogym', line:'Selection 900', model:'Arm Extension', match:/arm extension/, imageUrl:`${TG}/dw668e0beb/product/MNSP/selection_900_arm_extension_related.jpg`},
  {key:'tg-leg-press', brand:'Technogym', line:'Selection 900', model:'Leg Press', match:/leg press/, imageUrl:`${TG}/dw1af8e0cc/product/MNAP/selection_900_leg_press_related.jpg`},
  {key:'tg-leg-extension', brand:'Technogym', line:'Selection 900', model:'Leg Extension', match:/leg extension/, imageUrl:`${TG}/dwee5d3ed5/product/MNJP/selection_900_leg_extension_related.jpg`},
  {key:'tg-leg-curl', brand:'Technogym', line:'Selection 700', model:'Leg Curl', match:/leg curl/, imageUrl:`${TG}/dwfc1b8586/product/MNIC/selection_700_leg_curl_related_2.jpg`},
  {key:'tg-multi-hip', brand:'Technogym', line:'Selection 900', model:'Multi Hip', match:/multi ?hip/, imageUrl:`${TG}/dw7064aeba/product/MNDP/selection_900_multihip_related.jpg`},
  {key:'tg-total-abdominal', brand:'Technogym', line:'Selection 900', model:'Total Abdominal', match:/total abdominal/, imageUrl:`${TG}/dwfb50d134/product/MNZP/selection_900_total_abdominal_related.jpg`}
];

/** Foto ufficiale della macchina, solo se l'esercizio è su una macchina Technogym del catalogo (mai foto di un'altra marca). */
export function catalogImageFor(block:any):string {
  const text = [block?.brand, block?.line, block?.model, block?.equipmentName, block?.exerciseName].map((x:any)=>String(x ?? '')).join(' ').toLowerCase();
  if (/panatta|pure strength|hammer|life ?fitness|matrix|manubri|bilanciere|cavo|kettlebell/.test(text)) return '';
  if (!/technogym|selection/.test(text)) return '';
  const hit = EQUIPMENT_CATALOG.find(e => e.match.test(text));
  return hit ? hit.imageUrl : '';
}
