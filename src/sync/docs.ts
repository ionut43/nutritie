import { portionOf } from '../logic/energy';
import type { Ingredient, Member, PantryItem, Recipe, Settings, WeekPlan } from '../logic/types';

/*
 * Ce împarte o familie pe mai multe telefoane, ca documente: planurile (cu lista de cumpărături),
 * cămara, membrii (fiecare își publică profilul), setările casei, rețetele și ingredientele adăugate de voi.
 * Din profil pleacă doar ce trebuie ca să gătești pentru cineva: numele, ce mănâncă și ce nu, și mărimea porției.
 * Greutatea, caloriile, obiectivul, vârsta, sarcina, afecțiunile și jurnalul rămân doar pe telefonul tău.
 */

export type DocKind = 'plan' | 'pantry' | 'member' | 'settings' | 'recipe' | 'ingredient';
export interface Doc { kind: DocKind; key: string; data: unknown; deleted?: boolean; updated_at?: string }

/** setările casei (aceleași pe toate telefoanele); tema și funcțiile pornite rămân ale fiecăruia */
export const SHARED_SETTINGS = [
  'equipment', 'slots', 'cookingDays', 'maxPrepWeekday', 'maxPrepWeekend', 'recipesPerSession', 'budgetRon',
  'fasting', 'fishOnDispensation', 'variety', 'effort', 'soupDays', 'slotPrefs', 'breakfast', 'mealStyle', 'meatStyle', 'cuisines',
  'dessertsPerWeek', 'stores', 'mainStore', 'shopDay', 'priceArea',
] as const satisfies readonly (keyof Settings)[];

export interface SyncSlice {
  members: Member[];
  plans: Record<string, WeekPlan>;
  pantry: PantryItem[];
  settings: Settings;
  customRecipes: Recipe[];
  customIngredients: Ingredient[];
}

export const docId = (kind: DocKind, key: string) => `${kind}:${key}`;

/** amprentă scurtă a unui document (ca să știu ce s-a schimbat de la ultima sincronizare) */
export function hash(s: string): string {
  let h1 = 5381, h2 = 52711;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = (h1 * 33) ^ c;
    h2 = (h2 * 33) ^ c;
  }
  return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16) + s.length.toString(16);
}

/** corpul de umplutură pentru cineva despre care știm doar mărimea porției (nu se arată nicăieri) */
const BLANK_BODY = { sex: 'f', birthYear: 1990, heightCm: 170, weightKg: 70, activity: 'usor', goal: 'mentinere', rateKg: 0, pregnancy: 'nu', medical: false, kcalAdjust: 0 } as const;

/** ce pleacă spre familie dintr-un profil: o listă de câmpuri permise, ca unul nou adăugat mai târziu să nu scape din greșeală */
export const publicMember = (m: Member) => ({
  id: m.id, name: m.name, diet: m.diet, allergies: m.allergies ?? [], dislikes: m.dislikes ?? [], avoid: m.avoid ?? [],
  taste: m.taste, away: m.away, portion: portionOf(m),
});

/** profilul altcuiva, pe telefonul tău: fără datele lui de corp, chiar dacă vin de la o versiune veche a aplicației */
export const sharedMember = (d: Member): Member => ({ ...BLANK_BODY, ...publicMember({ ...BLANK_BODY, ...d }), isMain: false });

/** are telefonul lui (id de cont), deci profilul lui îl ține doar el */
export const hasOwnPhone = (id: string) => id.startsWith('u_');

/** șterge de pe telefon datele de corp ale celor cu telefonul lor, rămase de la versiunile vechi */
export function forgetPrivate<T extends { members: Member[]; weightLog?: { memberId?: string }[] }>(s: T): T {
  if (!s.members?.some((m) => !m.isMain && hasOwnPhone(m.id))) return s;
  const theirs = new Set(s.members.filter((m) => !m.isMain && hasOwnPhone(m.id)).map((m) => m.id));
  return { ...s, members: s.members.map((m) => (theirs.has(m.id) && !m.portion ? sharedMember(m) : m)),
    ...(s.weightLog ? { weightLog: s.weightLog.filter((w) => !w.memberId || !theirs.has(w.memberId)) } : {}) };
}

/** toate documentele familiei din starea telefonului: id → conținut (JSON) */
export function docsFromState(s: SyncSlice): Map<string, { kind: DocKind; key: string; json: string }> {
  const out = new Map<string, { kind: DocKind; key: string; json: string }>();
  const put = (kind: DocKind, key: string, data: unknown) => out.set(docId(kind, key), { kind, key, json: JSON.stringify(data) });
  for (const p of Object.values(s.plans)) put('plan', p.id, p);
  put('pantry', 'all', s.pantry);
  for (const m of s.members) put('member', m.id, publicMember(m));
  put('settings', 'casa', Object.fromEntries(SHARED_SETTINGS.filter((k) => s.settings[k] !== undefined).map((k) => [k, s.settings[k]])));
  // poza e un fișier de pe telefonul ăsta: adresa ei nu înseamnă nimic pe altul
  for (const { photo: _photo, ...r } of s.customRecipes) put('recipe', r.id, r);
  for (const i of s.customIngredients) put('ingredient', i.id, i);
  return out;
}

/**
 * Același plan schimbat pe două telefoane deodată: păstrez ce s-a bifat pe amândouă
 * (mese mâncate, gătiri făcute, produse cumpărate). Un plan refăcut („Alt plan”) îl înlocuiește pe cel vechi.
 * `selfId`: bifele tale de mese sunt cele de aici, ale celorlalți cele de pe server (altfel o masă debifată revine).
 */
export function mergePlan(local: WeekPlan, remote: WeekPlan, selfId?: string): WeekPlan {
  if (local.createdAt !== remote.createdAt) return local.createdAt > remote.createdAt ? local : remote;
  const union = (a?: string[], b?: string[]) => (a || b ? [...new Set([...(b ?? []), ...(a ?? [])])] : undefined);
  const meals = (a?: string[], b?: string[]) => {
    if (!selfId || (!a && !b)) return union(a, b);
    const mine = (k: string) => k.startsWith(`${selfId}|`);
    return [...new Set([...(b ?? []).filter((k) => !mine(k)), ...(a ?? []).filter(mine)])];
  };
  const doneL = new Set(local.sessions.filter((x) => x.done).map((x) => x.id));
  const checkedL = new Map(local.shopping.map((x) => [x.ingId, !!x.checked]));
  const atL = local.shopAt ?? {}, atR = remote.shopAt ?? {};
  // fiecare produs: bifa sau debifarea cea mai nouă; fără oră (versiuni vechi), bifat pe oricare = bifat
  const checked = (ingId: string, remoteChecked: boolean) => {
    const l = checkedL.get(ingId);
    if (l === undefined) return remoteChecked;
    if (atL[ingId] !== undefined || atR[ingId] !== undefined) return (atL[ingId] ?? 0) > (atR[ingId] ?? 0) ? l : remoteChecked;
    return l || remoteChecked;
  };
  const shopAt = { ...atR };
  for (const [k, v] of Object.entries(atL)) if (v > (shopAt[k] ?? 0)) shopAt[k] = v;
  return {
    ...remote,
    eaten: meals(local.eaten, remote.eaten) ?? [],
    skipped: meals(local.skipped, remote.skipped),
    locked: union(local.locked, remote.locked),
    shoppingDone: remote.shoppingDone || local.shoppingDone || undefined,
    sessions: remote.sessions.map((x) => (doneL.has(x.id) && !x.done ? { ...x, done: true } : x)),
    shopping: remote.shopping.map((x) => { const c = checked(x.ingId, !!x.checked); return c === !!x.checked ? x : { ...x, checked: c || undefined }; }),
    shopAt: Object.keys(shopAt).length ? shopAt : undefined,
  };
}

/** ultima variantă de pe server a cămării și a setărilor: din ea știm cine ce a schimbat */
export interface SyncShadow { pantry?: PantryItem[]; settings?: Partial<Settings> }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** cămara schimbată pe două telefoane: ce s-a adăugat, consumat sau șters pe oricare rămâne */
export function mergePantry(base: PantryItem[], local: PantryItem[], remote: PantryItem[]): PantryItem[] {
  const was = new Map(base.map((x) => [x.id, x]));
  const here = new Map(local.map((x) => [x.id, x]));
  const there = new Set(remote.map((x) => x.id));
  const out: PantryItem[] = [];
  for (const r of remote) {
    const b = was.get(r.id), l = here.get(r.id);
    if (!l) { if (!b || !same(b, r)) out.push(r); continue; } // șters aici și neschimbat acolo: rămâne șters
    if (!b || same(b, l)) out.push(r);
    else if (same(b, r)) out.push(l);
    else {
      const g = r.g + l.g - b.g; // consumat pe amândouă: se scad amândouă
      if (g > 0) out.push({ ...l, g });
    }
  }
  for (const l of local) {
    const b = was.get(l.id);
    if (!there.has(l.id) && (!b || !same(b, l))) out.push(l);
  }
  return out;
}

/** setările casei: fiecare câmp de la cine l-a schimbat; dacă amândoi, câștigă ce ai schimbat aici */
export function mergeSettings(base: Partial<Settings>, local: Settings, remote: Partial<Settings>): Settings {
  const out: Record<string, unknown> = { ...local };
  for (const k of SHARED_SETTINGS) if (remote[k] !== undefined && same(base[k], local[k])) out[k] = remote[k];
  return out as unknown as Settings;
}

/**
 * Documentele venite de pe server, aplicate peste starea telefonului.
 * `pending`: documentele schimbate aici și netrimise încă: ale tale câștigă (pleacă imediat după),
 * iar la planuri se combină bifele de pe ambele telefoane.
 * `selfId`: membrul care ești tu pe telefonul ăsta (profilul tău îl ții tu).
 */
export function applyDocs(s: SyncSlice, docs: Doc[], selfId: string, pending: Set<string>, shadow: SyncShadow = {}): { patch: Partial<SyncSlice>; added: string[]; removed: string[]; shadow: SyncShadow; merged: string[] } {
  const patch: Partial<SyncSlice> = {};
  const seen: SyncShadow = { ...shadow };
  const added: string[] = [];
  const removed: string[] = [];
  const merged: string[] = [];
  let plans = s.plans, members = s.members, recipes = s.customRecipes, ings = s.customIngredients;
  for (const d of docs) {
    const id = docId(d.kind, d.key);
    const mine = pending.has(id);
    if (d.kind === 'plan') {
      const local = plans[d.key];
      if (d.deleted || !d.data) { if (local && !mine) { plans = { ...plans }; delete plans[d.key]; } continue; }
      if (!local && mine) continue; // l-ai șters aici și încă n-a plecat: nu revine
      const remote = d.data as WeekPlan;
      plans = { ...plans, [d.key]: local && mine ? mergePlan(local, remote, selfId) : remote };
      if (local && mine) merged.push(d.key);
    } else if (d.kind === 'pantry') {
      if (d.deleted || !Array.isArray(d.data)) continue;
      const remote = d.data as PantryItem[];
      if (!mine) patch.pantry = remote;
      else if (shadow.pantry) patch.pantry = mergePantry(shadow.pantry, s.pantry, remote);
      else continue; // fără variantă de pornire nu pot combina: rămâne ce e aici
      seen.pantry = remote;
    } else if (d.kind === 'settings') {
      if (d.deleted || !d.data || typeof d.data !== 'object') continue;
      const remote = d.data as Partial<Settings>;
      if (!mine) patch.settings = { ...s.settings, ...remote };
      else if (shadow.settings) patch.settings = mergeSettings(shadow.settings, s.settings, remote);
      else continue;
      seen.settings = remote;
    } else if (d.kind === 'member') {
      if (d.key === selfId) continue; // profilul tău e cel de pe telefonul tău
      const has = members.some((m) => m.id === d.key);
      if (d.deleted || !d.data) {
        if (has) { members = members.filter((m) => m.id !== d.key); removed.push(d.key); }
        continue;
      }
      if (!has && mine && !hasOwnPhone(d.key)) continue; // șters aici; cine are telefonul lui vine mereu de la el
      const m = { ...sharedMember(d.data as Member), id: d.key };
      // profilul cuiva cu telefonul lui vine mereu de la el; pe cei adăugați de mână (copii, bunici) îi păstrez cu datele scrise aici
      if (has) {
        if (!mine || hasOwnPhone(d.key)) members = members.map((x) => (x.id !== d.key ? x : x.portion || hasOwnPhone(d.key) ? m
          : { ...x, name: m.name, diet: m.diet, allergies: m.allergies, dislikes: m.dislikes, avoid: m.avoid, taste: m.taste, away: m.away }));
      }
      else { members = [...members, m]; added.push(d.key); }
    } else if (d.kind === 'recipe') {
      if (d.deleted || !d.data) { if (!mine) recipes = recipes.filter((r) => r.id !== d.key); continue; }
      if (mine) continue; // schimbată sau ștearsă aici: pleacă a ta
      // poza făcută pe telefonul ăsta rămâne; cea de pe alt telefon nu se poate deschide aici
      const { photo: _theirs, ...got } = d.data as Recipe;
      const photo = recipes.find((r) => r.id === d.key)?.photo;
      recipes = [...recipes.filter((r) => r.id !== d.key), { ...got, id: d.key, ...(photo ? { photo } : {}) }];
    } else if (d.kind === 'ingredient') {
      if (d.deleted || !d.data) { if (!mine) ings = ings.filter((r) => r.id !== d.key); continue; }
      if (mine) continue;
      ings = [...ings.filter((r) => r.id !== d.key), { ...(d.data as Ingredient), id: d.key }];
    }
  }
  if (plans !== s.plans) patch.plans = plans;
  if (members !== s.members) patch.members = members;
  if (recipes !== s.customRecipes) patch.customRecipes = recipes;
  if (ings !== s.customIngredients) patch.customIngredients = ings;
  return { patch, added, removed, shadow: seen, merged };
}

/**
 * Pe fiecare telefon profilul tău are id-ul „me”. Într-o familie fiecare are nevoie de id-ul lui,
 * așa că la intrare „me” devine id-ul contului tău peste tot (membri, planuri, jurnal, greutate).
 */
export function renameMemberId<T extends object>(state: T, from: string, to: string): T {
  if (from === to) return state;
  const esc = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const json = JSON.stringify(state)
    .replace(new RegExp(`"${esc}"`, 'g'), JSON.stringify(to))
    .replace(new RegExp(`"${esc}\\|`, 'g'), `"${to}|`)
    .replace(new RegExp(`\\|${esc}\\|`, 'g'), `|${to}|`);
  return JSON.parse(json) as T;
}
