/// <reference types="node" />
/*
 * Greșeli reparate, câte un test pentru fiecare, ca să nu se întoarcă. Rulează: npx tsx scripts/test-bugs.ts
 * Partea de familie merge cu un server de jucărie, în memorie: nu atinge Supabase.
 */
process.env.TZ = 'Europe/Bucharest'; // ora de vară contează la socotit zilele
import assert from 'node:assert/strict';
import type { FoodLogEntry, Member, Slot, WeekPlan } from '../src/logic/types';

const mem: Record<string, string> = {};
(globalThis as Record<string, unknown>).window = { localStorage: {
  getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; },
} };

// ── serverul de jucărie ───────────────────────────────────────────────────
type Row = { household_id: string; kind: string; key: string; data: unknown; deleted: boolean; updated_at: string };
const server = { rows: new Map<string, Row>(), fail: false, failDocs: false, upserts: 0, clock: Date.parse('2030-01-01T00:00:00Z') };
const put = (kind: string, key: string, data: unknown, deleted = false) => {
  server.clock += 1000;
  server.rows.set(`${kind}:${key}`, { household_id: 'fam', kind, key, data: data === null ? null : JSON.parse(JSON.stringify(data)), deleted, updated_at: new Date(server.clock).toISOString() });
};
const query = (table: string) => {
  const filters: ((r: Row) => boolean)[] = [];
  const res = async () => {
    await new Promise((r) => setTimeout(r, 5));
    if (server.fail || (server.failDocs && table === 'household_docs')) return { data: null, error: new Error('Failed to fetch') };
    if (table === 'households') return { data: { id: 'fam', name: 'Familia', invite_code: 'ABC234' }, error: null };
    if (table === 'household_members') return { data: [], error: null };
    return { data: JSON.parse(JSON.stringify([...server.rows.values()].filter((r) => filters.every((f) => f(r))))), error: null };
  };
  const q: Record<string, unknown> = {
    select: () => q, order: () => q, single: () => q, delete: () => q,
    eq: () => q,
    in: (c: 'kind' | 'key', xs: string[]) => { filters.push((r) => xs.includes(r[c])); return q; },
    gt: (c: 'updated_at', v: string) => { filters.push((r) => r[c] > v); return q; },
    upsert: async (rows: Row | Row[]) => {
      await new Promise((r) => setTimeout(r, 5));
      if (server.fail) return { error: new Error('Failed to fetch') };
      server.upserts++;
      for (const r of Array.isArray(rows) ? rows : [rows]) put(r.kind, r.key, r.data, r.deleted);
      return { error: null };
    },
    then: (ok: (x: unknown) => unknown, bad: (e: unknown) => unknown) => res().then(ok, bad),
  };
  return q;
};
const channel: Record<string, unknown> = { on: () => channel, subscribe: () => channel };
const supabase = {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'aaaaaaaa-bbbb-cccc' } } } }) },
  rpc: async () => (server.fail ? { data: null, error: new Error('Failed to fetch') } : { data: { id: 'fam' }, error: null }),
  from: query, channel: () => channel, removeChannel: async () => {},
};
const clientPath = require.resolve('../src/sync/client');
require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: { supabase } } as unknown as NodeModule;

const { useStore, DEFAULT_SETTINGS, newMember, exportData } = require('../src/store/useStore') as typeof import('../src/store/useStore');
const { allowWrites } = require('../src/store/safeStorage') as typeof import('../src/store/safeStorage');
const { addDays, fromISO, todayISO, toISO } = require('../src/logic/dates') as typeof import('../src/logic/dates');
const fam = require('../src/sync/family') as typeof import('../src/sync/family');
const docs = require('../src/sync/docs') as typeof import('../src/sync/docs');

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const S = () => useStore.getState();
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const today = todayISO();
const SELF = 'u_aaaaaaaabb';
const FAM = { id: 'fam', name: 'Familia', code: 'ABC234', userId: 'aaaaaaaa-bbbb-cccc', people: [] };
const household = (ids: string[]) => ({ memberIds: ids, guests: 0, applyFasting: false });

function fresh(id = 'me', extra: Member[] = []) {
  fam.stopSync();
  server.rows.clear(); server.fail = false; server.upserts = 0;
  S().resetAll();
  S().completeOnboarding([{ ...newMember(true, 'Ana'), id }, ...extra], clone(DEFAULT_SETTINGS));
  return S().members[0];
}
/** telefon aflat deja în familie, cu totul sincronizat */
async function synced() {
  fresh(SELF);
  const plan = S().generate(today, household([SELF]), 7);
  S().addPantry('orez', 500);
  S().setFamily(FAM);
  await fam.push();
  assert.ok(server.rows.has(`plan:${plan.id}`));
  return plan;
}

const tests: [string, () => unknown][] = [];
const t = (name: string, fn: () => unknown) => tests.push([name, fn]);

// ── planul ────────────────────────────────────────────────────────────────
t('planul săptămânii de la ora de vară nu-l șterge pe cel de dinainte', () => {
  const me = fresh();
  S().generate('2027-03-22', household([me.id]), 1);
  S().generate('2027-03-29', household([me.id]), 2);
  assert.ok(S().plans['2027-03-22'], 'planul 22-28 martie a dispărut');
  // suprapunerea adevărată tot se înlocuiește
  S().generate('2027-03-27', household([me.id]), 3);
  assert.deepEqual(Object.keys(S().plans), ['2027-03-27']);
});

t('plan refăcut sau șters în mijlocul zilei: ce ai mâncat nu se mai cere și nu se dublează', () => {
  const me = fresh();
  const p = S().generate(today, household([me.id]), 1);
  const m = p.meals.find((x) => x.day === 0 && x.slot === 'mic_dejun')!;
  S().toggleEaten(p.id, 0, 'mic_dejun');
  S().rateMeal(p.id, `${me.id}|0|mic_dejun`, m.recipeId, 1);
  S().generate(today, household([me.id]), 2);
  assert.equal(S().foodLog.length, 1);
  const f = S().foodLog[0];
  assert.equal(f.mealKey, undefined); assert.equal(f.planId, undefined); assert.equal(f.slot, 'mic_dejun'); assert.equal(f.ref, `r:${m.recipeId}`);
  assert.ok(!S().pendingMeals(today).some((x) => x.slot === 'mic_dejun'), 'micul dejun mâncat se cere din nou');
  assert.deepEqual(S().mealRatings, {}, 'nota a trecut pe alt fel de mâncare');
  assert.equal(S().ratings[m.recipeId].up, 1, 'nota rețetei trebuie să rămână');
  const p2 = S().plans[today];
  S().toggleEaten(p2.id, 0, 'pranz');
  S().deletePlan(p2.id);
  assert.ok(S().foodLog.every((x) => !x.mealKey && x.slot), 'jurnalul arată spre un plan șters');
});

t('ce ai mâncat pe lângă masă nu ține locul mesei din plan', () => {
  const me = fresh();
  S().generate(today, household([me.id]), 1);
  const before = S().pendingMeals(today).length;
  const food = { memberId: me.id, dateISO: today, label: 'covrig', kcal: 200, p: 5, c: 40, f: 2, slot: 'pranz' as Slot };
  S().addFood({ ...food, extra: true });
  assert.equal(S().pendingMeals(today).length, before, 'prânzul din plan a dispărut din întrebare');
  S().addFood(food);
  assert.equal(S().pendingMeals(today).length, before - 1);
});

t('o cântărire greșită, ștearsă, nu mai schimbă caloriile', () => {
  fresh();
  const d = toISO(addDays(fromISO(today), -3));
  S().addWeight(80, d); S().addWeight(180, today);
  assert.equal(S().members[0].weightKg, 180);
  S().removeWeight(today);
  assert.equal(S().members[0].weightKg, 80);
});

t('produsele cumpărate nu rămân bifate pentru data viitoare', () => {
  const me = fresh();
  const p = S().generate(today, household([me.id]), 1);
  const it = S().plans[p.id].shopping.find((x) => x.packages > 0)!;
  S().toggleShopItem(p.id, it.ingId);
  S().buyItems(p.id, [it.ingId]);
  const entry = S().pantry.find((x) => x.ingId === it.ingId)!;
  S().removePantry(entry.id); // s-a terminat: trebuie iar
  const again = S().plans[p.id].shopping.find((x) => x.ingId === it.ingId)!;
  assert.ok(again.packages > 0);
  assert.ok(!again.checked, 'apare deja în coș');
});

t('o schimbare de preferințe nu atinge masa pe care ai mâncat-o deja', () => {
  const me = fresh();
  const p = S().generate(today, household([me.id]), 1);
  const m = p.meals.find((x) => x.day === 0 && x.slot === 'pranz')!;
  // masa e mâncată, dar gătirea nu e bifată (ai apăsat doar „Am mâncat-o” la o oală pentru mai multe zile)
  useStore.setState({ plans: { [p.id]: { ...p, eaten: [`${me.id}|0|pranz`] } } });
  S().toggleDislike(m.recipeId);
  const after = S().plans[p.id].meals.find((x) => x.day === 0 && x.slot === 'pranz')!;
  assert.equal(after.recipeId, m.recipeId, 'masa mâncată s-a schimbat în alta');
  assert.ok(!S().plans[p.id].meals.some((x) => x.day > 0 && x.recipeId === m.recipeId), 'mesele rămase trebuiau schimbate');
});

t('restaurarea unui backup când ești în familie nu te dublează și nu pornește blocarea', () => {
  fresh();
  S().addWeight(70);
  S().setLock(true);
  const backup = clone(exportData());
  S().setLock(false);
  fresh(SELF); S().setFamily(FAM);
  assert.ok(S().importData(backup));
  assert.equal(S().members.find((m) => m.isMain)!.id, SELF, 'id-ul din backup a rămas „me”');
  assert.equal(S().weightLog[0].memberId, SELF);
  assert.equal(S().activeMemberId, SELF);
  assert.equal(S().lockEnabled, false, 'blocarea cu amprentă vine de pe alt telefon');
  assert.equal(S().importData({ app: 'nutritie', state: { members: [null], plans: { x: {} } } }), false, 'un fișier stricat nu trebuie să închidă aplicația');
});

t('ștergerea datelor păstrează limba aleasă', () => {
  fresh(); S().setLanguage('en'); S().resetAll();
  assert.equal(S().lang, 'en'); S().setLanguage('ro');
});

t('rezumatul numără doar mesele tale, nu și pe ale familiei', () => {
  const { weekRecap } = require('../src/logic/recap') as typeof import('../src/logic/recap');
  const me = fresh();
  const p = S().generate(today, household([me.id]), 1);
  const plan = { ...p, eaten: [`${me.id}|0|pranz`, 'u_altcineva|0|pranz', 'u_altcineva|0|cina'] };
  assert.equal(weekRecap(today, [], [plan], [], [], {}, me.id).mealsFromPlan, 1);
  const spend = [{ id: 'a', dateISO: today, store: 'lidl' as const, amount: 100, nonFood: 40, source: 'bon' as const }];
  assert.equal(weekRecap(today, [], [plan], spend, [], {}, me.id).spent, 60, 'detergentul nu e mâncare');
});

t('lacătul pe micul dejun nu trece peste o alergie', () => {
  const { generatePlan } = require('../src/logic/planner') as typeof import('../src/logic/planner');
  const { RECIPES } = require('../src/data/recipes') as typeof import('../src/data/recipes');
  const { recipeAllergens } = require('../src/logic/nutrition') as typeof import('../src/logic/nutrition');
  const me = fresh();
  const r = RECIPES.find((x) => x.meal.includes('mic_dejun') && recipeAllergens(x).includes('oua'))!;
  S().upsertMember({ ...me, allergies: ['oua'] });
  const p = generatePlan({ ...S().planInput(today, household([me.id]), 3), locked: [{ day: 1, slot: 'mic_dejun', recipeId: r.id }] });
  assert.notEqual(p.meals.find((m) => m.day === 1 && m.slot === 'mic_dejun')!.recipeId, r.id);
});

// ── familia pe mai multe telefoane ────────────────────────────────────────
type PlanRow = { data: WeekPlan };
const onServer = (id: string) => (server.rows.get(`plan:${id}`) as unknown as PlanRow).data;

t('familie: bifele celuilalt telefon nu se pierd când trimiți fără să fi primit', async () => {
  const p = await synced();
  const it = p.shopping.find((x) => x.packages > 0)!;
  put('plan', p.id, { ...p, eaten: ['u_celalalt|0|pranz'], shopping: p.shopping.map((x) => (x.ingId === it.ingId ? { ...x, checked: true } : x)), shopAt: { [it.ingId]: Date.now() } });
  S().toggleEaten(p.id, 0, 'cina'); // aici încă nu am aflat ce a bifat celălalt
  await fam.push();
  assert.ok(onServer(p.id).eaten.includes('u_celalalt|0|pranz'), 'masa bifată de celălalt s-a pierdut');
  assert.ok(onServer(p.id).eaten.includes(`${SELF}|0|cina`));
  assert.ok(onServer(p.id).shopping.find((x) => x.ingId === it.ingId)!.checked, 'produsul pus în coș de celălalt s-a pierdut');
});

t('familie: masa debifată nu revine singură', async () => {
  const p = await synced();
  S().toggleEaten(p.id, 0, 'pranz'); await fam.push();
  S().toggleEaten(p.id, 0, 'pranz', true);
  await fam.pull(true);
  assert.ok(!S().plans[p.id].eaten.includes(`${SELF}|0|pranz`), 'debifată aici, dar a revenit de pe server');
  await fam.push();
  assert.ok(!onServer(p.id).eaten.includes(`${SELF}|0|pranz`));
});

t('familie: ce ai șters fără internet rămâne șters', async () => {
  const p = await synced();
  S().deletePlan(p.id);
  await fam.pull(true); // aplicația pornește: întâi primește, apoi trimite
  assert.ok(!S().plans[p.id], 'planul șters a revenit');
  await fam.push();
  assert.equal(server.rows.get(`plan:${p.id}`)!.deleted, true);
});

t('familie: la intrare câștigă cămara și setările familiei, chiar dacă sincronizarea pornește imediat', async () => {
  fresh();
  S().addPantry('orez', 777); S().updateSettings({ budgetRon: 111 });
  const mine = S().generate(toISO(addDays(fromISO(today), 2)), household(['me']), 5);
  S().toggleEaten(mine.id, 0, 'pranz');
  const theirs = { ...clone(mine), id: today, startISO: today, household: household(['u_ana']), eaten: [] };
  put('pantry', 'all', [{ id: 'x1', ingId: 'cartofi', g: 1000, addedISO: today, expiresISO: today }]);
  put('settings', 'casa', { budgetRon: 650 });
  put('plan', today, theirs);
  // ca în aplicație: cum apare familia, pornește sincronizarea
  let started = false;
  const off = useStore.subscribe((s) => { if (s.family && !started) { started = true; void fam.startSync(); } });
  await fam.joinFamily('ABC234'); await wait(80); off();
  assert.equal((server.rows.get('settings:casa')!.data as { budgetRon: number }).budgetRon, 650, 'bugetul familiei a fost înlocuit');
  assert.deepEqual((server.rows.get('pantry:all')!.data as { ingId: string }[]).map((x) => x.ingId), ['cartofi'], 'cămara familiei a fost înlocuită');
  assert.equal(S().settings.budgetRon, 650);
  assert.deepEqual(Object.keys(S().plans), [today], 'au rămas două planuri pentru aceleași zile');
  assert.ok(S().foodLog.every((f) => !f.mealKey), 'jurnalul arată spre planul înlocuit');
});

t('familie: intrarea întreruptă de net nu te lasă pe jumătate înăuntru', async () => {
  fresh();
  put('settings', 'casa', { budgetRon: 650 });
  server.failDocs = true;
  await assert.rejects(fam.joinFamily('ABC234'));
  server.failDocs = false;
  assert.equal(S().family, undefined, 'ești în familie, dar fără datele ei (următoarea trimitere le-ar înlocui)');
});

t('familie: după o cădere a netului încearcă din nou singură', async () => {
  const p = await synced();
  await fam.startSync();
  fam.RETRY.ms = 60;
  server.fail = true;
  S().toggleEaten(p.id, 0, 'pranz');
  fam.schedulePush(1); await wait(40);
  assert.equal(S().syncStatus.state, 'offline');
  server.fail = false; await wait(200);
  assert.ok(onServer(p.id).eaten.includes(`${SELF}|0|pranz`), 'nu a mai încercat');
  fam.RETRY.ms = 30_000;
});

t('familie: dacă ieși cât vine ceva de pe server, nu se mai aplică', async () => {
  const p = await synced();
  put('plan', p.id, { ...p, eaten: ['u_celalalt|0|pranz'] });
  const going = fam.pull(true);
  S().setFamily(undefined);
  await going.catch(() => {});
  assert.deepEqual(S().plans[p.id].eaten, []);
  assert.deepEqual(S().syncBase, {});
});

t('familie: planul refăcut de altcineva nu lasă jurnalul agățat de cel vechi', async () => {
  const p = await synced();
  S().toggleEaten(p.id, 0, 'mic_dejun'); await fam.push();
  put('plan', p.id, { ...p, createdAt: new Date(Date.now() + 5000).toISOString(), eaten: [] });
  await fam.pull(true);
  assert.equal(S().foodLog[0].mealKey, undefined); assert.equal(S().foodLog[0].slot, 'mic_dejun');
});

t('familie: cel adăugat de mână care intră cu telefonul lui are o singură porție', async () => {
  const alex: Member = { ...newMember(false, 'Alexia'), id: 'm_alexia' };
  fresh(SELF, [alex]);
  const p = S().generate(today, household([SELF, 'm_alexia']), 4);
  S().setFamily(FAM); await fam.push();
  // telefonul ei s-a adăugat în plan, lângă cea scrisă de mână
  const both = (sh: { memberId: string; factor: number }[]) => [...sh, { memberId: 'u_alexia', factor: 1 }];
  put('member', 'u_alexia', docs.publicMember({ ...alex, id: 'u_alexia' }));
  put('plan', p.id, { ...p, household: household([SELF, 'm_alexia', 'u_alexia']), meals: p.meals.map((m) => ({ ...m, shares: both(m.shares), sides: m.sides?.map((x) => ({ ...x, shares: both(x.shares) })) })), sessions: p.sessions.map((x) => ({ ...x, portions: x.portions + 1 })) });
  await fam.pull(true);
  const q = S().plans[p.id];
  assert.deepEqual(q.household.memberIds, [SELF, 'u_alexia']);
  for (const m of q.meals) assert.deepEqual(m.shares.map((x) => x.memberId).sort(), [SELF, 'u_alexia'].sort(), 'porție numărată de două ori');
  // se gătește exact cât mănâncă cei doi (farfuriile din oala aia), nu și pentru al treilea
  for (const s of q.sessions.filter((x) => !x.done)) {
    const eat = q.meals.flatMap((m) => [m, ...(m.sides ?? [])]).filter((m) => m.sessionId === s.id).flatMap((m) => m.shares).reduce((a, x) => a + x.factor, 0);
    assert.ok(Math.abs((s.eat ?? s.portions) - eat) <= 0.05, `gătirea ${s.id}: ${s.eat} porții pentru ${eat}`);
  }
});

t('familie: poza unei rețete rămâne pe telefonul unde a fost făcută și nu strică rețeta pe celelalte', async () => {
  await synced();
  const r = { id: 'u_r1', name: 'Tocăniță', meal: ['principal'], servings: 2, prep: 30, keepsDays: 2, equipment: [], ing: [['cartofi', 400]], steps: ['Fierbe.'], custom: true, photo: 'file:///telefonul-meu/poza.jpg' } as unknown as import('../src/logic/types').Recipe;
  S().saveRecipe(r); await fam.push();
  assert.equal((server.rows.get('recipe:u_r1')!.data as { photo?: string }).photo, undefined, 'adresa pozei de pe telefon a plecat la ceilalți');
  put('recipe', 'u_r1', { ...r, name: 'Tocăniță bună', photo: 'file:///alt-telefon/x.jpg' });
  await fam.pull(true);
  const here = S().customRecipes.find((x) => x.id === 'u_r1')!;
  assert.equal(here.name, 'Tocăniță bună'); assert.equal(here.photo, 'file:///telefonul-meu/poza.jpg');
});

t('produs scanat: băutura cu 0 kcal se acceptă, iar „500ml” e în ml', () => {
  const { offToIngredient, parseQuantity } = require('../src/logic/products') as typeof import('../src/logic/products');
  const apa = offToIngredient('123', { product_name: 'Apă', quantity: '500ml', nutriments: { 'energy-kcal_100g': 0, energy_100g: 0 } });
  assert.ok(apa, 'produsul cu 0 kcal a fost respins');
  assert.equal(apa.kcal, 0); assert.equal(apa.unit, 'ml'); assert.equal(apa.pkg, 500);
  assert.equal(parseQuantity('400 gr'), 400); assert.equal(parseQuantity('1,5 l'), 1500);
  assert.equal(offToIngredient('1', { product_name: 'X', nutriments: {} }), null);
  assert.equal(offToIngredient('1', { product_name: 'X', quantity: '400 g', nutriments: { energy_100g: 418.4 } })!.kcal, 100);
});

const { RECIPE } = require('../src/data/recipes') as typeof import('../src/data/recipes');
const { ING } = require('../src/data/ingredients') as typeof import('../src/data/ingredients');

t('„am mâncat-o” apăsat din greșeală: cămara și gătirea revin cum erau', () => {
  fresh();
  const p = S().generate(today, household(['me']), 7);
  const m = p.meals.find((x) => x.day === 0 && x.slot === 'mic_dejun')!;
  const s0 = p.sessions.find((x) => x.id === m.sessionId)!;
  for (const [id] of RECIPE[m.recipeId].ing) S().addPantry(id, 2000);
  const before = clone(S().pantry);
  S().toggleEaten(p.id, 0, 'mic_dejun');
  const cooked = !!S().plans[p.id].sessions.find((x) => x.id === s0.id)!.done;
  if (cooked) assert.notDeepEqual(S().pantry, before);
  S().toggleEaten(p.id, 0, 'mic_dejun', true);
  assert.deepEqual(S().pantry, before, 'ingredientele au rămas scăzute din cămară');
  assert.ok(!S().plans[p.id].sessions.find((x) => x.id === s0.id)!.done, 'masa a rămas „gătită”');
  // dacă între timp ai umblat la cămară, nu o dau înapoi peste ce ai schimbat
  S().toggleEaten(p.id, 0, 'mic_dejun'); S().addPantry('orez', 300);
  const now = clone(S().pantry);
  S().toggleEaten(p.id, 0, 'mic_dejun', true);
  assert.deepEqual(S().pantry, now);
});

t('cantități mici: „2 linguri”, „2 lingurițe”', () => {
  const { fmtQty } = require('../src/logic/format') as typeof import('../src/logic/format');
  const oil = Object.values(ING).find((i) => i.unit === 'ml' && !i.staple)!;
  const q = (ml: number) => fmtQty(oil.id, ml * (oil.density ?? 1));
  assert.equal(q(15), '1 lingură'); assert.equal(q(19), '1,5 linguri'); assert.equal(q(10), '2 lingurițe'); assert.equal(q(5), '1 linguriță');
});

t('„acum 20 de zile”', () => {
  const { agoDays } = require('../src/logic/dates') as typeof import('../src/logic/dates');
  assert.deepEqual([0, 1, 5, 19, 20, 101, 120].map(agoDays), ['azi', 'ieri', 'acum 5 zile', 'acum 19 zile', 'acum 20 de zile', 'acum 101 zile', 'acum 120 de zile']);
});

t('cronometru de 90 de secunde: scrie „1 min 30 s”, nu „2 min”', () => {
  const { timersInStep } = require('../src/logic/timers') as typeof import('../src/logic/timers');
  assert.deepEqual(timersInStep('Rumenește 90 de secunde, apoi 2 minute.'), [{ label: '1 min 30 s', seconds: 90 }, { label: '2 min', seconds: 120 }]);
});

t('masă debifată după ce ai trecut o alergie nouă: nu se întoarce în plan cu alergenul', () => {
  const { mergeRestrictions, recipeFits } = require('../src/logic/nutrition') as typeof import('../src/logic/nutrition');
  const { mealParts } = require('../src/logic/planner') as typeof import('../src/logic/planner');
  let tried = 0;
  for (let seed = 1; seed < 12; seed++) {
    fresh();
    const p = S().generate(today, household(['me']), seed);
    S().toggleEaten(p.id, 0, 'mic_dejun');
    S().upsertMember({ ...S().members[0], allergies: ['gluten'] });
    const rs = mergeRestrictions(S().members);
    const now = () => mealParts(S().plans[p.id].meals.find((m) => m.day === 0 && m.slot === 'mic_dejun')!).map((x) => RECIPE[x.recipeId]);
    if (now().every((r) => recipeFits(r, rs))) continue;
    tried++;
    S().toggleEaten(p.id, 0, 'mic_dejun', true);
    assert.ok(now().every((r) => recipeFits(r, rs)), `${now().map((r) => r.name)} a rămas în plan`);
  }
  assert.ok(tried > 2);
});

t('alergie fără nicio rețetă potrivită: mesajul apare o dată și dispare când scoți alergia', () => {
  fresh();
  const p = S().generate(today, household(['me']), 1);
  const msgs = () => S().plans[p.id].warnings.filter((w) => w.startsWith('Nu am găsit altă rețetă'));
  const me = S().members[0];
  S().upsertMember({ ...me, allergies: ['lapte', 'oua', 'gluten'] });
  assert.equal(msgs().length, 1);
  S().upsertMember({ ...me, allergies: ['lapte', 'oua', 'gluten', 'telina'] });
  assert.equal(msgs().length, 1);
  S().upsertMember({ ...me, allergies: [] });
  assert.equal(msgs().length, 0, 'mesajul a rămas după ce alergia a fost scoasă');
});

(async () => {
  allowWrites();
  let bad = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('✓', name); } catch (e) { bad++; console.log('✗', name, '\n  ', (e as Error).message.split('\n').slice(0, 6).join('\n   ')); }
  }
  fam.stopSync();
  void [wait, docs, exportData] as unknown as FoodLogEntry | Slot | WeekPlan;
  console.log(bad ? `\n${bad} teste picate` : `\n${tests.length} teste trecute`);
  process.exit(bad ? 1 : 0);
})();
