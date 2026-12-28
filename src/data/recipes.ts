import type { Recipe } from '../logic/types';
import { CATALOG, OLD_ID } from './catalog';
import { LESS_COMMON_INGREDIENTS } from './curation';

/*
 * Rețetele incluse: scrise de noi, în română și engleză (vezi scripts/catalog și scripts/build-catalog.py).
 * Nimic nu vine din alte site-uri: nici cantități, nici pași, nici poze, nici linkuri.
 */

/** garniturile: planul le pune lângă felul principal (nu apar singure în listă sau în plan) */
export const SIDES: Recipe[] = CATALOG.filter((r) => r.tags?.includes('garnitura'));

const BUILT_IN: Recipe[] = CATALOG.map((r) => {
  // „mai_rar”: linte, năut, bulgur, quinoa… (cine mănâncă de toate le vede rar)
  const less = r.ing.filter(([id]) => LESS_COMMON_INGREDIENTS.has(id)).reduce((a, [, g]) => a + g, 0);
  const total = r.ing.reduce((a, [, g]) => a + g, 0) || 1;
  return less / total > 0.12 ? { ...r, tags: [...(r.tags ?? []), 'mai_rar'] } : r;
});

/** id-ul de azi al unei rețete (cele de dinainte de catalogul nostru au primit alt id) */
export const currentId = (id: string) => OLD_ID[id] ?? id;

/** registrul complet: rețetele incluse + cele adăugate de utilizator */
export const RECIPES: Recipe[] = [...BUILT_IN];
export const RECIPE: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
export const BUILT_IN_COUNT = BUILT_IN.length;
export const BUILT_IN_IDS = new Set(BUILT_IN.map((r) => r.id));

export function setCustomRecipes(custom: Recipe[]) {
  RECIPES.length = 0;
  // rețetele șterse de tine care sunt încă în planuri vechi: se găsesc după id, dar nu mai apar nicăieri
  RECIPES.push(...BUILT_IN, ...custom.filter((r) => !r.hidden));
  for (const k of Object.keys(RECIPE)) delete RECIPE[k];
  for (const r of [...BUILT_IN, ...custom]) RECIPE[r.id] = r;
}
