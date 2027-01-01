import AsyncStorage from '@react-native-async-storage/async-storage';

/*
 * Salvarea pe telefon, cu o siguranță: nu scriu nimic până nu am citit cu bine ce era deja salvat.
 * Altfel, dacă citirea sau migrarea dă greș, aplicația ar pune starea goală peste datele vechi.
 */
export const SAVE_KEY = 'nutritie-v1';
/** aici rămâne o copie a datelor necitite, dacă omul alege să pornească de la zero */
const BROKEN_KEY = 'nutritie-v1-stricat';

let canWrite = false;
export const allowWrites = () => { canWrite = true; };
export const blockWrites = () => { canWrite = false; };

export const safeStorage = {
  getItem: (name: string) => AsyncStorage.getItem(name),
  setItem: (name: string, value: string) => (canWrite ? AsyncStorage.setItem(name, value) : Promise.resolve()),
  removeItem: (name: string) => AsyncStorage.removeItem(name),
};

/** ce e salvat acum, exact cum e (fără să-l interpretez) */
export const readRawSave = () => AsyncStorage.getItem(SAVE_KEY);

export async function keepBrokenSave(): Promise<void> {
  try {
    const raw = await readRawSave();
    if (raw) await AsyncStorage.setItem(BROKEN_KEY, raw);
  } catch { /* dacă nu se poate citi deloc, nu am ce copia */ }
}
