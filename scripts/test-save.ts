// Datele salvate care nu se pot încărca nu trebuie niciodată suprascrise. Rulează: npx tsx scripts/test-save.ts
import assert from 'node:assert/strict';

// stocarea aplicației în Node: un localStorage în memorie
const mem: Record<string, string> = {};
(globalThis as Record<string, unknown>).window = { localStorage: {
  getItem: (k: string) => mem[k] ?? null,
  setItem: (k: string, v: string) => { mem[k] = v; },
  removeItem: (k: string) => { delete mem[k]; },
} };

const KEY = 'nutritie-v1';
const BROKEN = '{"state":{"onboarded":true,"members":[{"id":"me"'; // scriere întreruptă la jumătate
mem[KEY] = BROKEN;

const tick = () => new Promise((r) => setTimeout(r, 20));

async function main() {
  const { useStore, startOver } = require('../src/store/useStore') as typeof import('../src/store/useStore');
  const load = async () => { await useStore.persist.rehydrate(); await tick(); };
  await tick();

  assert.ok(useStore.getState().loadError, 'JSON stricat: trebuie semnalată eroarea');
  assert.equal(useStore.getState().hydrated, false);
  assert.equal(mem[KEY], BROKEN, 'JSON stricat: datele au fost suprascrise');
  useStore.setState({ onboarded: false });
  useStore.getState().markBackup();
  await tick();
  assert.equal(mem[KEY], BROKEN, 'o schimbare după eroare a suprascris datele');
  console.log('✓ date necitibile: rămân neatinse');

  // migrarea care dă eroare (plan fără mese, din versiunea 1)
  const old = JSON.stringify({ state: { onboarded: true, members: [], plans: { x: {} } }, version: 1 });
  mem[KEY] = old;
  await load();
  assert.ok(useStore.getState().loadError, 'migrare eșuată: trebuie semnalată eroarea');
  assert.equal(mem[KEY], old, 'migrare eșuată: datele au fost suprascrise');
  console.log('✓ migrare eșuată: datele rămân neatinse');

  // o nouă încercare reușită: datele se încarcă și salvarea merge din nou
  mem[KEY] = JSON.stringify({ state: { onboarded: true, members: [], liked: ['a'] }, version: 4 });
  await load();
  assert.equal(useStore.getState().loadError, undefined);
  assert.equal(useStore.getState().hydrated, true);
  assert.deepEqual(useStore.getState().liked, ['a']);
  useStore.setState({ liked: ['a', 'b'] });
  await tick();
  assert.deepEqual(JSON.parse(mem[KEY]).state.liked, ['a', 'b']);
  console.log('✓ încercare reușită: datele revin și se salvează');

  // de la zero: rămâne o copie a datelor necitite
  mem[KEY] = BROKEN;
  await load();
  await startOver();
  await tick();
  assert.equal(mem[`${KEY}-stricat`], BROKEN, 'de la zero: lipsește copia');
  assert.equal(JSON.parse(mem[KEY]).state.onboarded, false);
  assert.equal(useStore.getState().loadError, undefined);
  console.log('✓ de la zero: copia veche se păstrează');
}

main().catch((e) => { console.error(e); process.exit(1); });
