import { ING } from '../data/ingredients';

const nf = (x: number, d = 1) => x.toLocaleString('ro-RO', { maximumFractionDigits: d });

function roundG(g: number): number {
  if (g >= 1000) return Math.round(g / 50) * 50;
  if (g >= 100) return Math.round(g / 10) * 10;
  if (g >= 20) return Math.round(g / 5) * 5;
  return Math.max(1, Math.round(g));
}

/* În aplicație totul se ține în grame; la lichide omul vede și scrie mililitri. */
export const unitOf = (ingId: string): 'ml' | 'g' => (ING[ingId]?.unit === 'ml' ? 'ml' : 'g');
const perMl = (ingId: string) => (unitOf(ingId) === 'ml' ? ING[ingId].density ?? 1 : 1);
export const toShown = (ingId: string, g: number) => Math.round((g / perMl(ingId)) * 10) / 10;
export const fromShown = (ingId: string, v: number) => Math.round(v * perMl(ingId) * 10) / 10;

export function fmtMass(g: number): string {
  const r = roundG(g);
  return r >= 1000 ? `${nf(r / 1000, 2)} kg` : `${r} g`;
}

export function fmtQty(ingId: string, g: number): string {
  const i = ING[ingId];
  if (!i) return fmtMass(g);
  if (i.staple && g < 5) return 'după gust';
  if (i.unit === 'buc' && i.gPerPiece) {
    const n = Math.round((g / i.gPerPiece) * 2) / 2;
    if (n >= 0.5 && i.gPerPiece >= 30) return `${nf(n)} buc (${fmtMass(g)})`;
    if (n >= 1 && i.gPerPiece < 30) return `${Math.round(n)} ${i.id === 'usturoi' ? 'căței' : 'buc'}`;
  }
  if (i.unit === 'ml') {
    const ml = g / (i.density ?? 1);
    if (ml < 20) {
      const lg = ml / 15;
      const big = Math.round(lg * 2) / 2, small = Math.max(1, Math.round(ml / 5));
      return lg >= 0.75 ? `${nf(big)} ${big > 1 ? 'linguri' : 'lingură'}` : `${small} ${small > 1 ? 'lingurițe' : 'linguriță'}`;
    }
    const r = roundG(ml);
    return r >= 1000 ? `${nf(r / 1000, 2)} l` : `${r} ml`;
  }
  return fmtMass(g);
}

export function fmtPackage(ingId: string, packages: number): string {
  const i = ING[ingId];
  if (!i) return `${packages}`;
  // de la cântar: „600 g”; ce se ia la bucată: „3 buc (450 g)”
  if (i.step) return i.gPerPiece && i.gPerPiece >= 30 ? fmtQty(ingId, packages * i.pkg) : fmtMass(packages * i.pkg);
  if (i.unit === 'ml') {
    const ml = i.pkg / (i.density ?? 1);
    return `${packages} × ${ml >= 1000 ? `${nf(ml / 1000, 2)} l` : `${Math.round(ml)} ml`}`;
  }
  if (i.unit === 'buc' && i.gPerPiece && i.id !== 'oua' && i.pkg === i.gPerPiece) return `${packages} buc`;
  if (i.id === 'oua') return `${packages} × 10 buc`;
  return `${packages} × ${fmtMass(i.pkg)}`;
}

export const fmtRon = (x: number) => `${nf(x, 0)} lei`;
export const fmtKcal = (x: number) => `${Math.round(x)} kcal`;
export { nf };
