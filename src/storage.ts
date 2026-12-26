// Persistenza dati (P0).
// - Fonte principale: file JSON nella cartella documenti dell'app (sopravvive agli aggiornamenti dell'APK,
//   nessun limite di 6 MB come AsyncStorage su Android).
// - Copia secondaria in AsyncStorage (compatibilità con le versioni ≤ v10).
// - Snapshot interni giornalieri a rotazione (ultimi 10) + snapshot prima di import/ripristino/reset.
// - Backup esterno (cartella scelta dall'utente) con file "latest" + file giornalieri a rotazione (ultimi 7).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { STORE_KEY } from './data';
import { migrateState, localDateKey, toArray, txt } from './logic';

const DOC = FileSystem.documentDirectory || '';
const PHOTO_DIR = DOC + 'photos/';
const PROFILES_FILE = DOC + 'gymcoach_profiles.json';

// ---------- Profili ----------
// Il profilo "default" usa ESATTAMENTE i nomi di sempre (file, chiave AsyncStorage, snapshot, backup):
// i dati esistenti restano dove sono, nessuna migrazione. Gli altri profili hanno file separati.
let profile = 'default';
export function setProfile(id:string) { profile = id || 'default'; }
export function getProfile() { return profile; }
export function profilePaths(id:string = profile) {
  const d = id === 'default';
  return {
    data: DOC + (d ? 'gymcoach_data.json' : `gymcoach_data_${id}.json`),
    tmp: DOC + (d ? 'gymcoach_data.tmp.json' : `gymcoach_data_${id}.tmp.json`),
    snaps: DOC + (d ? 'snapshots/' : `snapshots_${id}/`),
    asyncKey: d ? STORE_KEY : `${STORE_KEY}_${id}`,
    externalPrefix: d ? 'GymCoachMarco' : `GymCoach_${id}`
  };
}
export type ProfileInfo = {id:string, name:string};
export async function loadProfiles():Promise<{active:string, list:ProfileInfo[]}> {
  try {
    if (await exists(PROFILES_FILE)) {
      const p = JSON.parse(await FileSystem.readAsStringAsync(PROFILES_FILE));
      const list = toArray(p.list).filter((x:any)=>x?.id);
      if (!list.some((x:any)=>x.id === 'default')) list.unshift({id:'default', name:'Marco'});
      return {active: list.some((x:any)=>x.id === p.active) ? p.active : 'default', list};
    }
  } catch {}
  return {active:'default', list:[{id:'default', name:'Marco'}]};
}
export async function saveProfiles(p:{active:string, list:ProfileInfo[]}) {
  try { await FileSystem.writeAsStringAsync(PROFILES_FILE, JSON.stringify(p)); } catch {}
}
/** Profilo eliminato: il file dati viene rinominato e conservato, non cancellato. */
export async function archiveProfile(id:string) {
  if (id === 'default') return;
  const pp = profilePaths(id);
  try { if (await exists(pp.data)) await FileSystem.moveAsync({from:pp.data, to:DOC + `deleted_${id}_${Date.now()}.json`}); } catch {}
  try { await AsyncStorage.removeItem(pp.asyncKey); } catch {}
}
const SNAP_KEEP = 10;
const EXTERNAL_KEEP = 7;
const ASYNC_MIRROR_MAX = 4_000_000;
export const EXTERNAL_LATEST = 'GymCoachMarco_backup_latest';
const extLatest = () => `${profilePaths().externalPrefix}_backup_latest`;

async function exists(uri:string) { try { return (await FileSystem.getInfoAsync(uri)).exists; } catch { return false; } }
async function ensureDir(uri:string) { if (!(await exists(uri))) await FileSystem.makeDirectoryAsync(uri, {intermediates:true}); }

export async function loadState():Promise<{state:any|null, source:string}> {
  // 1) file principale
  try {
    const P = profilePaths();
    if (await exists(P.data)) {
      const raw = await FileSystem.readAsStringAsync(P.data);
      return {state: migrateState(JSON.parse(raw)), source:'file'};
    }
  } catch {}
  // 2) AsyncStorage (versioni precedenti)
  try {
    const raw = await AsyncStorage.getItem(profilePaths().asyncKey);
    if (raw) return {state: migrateState(JSON.parse(raw)), source:'asyncstorage'};
  } catch {}
  // 3) ultimo snapshot interno (file principale corrotto)
  try {
    const snaps = await listSnapshots();
    if (snaps.length) {
      const raw = await FileSystem.readAsStringAsync(profilePaths().snaps + snaps[0]);
      return {state: migrateState(JSON.parse(raw)), source:'snapshot'};
    }
  } catch {}
  return {state:null, source:'empty'};
}

/** Scrittura atomica: file temporaneo → sostituzione. Restituisce null se ok, altrimenti il messaggio d'errore. */
let saving:Promise<any> = Promise.resolve();
export function saveState(state:any):Promise<string|null> {
  // una scrittura alla volta: due salvataggi vicini non devono contendersi il file temporaneo
  const json = JSON.stringify(state); const P = profilePaths();
  const job = saving.then(()=>writeState(json, P)); saving = job.catch(()=>null);
  return job;
}
async function writeState(json:string, P:any):Promise<string|null> {
  let error:string|null = null;
  try {
    await FileSystem.writeAsStringAsync(P.tmp, json);
    if (await exists(P.data)) await FileSystem.deleteAsync(P.data, {idempotent:true});
    await FileSystem.moveAsync({from:P.tmp, to:P.data});
  } catch (e:any) { error = String(e?.message || e); }
  if (json.length < ASYNC_MIRROR_MAX) {
    try { await AsyncStorage.setItem(P.asyncKey, json); }
    catch (e:any) { if (error) error += ' / ' + String(e?.message || e); }
  }
  return error;
}

export async function listSnapshots():Promise<string[]> {
  try {
    await ensureDir(profilePaths().snaps);
    return (await FileSystem.readDirectoryAsync(profilePaths().snaps)).filter(n=>n.endsWith('.json')).sort().reverse();
  } catch { return []; }
}

/** Snapshot interno. reason='auto' ne crea al massimo uno al giorno. */
export async function writeSnapshot(state:any, reason:string = 'auto') {
  try {
    await ensureDir(profilePaths().snaps);
    const day = localDateKey();
    const snaps = await listSnapshots();
    if (reason === 'auto' && snaps.some(n=>n.startsWith(`snap_${day}_auto`))) return;
    const name = `snap_${day}_${reason}_${Date.now()}.json`;
    await FileSystem.writeAsStringAsync(profilePaths().snaps + name, JSON.stringify(state));
    const all = await listSnapshots();
    for (const old of all.slice(SNAP_KEEP)) await FileSystem.deleteAsync(profilePaths().snaps + old, {idempotent:true});
  } catch {}
}

export async function readSnapshot(name:string) {
  return migrateState(JSON.parse(await FileSystem.readAsStringAsync(profilePaths().snaps + name)));
}

// ---------- Foto: copia permanente nella cartella dell'app ----------
export async function persistPhoto(uri:string, id:string) {
  if (!uri || uri.startsWith(PHOTO_DIR)) return uri;
  try {
    await ensureDir(PHOTO_DIR);
    const dest = `${PHOTO_DIR}${id}.jpg`;
    await FileSystem.copyAsync({from:uri, to:dest});
    return dest;
  } catch { return uri; }
}
export async function deletePhoto(uri:string) {
  try { if (uri && uri.startsWith(DOC)) await FileSystem.deleteAsync(uri, {idempotent:true}); } catch {}
}

/** Allega le foto locali al backup come base64 (backup "completo"). */
export async function attachPhotos(payload:any) {
  const photos:any = {};
  const add = async (uri:string) => {
    if (!uri || photos[uri] || !uri.startsWith('file:')) return;
    try { photos[uri] = await FileSystem.readAsStringAsync(uri, {encoding:FileSystem.EncodingType.Base64}); } catch {}
  };
  for (const p of toArray(payload.progressPhotos)) await add(p.uri);
  for (const prog of toArray(payload.bundle?.programs)) for (const d of toArray(prog.days)) for (const b of toArray(d.blocks)) await add(b.localImageUri);
  return {...payload, photos};
}

/** Ripristina le foto base64 di un backup e restituisce la mappa vecchio uri → nuovo uri. */
export async function restorePhotos(photos:any) {
  const map:any = {};
  if (!photos || typeof photos !== 'object') return map;
  await ensureDir(PHOTO_DIR);
  let i = 0;
  for (const [oldUri, b64] of Object.entries(photos)) {
    try {
      const dest = `${PHOTO_DIR}restored-${Date.now()}-${i++}.jpg`;
      await FileSystem.writeAsStringAsync(dest, String(b64), {encoding:FileSystem.EncodingType.Base64});
      map[oldUri] = dest;
    } catch {}
  }
  return map;
}

// ---------- Backup esterno (Storage Access Framework, Android) ----------
const SAF = FileSystem.StorageAccessFramework;
const nameOf = (u:string) => decodeURIComponent(u).split('/').pop() || '';

export async function pickExternalFolder():Promise<string|null> {
  const p = await SAF.requestDirectoryPermissionsAsync();
  return p.granted ? p.directoryUri : null;
}

export async function writeExternalBackup(dirUri:string, payload:any) {
  const files = await SAF.readDirectoryAsync(dirUri);
  const json = JSON.stringify(payload, null, 1);
  // file "latest" sempre aggiornato
  let latest = files.find(u => nameOf(u).toLowerCase().startsWith(extLatest().toLowerCase()));
  if (!latest) latest = await SAF.createFileAsync(dirUri, extLatest(), 'application/json');
  await FileSystem.writeAsStringAsync(latest, json);
  // copia giornaliera a rotazione
  const prefix = profilePaths().externalPrefix;
  const dayName = `${prefix}_backup_${localDateKey()}`;
  let daily = files.find(u => nameOf(u).startsWith(dayName));
  if (!daily) daily = await SAF.createFileAsync(dirUri, dayName, 'application/json');
  await FileSystem.writeAsStringAsync(daily, json);
  const dated = files.filter(u => nameOf(u).startsWith(`${prefix}_backup_`) && /_backup_\d{4}-\d{2}-\d{2}/.test(nameOf(u))).sort((a,b)=>nameOf(b).localeCompare(nameOf(a)));
  for (const old of dated.slice(EXTERNAL_KEEP)) { try { await FileSystem.deleteAsync(old, {idempotent:true}); } catch {} }
  try { await syncExternalPhotos(dirUri, payload); } catch {}
  return latest;
}

export async function readExternalLatest(dirUri:string) {
  const files = await SAF.readDirectoryAsync(dirUri);
  const latest = files.find(u => nameOf(u).toLowerCase().startsWith(extLatest().toLowerCase()));
  if (!latest) return null;
  const data = JSON.parse(await FileSystem.readAsStringAsync(latest));
  // foto: recuperate dalla cartella foto del backup (se c'è)
  try {
    const dir = files.find(u => nameOf(u) === photoDirName());
    if (dir) {
      const photoFiles = await SAF.readDirectoryAsync(dir);
      const photos:any = {};
      for (const uri of localPhotoUris(data)) {
        const base = baseName(uri);
        const f = photoFiles.find(u => nameOf(u).startsWith(base));
        if (f) photos[uri] = await FileSystem.readAsStringAsync(f, {encoding:FileSystem.EncodingType.Base64});
      }
      if (Object.keys(photos).length) data.photos = photos;
    }
  } catch {}
  return data;
}

// ---------- Foto nel backup esterno (copia incrementale) ----------
const photoDirName = () => `${profilePaths().externalPrefix}_foto`;
const baseName = (uri:string) => decodeURIComponent(uri).split('/').pop()!.replace(/\.[a-z0-9]+$/i, '');
export function localPhotoUris(payload:any):string[] {
  const out:string[] = [];
  toArray(payload?.progressPhotos).forEach((p:any)=>{ if (txt(p?.uri).startsWith('file:')) out.push(p.uri); });
  toArray(payload?.bundle?.programs).forEach((p:any)=>toArray(p.days).forEach((d:any)=>toArray(d.blocks).forEach((b:any)=>{ if (txt(b?.localImageUri).startsWith('file:')) out.push(b.localImageUri); })));
  return Array.from(new Set(out));
}
/** Copia nella cartella esterna solo le foto che non ci sono ancora. Restituisce quante ne ha copiate. */
export async function syncExternalPhotos(dirUri:string, payload:any) {
  const uris = localPhotoUris(payload);
  if (!uris.length) return 0;
  const files = await SAF.readDirectoryAsync(dirUri);
  let dir = files.find(u => nameOf(u) === photoDirName());
  if (!dir) dir = await SAF.makeDirectoryAsync(dirUri, photoDirName());
  const existing = (await SAF.readDirectoryAsync(dir)).map(nameOf);
  let copied = 0;
  for (const uri of uris) {
    const base = baseName(uri);
    if (existing.some(n => n.startsWith(base))) continue;
    try {
      const b64 = await FileSystem.readAsStringAsync(uri, {encoding:FileSystem.EncodingType.Base64});
      const f = await SAF.createFileAsync(dir, base, 'image/jpeg');
      await FileSystem.writeAsStringAsync(f, b64, {encoding:FileSystem.EncodingType.Base64});
      copied++;
    } catch {}
  }
  return copied;
}

export async function readTextFile(uri:string) { return FileSystem.readAsStringAsync(uri, {encoding:FileSystem.EncodingType.UTF8}); }

export async function writeShareFile(filename:string, data:any) {
  const path = (FileSystem.cacheDirectory || DOC) + filename;
  await FileSystem.writeAsStringAsync(path, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
  return path;
}

export function backupDescription(data:any) {
  const workouts = toArray(data?.history).filter((x:any)=>x.kind==='workout' || x.exercises).length;
  const programs = toArray(data?.bundle?.programs).length;
  return `${workouts} allenamenti · ${programs} schede · esportato ${txt(data?.exportedAt).slice(0,10) || 'n.d.'}`;
}
