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
