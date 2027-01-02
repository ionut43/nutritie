import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';

/*
 * Pozele rețetelor tale. În datele aplicației stă doar adresa pozei, nu poza (datele au un loc limitat);
 * pe telefon poza e un fișier, în varianta web (photos.web.ts) stă în IndexedDB.
 */

async function small(uri: string) {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: 900 });
  const img = await ctx.renderAsync();
  return img.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
}
const newFile = () => new File(Paths.document, `reteta_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}.jpg`);

/** păstrează o poză aleasă sau făcută acum (micșorată); întoarce adresa ei */
export async function keepPhoto(uri: string): Promise<string> {
  const f = newFile();
  await new File((await small(uri)).uri).copy(f);
  return f.uri;
}

/** poza, ca text, pentru backup */
export async function photoToText(uri: string): Promise<string | undefined> {
  return new File(uri).exists ? (await small(uri)).base64 : undefined;
}

/** poza dintr-un backup; întoarce adresa ei de aici */
export async function photoFromText(b64: string): Promise<string> {
  const f = newFile();
  f.create();
  f.writeSync(b64, { encoding: 'base64' });
  return f.uri;
}

export async function photoExists(uri: string): Promise<boolean> {
  try { return new File(uri).exists; } catch { return false; }
}

/** adresa pe care o poate arăta o imagine */
export const usePhoto = (uri?: string): string | undefined => uri;
