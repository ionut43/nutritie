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
const server = { rows: new Map<string, Row>(), fail: false, upserts: 0, clock: Date.parse('2030-01-01T00:00:00Z') };
const put = (kind: string, key: string, data: unknown, deleted = false) => {
  server.clock += 1000;
  server.rows.set(`${kind}:${key}`, { household_id: 'fam', kind, key, data: data === null ? null : JSON.parse(JSON.stringify(data)), deleted, updated_at: new Date(server.clock).toISOString() });
};
const query = (table: string) => {
  const filters: ((r: Row) => boolean)[] = [];
  const res = async () => {
    await new Promise((r) => setTimeout(r, 5));
    if (server.fail) return { data: null, error: new Error('Failed to fetch') };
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
