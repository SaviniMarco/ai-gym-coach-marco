// Cache delle immagini (foto macchine e dimostrazioni) nella memoria del telefono:
// scaricate una volta, poi funzionano anche senza internet in palestra.
import { useEffect, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';

const DIR = (FileSystem.documentDirectory || '') + 'imgcache/';
const mem = new Map<string, string>();
let enabled = true;
let dirReady = false;

export function setImageCacheEnabled(v:boolean) { enabled = !!v; }

export function hashUrl(u:string) {
  let h = 5381; for (let i = 0; i < u.length; i++) h = ((h << 5) + h + u.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + '_' + u.length;
}

async function ensureDir() {
  if (dirReady) return;
  try { const i = await FileSystem.getInfoAsync(DIR); if (!i.exists) await FileSystem.makeDirectoryAsync(DIR, {intermediates:true}); dirReady = true; } catch {}
}

/** Restituisce l'uri locale (scaricando se serve), oppure l'url originale se non si può. */
export async function cached(url:string):Promise<string> {
  if (!url || !/^https?:/.test(url) || !FileSystem.documentDirectory) return url;
  const hit = mem.get(url); if (hit) return hit;
  await ensureDir();
  const local = DIR + hashUrl(url) + '.jpg';
  try {
    const info = await FileSystem.getInfoAsync(local);
    if (info.exists && (info as any).size > 0) { mem.set(url, local); return local; }
    if (!enabled) return url;
    const r = await FileSystem.downloadAsync(url, local);
    if (r.status === 200) { mem.set(url, local); return local; }
    await FileSystem.deleteAsync(local, {idempotent:true});
  } catch {}
  return url;
}

export function useCachedUri(url:string|undefined) {
  const [uri, setUri] = useState<string|undefined>(url ? (mem.get(url) || url) : url);
  useEffect(() => {
    let alive = true;
    setUri(url ? (mem.get(url) || url) : url);
    if (url) cached(url).then(u => { if (alive) setUri(u); });
    return () => { alive = false; };
  }, [url]);
  return uri;
}

export async function prefetchAll(urls:string[], onProgress?:(done:number, total:number)=>void) {
  const list = Array.from(new Set(urls.filter(u => /^https?:/.test(u))));
  let done = 0, ok = 0;
  for (const u of list) { const r = await cached(u); if (r !== u) ok++; done++; onProgress?.(done, list.length); }
  return {total:list.length, ok};
}

export async function cacheSize() {
  try { await ensureDir(); return (await FileSystem.readDirectoryAsync(DIR)).length; } catch { return 0; }
}
