import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { readRawSave } from '../store/safeStorage';
import type { Recipe } from '../logic/types';
import { exportData, useStore } from '../store/useStore';
import { photoExists, photoFromText, photoToText } from './photos';

/** Salvează toate datele într-un fișier și deschide meniul de partajare (iCloud, Drive, e-mail) */
export async function exportBackup(): Promise<boolean> {
  // pozele rețetelor tale stau separat de date: le pun lângă ele, ca să ajungă și pe alt telefon
  const photos: Record<string, string> = {};
  for (const r of useStore.getState().customRecipes) {
    if (!r.photo) continue;
    try { const b64 = await photoToText(r.photo); if (b64) photos[r.id] = b64; } catch { /* poza lipsă nu oprește backup-ul */ }
  }
  const ok = await shareJson(`nutritie-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ ...exportData(), photos }));
  if (ok) useStore.getState().markBackup();
  return ok;
}

/**
 * Datele exact cum sunt salvate, pentru când aplicația nu le poate încărca. Dacă sunt JSON valid, le pun în forma
 * unui backup (se pot restaura din aplicație); altfel pleacă neschimbate.
 */
export async function exportRawSave(): Promise<boolean> {
  const raw = await readRawSave();
  if (!raw) return false;
  let json = raw;
  try {
    const d = JSON.parse(raw);
    if (d?.state) json = JSON.stringify({ app: 'nutritie', version: 1, exportedAt: new Date().toISOString(), state: d.state });
  } catch { /* stricat: îl dau cum e */ }
  return shareJson(`nutritie-recuperare-${new Date().toISOString().slice(0, 10)}.json`, json);
}

async function shareJson(name: string, json: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    return true;
  }
  const f = new File(Paths.cache, name);
  f.create({ overwrite: true });
  f.writeSync(json); // write() fără Sync se termină mai târziu: pleca la trimis un fișier gol sau pe jumătate
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Salvează backup-ul', UTI: 'public.json' });
  return true;
}

/** Pune datele dintr-un backup în aplicație, cu tot cu pozele rețetelor (câte sunt în el) */
export async function restoreBackup(d: unknown): Promise<boolean> {
  const b = d as { photos?: Record<string, string>; state?: { customRecipes?: Recipe[] } };
  const list = b?.state?.customRecipes;
  if (!Array.isArray(list)) return useStore.getState().importData(d);
  const customRecipes: Recipe[] = [];
  for (const r of list) {
    let photo: string | undefined;
    try {
      const b64 = b.photos?.[r.id];
      if (r.photo && (await photoExists(r.photo))) photo = r.photo; // același telefon: poza e deja aici
      else if (b64) photo = await photoFromText(b64);
    } catch { /* fără poză */ }
    customRecipes.push({ ...r, photo });
  }
  return useStore.getState().importData({ ...b, state: { ...b.state, customRecipes } });
}

/** Citește un backup ales de utilizator; întoarce datele, null dacă fișierul nu e valid, undefined dacă ai renunțat */
export async function pickBackup(): Promise<unknown | null | undefined> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled) return undefined;
  try {
    const text = Platform.OS === 'web' ? await (await fetch(res.assets[0].uri)).text() : await new File(res.assets[0].uri).text();
    const d = JSON.parse(text);
    return d?.app === 'nutritie' && d?.state ? d : null;
  } catch {
    return null;
  }
}

/*
 * Copie automată pe telefon, o dată pe săptămână (ultimele 4). Te apără dacă ceva se strică în aplicație;
 * pentru schimbarea telefonului rămâne „Fă backup” (în Drive, iCloud sau pe e-mail).
 */
const autoDir = () => new Directory(Paths.document, 'copii');

/* În Safari (varianta web) copiile stau în IndexedDB, nu în fișiere. */
type WebCopy = { name: string; dateISO: string; json: string };
let webCopies: WebCopy[] = [];
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('nutritie', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copii', { keyPath: 'name' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbAll(): Promise<WebCopy[]> {
  const db = await idb();
  return new Promise((res, rej) => {
    const q = db.transaction('copii').objectStore('copii').getAll();
    q.onsuccess = () => res((q.result as WebCopy[]).sort((a, b) => b.dateISO.localeCompare(a.dateISO)));
    q.onerror = () => rej(q.error);
  });
}
async function webAutoBackup(force: boolean) {
  try {
    webCopies = await idbAll();
    const st = useStore.getState();
    if (!st.onboarded) return;
    const today = new Date().toISOString().slice(0, 10);
    const last = webCopies[0];
    if (!force && last && (Date.parse(today) - Date.parse(last.dateISO)) / 86400000 < 7) return;
    const db = await idb();
    const tx = db.transaction('copii', 'readwrite');
    const os = tx.objectStore('copii');
    os.put({ name: `nutritie-auto-${today}.json`, dateISO: today, json: JSON.stringify(exportData()) });
    for (const old of [{ name: `nutritie-auto-${today}.json`, dateISO: today, json: '' }, ...webCopies.filter((c) => c.dateISO !== today)].slice(4)) os.delete(old.name);
    await new Promise((res) => { tx.oncomplete = res; tx.onerror = res; });
    webCopies = await idbAll();
  } catch { /* nimic */ }
}

export function autoBackups(): { name: string; uri: string; dateISO: string }[] {
  if (Platform.OS === 'web') return webCopies.map((c) => ({ name: c.name, uri: `idb:${c.name}`, dateISO: c.dateISO }));
  try {
    const d = autoDir();
    if (!d.exists) return [];
    return d.list().filter((x): x is File => x instanceof File && x.name.startsWith('nutritie-auto-'))
      .map((f) => ({ name: f.name, uri: f.uri, dateISO: f.name.slice(14, 24) }))
      .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  } catch {
    return [];
  }
}

export function autoBackup(force = false): boolean {
  if (Platform.OS === 'web') { void webAutoBackup(force); return true; }
  try {
    const st = useStore.getState();
    if (!st.onboarded) return false;
    const today = new Date().toISOString().slice(0, 10);
    const last = autoBackups()[0];
    if (!force && last && (Date.parse(today) - Date.parse(last.dateISO)) / 86400000 < 7) return false;
    const d = autoDir();
    if (!d.exists) d.create({ intermediates: true });
    const f = new File(d, `nutritie-auto-${today}.json`);
    f.create({ overwrite: true });
    f.writeSync(JSON.stringify(exportData()));
    for (const old of autoBackups().slice(4)) { try { new File(old.uri).delete(); } catch { /* nimic */ } }
    return true;
  } catch {
    return false;
  }
}

export async function readBackup(uri: string): Promise<unknown | null> {
  try {
    const text = uri.startsWith('idb:') ? (await idbAll()).find((c) => `idb:${c.name}` === uri)?.json ?? '' : await new File(uri).text();
    const d = JSON.parse(text);
    return d?.app === 'nutritie' && d?.state ? d : null;
  } catch {
    return null;
  }
}
