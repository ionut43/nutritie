import fs from 'node:fs';
import { RECIPES } from '../src/data/recipes';
import { familiarity } from '../src/logic/planner';
import { perServing } from '../src/logic/nutrition';
const out = RECIPES.map((r) => {
  const ph = fs.existsSync(`assets/food/r/${r.id}.webp`) || fs.existsSync(`assets/food/r/${r.id}.jpg`);
  const k = perServing(r);
  return { id: r.id, name: r.name, en: r.en, meal: r.meal, cuisine: r.cuisine, fam: familiarity(r), photo: ph, video: !!r.video, tags: r.tags ?? [], ing: r.ing, kcal: Math.round(k.kcal), p: Math.round(k.p), src: r.source?.name };
});
fs.writeFileSync(process.argv[2], JSON.stringify(out));
