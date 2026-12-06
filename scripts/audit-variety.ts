/*
 * Varietatea la bugete diferite: 6 săptămâni la rând (cu istoric, ca în aplicație) + 3 refaceri în aceeași săptămână.
 * Câte feluri principale diferite, de câte ori apare cel mai repetat fel.   npx tsx scripts/audit-variety.ts [buget]
 */
import { dishFamily, generatePlan, type PlanInput } from '../src/logic/planner';
import { RECIPE } from '../src/data/recipes';
import type { Member, Settings, Slot } from '../src/logic/types';

const adult = (id: string, sex: 'm' | 'f', kg: number): Member => ({
  id, name: id, isMain: id === 'a', sex, birthYear: 2004, heightCm: sex === 'm' ? 180 : 165, weightKg: kg, activity: 'usor', goal: 'mentinere', rateKg: 0,
  pregnancy: 'nu', medical: false, diet: 'omnivor', allergies: [], dislikes: [], kcalAdjust: 0,
} as unknown as Member);
const only = process.argv[2] ? [Number(process.argv[2])] : [150, 200, 250, 300, 400, 600];
const verbose = !!process.argv[2];
const addDays = (iso: string, d: number) => { const x = new Date(iso + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
let worstAll = 0;
for (const members of [[adult('a', 'm', 80)], [adult('a', 'm', 85), adult('b', 'f', 62)]]) {
  for (const budget of only) {
    const settings = { equipment: ['plita', 'cuptor', 'microunde'], slots: ['mic_dejun', 'pranz', 'cina'] as Slot[], cookingDays: [6, 2], maxPrepWeekday: 45, maxPrepWeekend: 120,
      recipesPerSession: 3, budgetRon: budget, fasting: 'niciunul', fishOnDispensation: true } as Settings;
    const plans: { start: string; ids: string[] }[] = [];
    const count: Record<string, number> = {}; const fam: Record<string, number> = {};
    let costs: number[] = []; let regenSame = 0;
    for (let w = 0; w < 6; w++) {
      const start = addDays('2026-11-23', 7 * w);
      const history: Record<string, number> = {};
      plans.forEach((p, i) => p.ids.forEach((id) => { const wk = plans.length - i; history[id] = Math.min(history[id] ?? 9, wk); }));
      const base: PlanInput = { startISO: start, members, household: { memberIds: members.map((m) => m.id), guests: 0, applyFasting: false },
        settings, pantry: [], prices: {}, liked: [], disliked: [], previousRecipeIds: [], history, seed: 11 + w };
      let p = generatePlan(base);
      // refacerile din aceeași săptămână
      let seen: string[] = [];
      for (let r = 0; r < 2; r++) {
        const mains0 = new Set(p.meals.filter((m) => RECIPE[m.recipeId]?.meal.includes('principal')).map((m) => m.recipeId));
        seen = [...new Set([...p.meals.map((m) => m.recipeId), ...seen])].slice(0, 30);
        const q = generatePlan({ ...base, seed: base.seed * 7 + r + 1, previousRecipeIds: seen });
        const mains1 = new Set(q.meals.filter((m) => RECIPE[m.recipeId]?.meal.includes('principal')).map((m) => m.recipeId));
        regenSame = Math.max(regenSame, [...mains1].filter((x) => mains0.has(x)).length);
        if (r === 1) p = q; else p = q;
      }
      const mains = [...new Set(p.meals.filter((m) => m.slot !== 'mic_dejun').map((m) => m.recipeId))];
      plans.push({ start, ids: [...new Set(p.meals.map((m) => m.recipeId))] });
      costs.push(Math.round(p.cost));
      for (const id of mains) { count[id] = (count[id] ?? 0) + 1; const f = dishFamily(RECIPE[id]); fam[f] = (fam[f] ?? 0) + 1; }
      if (verbose) console.log(`  săpt ${w + 1} (${Math.round(p.cost)} lei): ${mains.map((id) => RECIPE[id]?.name).join(' | ')}`);
    }
    const distinct = Object.keys(count).length;
    const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => `${RECIPE[id]?.name} ×${n}`).join(', ');
    const topFam = Object.entries(fam).sort((a, b) => b[1] - a[1])[0];
    worstAll = Math.max(worstAll, Object.values(count).reduce((a, b) => Math.max(a, b), 0));
    console.log(`${members.length} pers, ${budget} lei: ${distinct} feluri în 6 săpt, cost ${costs.join('/')}, cele mai dese: ${top}; familia ${topFam?.[0]} ×${topFam?.[1]}; la refacere rămân max ${regenSame}`);
  }
}
console.log('cel mai repetat fel:', worstAll, 'din 6 săptămâni');
