import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useSyncExternalStore } from 'react';

/*
 * Pozele rețetelor în browser (iPhone, de pe ecranul principal). Adresa dată de browser („blob:…”) moare la închidere,
 * așa că poza stă în IndexedDB, iar în datele aplicației rămâne doar numele ei („foto:…”).
 */
const KEY = 'foto:';
const mem = new Map<string, string>();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

let db: Promise<IDBDatabase> | undefined;
function open(): Promise<IDBDatabase> {
  return (db ??= new Promise((res, rej) => {
    const r = indexedDB.open('nutritie-poze', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('poze');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
const loaded: Promise<void> = typeof indexedDB === 'undefined' ? Promise.resolve() : open().then((d) => new Promise<void>((res) => {
  const c = d.transaction('poze').objectStore('poze').openCursor();
  c.onsuccess = () => {
    const cur = c.result;
    if (!cur) { listeners.forEach((f) => f()); res(); return; }
    mem.set(String(cur.key), cur.value as string);
    cur.continue();
  };
  c.onerror = () => res();
})).catch(() => {});

async function put(data: string): Promise<string> {
  const key = `${KEY}${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  const d = await open();
  await new Promise<void>((res, rej) => {
    const tx = d.transaction('poze', 'readwrite');
    tx.objectStore('poze').put(data, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
  mem.set(key, data);
  return key;
}
const asData = (b64: string) => (b64.startsWith('data:') ? b64 : `data:image/jpeg;base64,${b64}`);

export async function keepPhoto(uri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: 900 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  if (!out.base64) throw new Error('poza nu s-a putut citi');
  return put(asData(out.base64));
}

export async function photoToText(uri: string): Promise<string | undefined> {
  await loaded;
  return mem.get(uri)?.replace(/^data:[^,]*,/, '');
}

export const photoFromText = (b64: string): Promise<string> => put(asData(b64));

export async function photoExists(uri: string): Promise<boolean> {
  await loaded;
  return mem.has(uri);
}

export function usePhoto(uri?: string): string | undefined {
  const get = () => (uri?.startsWith(KEY) ? mem.get(uri) : uri);
  return useSyncExternalStore(subscribe, get, get);
}
