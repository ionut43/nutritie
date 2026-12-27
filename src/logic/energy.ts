import type { Activity, Goal, JobActivity, Member, Portion, TrainType, WeightEntry } from './types';
import { daysBetween } from './dates';

/*
 * Necesarul de menținere: ecuațiile EER din „Dietary Reference Intakes for Energy” (National Academies, 2023),
 * tabelele S-2 … S-6 (nap.nationalacademies.org/catalog/26818). Sunt făcute pe consumul real, măsurat cu apă dublu
 * marcată la circa 8.000 de oameni, nu pe „metabolism × un factor”. Eroarea tipică rămâne de circa 340 kcal/zi la
 * bărbați și 250 la femei, de aceea ținta se corectează după cântar (adaptiveSuggestion).
 * Metabolismul bazal (doar pentru explicații și pentru sport): Mifflin-St Jeor.
 * Nivelul de activitate (PAL): 1,4 = viața de zi cu zi, 1,6 = plus o oră de mers, 1,75 activ, 2,05 foarte activ (tabelul 7-1).
 * 1 kg de grăsime ≈ 7700 kcal → 0,5 kg/săpt ≈ 550 kcal/zi.
 */

type Eq = [c: number, age: number, cm: number, kg: number];
const PAL_AT = [1.4, 1.6, 1.75, 2.05];
const EER_ADULT: Record<'m' | 'f', Eq[]> = {
  m: [[753.07, -10.83, 6.5, 14.1], [581.47, -10.83, 8.3, 14.94], [1004.82, -10.83, 6.52, 15.91], [-517.88, -10.83, 15.61, 19.11]],
  f: [[584.9, -7.01, 5.72, 11.71], [575.77, -7.01, 6.6, 12.14], [710.25, -7.01, 6.54, 12.34], [511.83, -7.01, 9.07, 12.56]],
};
const EER_CHILD: Record<'m' | 'f', Eq[]> = {
  m: [[-447.51, 3.68, 13.01, 13.15], [19.12, 3.68, 8.62, 20.28], [-388.19, 3.68, 12.66, 20.46], [-671.75, 3.68, 15.38, 23.25]],
  f: [[55.59, -22.25, 8.43, 17.07], [-297.54, -22.25, 12.77, 14.73], [-189.55, -22.25, 11.74, 18.34], [-709.59, -22.25, 18.22, 14.25]],
};
/** trimestrele 2 și 3, fără termenii pentru săptămâni și depuneri */
const EER_PREG: Eq[] = [[1131.2, -2.04, 0.34, 12.15], [693.35, -2.04, 5.73, 10.2], [-223.84, -2.04, 13.23, 8.15], [-779.72, -2.04, 18.45, 8.73]];
const eq = (e: Eq, age: number, cm: number, kg: number) => e[0] + e[1] * age + e[2] * cm + e[3] * kg;

/** între două niveluri din raport merg în linie dreaptă, ca un antrenament în plus să nu sară ținta cu sute de calorii */
function atPal(list: Eq[], pal: number, age: number, cm: number, kg: number): number {
  const v = list.map((e) => eq(e, age, cm, kg));
  if (pal <= PAL_AT[0]) return (v[0] * Math.max(1.25, pal)) / PAL_AT[0];
  if (pal >= PAL_AT[3]) return (v[3] * Math.min(2.4, pal)) / PAL_AT[3];
  const i = PAL_AT.findIndex((x) => pal < x) - 1;
  return v[i] + ((v[i + 1] - v[i]) * (pal - PAL_AT[i])) / (PAL_AT[i + 1] - PAL_AT[i]);
}

export const ACTIVITY: Record<Activity, { label: string; desc: string; pal: number }> = {
  sedentar: { label: 'Sedentar', desc: 'Birou, aproape fără sport', pal: 1.4 },
  usor: { label: 'Ușor activ', desc: 'Sport ușor 1–3 zile/săpt. sau mult mers pe jos', pal: 1.55 },
  moderat: { label: 'Moderat activ', desc: 'Sport 3–5 zile/săpt.', pal: 1.7 },
  activ: { label: 'Activ', desc: 'Sport intens 6–7 zile/săpt. sau muncă fizică', pal: 1.85 },
  foarte_activ: { label: 'Foarte activ', desc: 'Antrenamente de 2 ori pe zi sau muncă fizică grea', pal: 2.05 },
};

/** activitatea zilnică fără sport, ca nivel PAL */
export const JOB: Record<JobActivity, { label: string; desc: string; base: number }> = {
  birou: { label: 'Stau mult jos', desc: 'Birou, școală, condus', base: 1.4 },
  picioare: { label: 'Sunt des în picioare', desc: 'Vânzări, profesor, mers mult pe jos', base: 1.6 },
  fizic: { label: 'Muncă fizică', desc: 'Depozit, service, șantier ușor', base: 1.8 },
  foarte_fizic: { label: 'Muncă fizică grea', desc: 'Construcții, cărat greutăți toată ziua', base: 2.0 },
};

/** echivalentul metabolic net (peste repaus) al antrenamentului, pe oră */
export const TRAIN: Record<TrainType, { label: string; net: number }> = {
  forta: { label: 'Forță (sală, greutăți)', net: 4 },
  cardio: { label: 'Cardio (alergat, bicicletă, înot)', net: 7 },
  mixt: { label: 'Mixt (sporturi de echipă, crossfit)', net: 5.5 },
};

/** nivelul zilnic din job și pași: ~4.000 de pași sunt deja în „viața de zi cu zi”, o oră de mers în plus (~7.500) urcă un nivel */
export function dailyBase(m: Member): number {
  const job = m.job ? JOB[m.job].base : ACTIVITY[m.activity].pal;
  if (!m.steps || m.steps <= 0) return job;
  const fromSteps = Math.min(1.8, Math.max(1.3, 1.4 + ((m.steps - 4000) / 7500) * 0.2));
  // la birou, pașii știuți spun mai mult decât jobul, și în jos
  return m.job === 'birou' ? fromSteps : Math.max(job, fromSteps);
}

/** kcal/zi în medie din antrenamente */
export function exerciseKcal(m: Member): number {
  if (!m.trainDays || !m.trainMin) return 0;
  const net = TRAIN[m.trainType ?? 'mixt'].net;
  return (net * m.weightKg * (m.trainMin / 60) * m.trainDays) / 7;
}

const bmrOf = (m: Member, age: number) => 10 * m.weightKg + 6.25 * m.heightCm - 5 * age + (m.sex === 'm' ? 5 : -161);

/** nivelul de activitate cu tot cu sport */
const palOf = (m: Member, age: number) => dailyBase(m) + (m.job ? exerciseKcal(m) / Math.max(700, bmrOf(m, age)) : 0);

/** pragurile din raport pentru copii: cel mic consumă mai puțin față de bazal, la aceeași joacă */
function childLevel(pal: number, age: number): number {
  const cut = age < 9 ? [1.31, 1.44, 1.59] : age < 14 ? [1.44, 1.59, 1.77] : [1.56, 1.73, 1.92];
  return cut.filter((c) => pal >= c).length;
}

/** câte săptămâni până la greutatea dorită, în ritmul ales */
export function weeksToTarget(m: Member): number | null {
  if (!m.targetKg || !m.rateKg || m.goal === 'mentinere') return null;
  const diff = m.goal === 'slabire' ? m.weightKg - m.targetKg : m.targetKg - m.weightKg;
  if (diff <= 0) return null;
  return Math.ceil(diff / m.rateKg);
}

export const GOAL_LABEL: Record<Goal, string> = {
  slabire: 'Să slăbesc (deficit caloric)',
  mentinere: 'Să-mi mențin greutatea',
  masa: 'Să iau în greutate (surplus caloric)',
};

export interface Targets {
  kcal: number; bmr: number; tdee: number;
  protein: number; fat: number; carbs: number; fiber: number;
  /** sare maximă recomandată (OMS) g/zi */
  saltMax: number;
  bmi: number; age: number; isChild: boolean; goal: Goal;
  method: string; warnings: string[];
}

export function ageOf(m: Member, at = new Date()): number {
  return at.getFullYear() - m.birthYear;
}

export function bmiOf(m: Member): number {
  const h = m.heightCm / 100;
  return m.weightKg / (h * h);
}

const round10 = (x: number) => Math.round(x / 10) * 10;

const clampN = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * Mărimea porției: tot ce află familia despre cât mănânci. Sunt doar câteva trepte largi,
 * ca din ele să nu se poată ghici greutatea, vârsta sau dacă slăbești.
 */
export const PORTION: Record<Portion, { label: string; kcal: number }> = {
  copil: { label: 'porție de copil', kcal: 1300 },
  mica: { label: 'porție mică', kcal: 1500 },
  medie: { label: 'porție medie', kcal: 1900 },
  mare: { label: 'porție mare', kcal: 2300 },
  foarte_mare: { label: 'porție foarte mare', kcal: 2800 },
};
export function portionOf(m: Member): Portion {
  if (m.portion) return m.portion;
  const t = computeTargets(m);
  if (t.isChild && t.kcal < 1600) return 'copil';
  return t.kcal < 1700 ? 'mica' : t.kcal < 2100 ? 'medie' : t.kcal < 2550 ? 'mare' : 'foarte_mare';
}

export function computeTargets(m: Member, at = new Date()): Targets {
  if (m.portion) {
    // cineva cu telefonul lui: știm doar mărimea porției
    const kcal = PORTION[m.portion].kcal;
    const protein = Math.round((kcal * 0.18) / 4), fat = Math.round((kcal * 0.3) / 9);
    return { kcal, bmr: Math.round(kcal / 1.4), tdee: kcal, protein, fat, carbs: Math.round((kcal - protein * 4 - fat * 9) / 4), fiber: Math.round((kcal / 1000) * 14),
      saltMax: 5, bmi: 22, age: m.portion === 'copil' ? 8 : 30, isChild: m.portion === 'copil', goal: 'mentinere', method: 'mărimea porției', warnings: [] };
  }
  const age = ageOf(m, at);
  const w = m.weightKg;
  const hM = m.heightCm / 100;
  const bmi = bmiOf(m);
  const warnings: string[] = [];
  let goal: Goal = m.goal;
  let bmr: number;
  let tdee: number;
  let method: string;
  const isChild = age < 18;

  const pal = palOf(m, age);
  const cm = m.heightCm;
  if (isChild) {
    if (age < 3) {
      tdee = m.sex === 'm' ? -716.45 - 1.0 * age + 17.82 * cm + 15.06 * w + 20 : -69.15 + 80 * age + 2.65 * cm + 54.15 * w + 15;
      bmr = tdee / 1.4;
    } else {
      const growth = m.sex === 'm' ? (age < 4 ? 20 : age < 9 ? 15 : age < 14 ? 25 : 20) : (age < 9 ? 15 : age < 14 ? 30 : 20);
      const lv = childLevel(pal, age);
      tdee = eq(EER_CHILD[m.sex][lv], age, cm, w) + growth;
      bmr = tdee / Math.max(1.3, pal);
    }
    method = 'EER 2023, copii și adolescenți';
    if (goal !== 'mentinere') warnings.push('Pentru copii și adolescenți aplicația nu calculează deficit sau surplus. Discută cu medicul pediatru.');
    goal = 'mentinere';
  } else {
    const mifflin = bmrOf(m, age);
    bmr = mifflin;
    tdee = atPal(EER_ADULT[m.sex], pal, age, cm, w);
    method = 'EER 2023';
    if (m.bodyFat && m.bodyFat >= 4 && m.bodyFat <= 60) {
      // cu procentul de grăsime știut, corectez după masa slabă (Katch-McArdle), cel mult 10% în fiecare parte
      bmr = 370 + 21.6 * w * (1 - m.bodyFat / 100);
      tdee *= clampN(bmr / mifflin, 0.9, 1.1);
      method = 'EER 2023, corectată cu % de grăsime';
    }
    if (m.sex === 'f' && (m.pregnancy === 't2' || m.pregnancy === 't3')) {
      // mijlocul trimestrului; depunerile depind de IMC-ul dinainte de sarcină, estimat din greutatea de acum
      const weeks = m.pregnancy === 't2' ? 20 : 34;
      const before = (w - (m.pregnancy === 't2' ? 5 : 10)) / (hM * hM);
      const store = before < 18.5 ? 300 : before < 25 ? 200 : before < 30 ? 150 : -50;
      tdee = atPal(EER_PREG, pal, age, cm, w) + 9.16 * weeks + store;
      method = 'EER 2023, sarcină';
    }
    if (m.sex === 'f' && m.pregnancy === 'alaptare') { tdee += 380; method = 'EER 2023, alăptare'; }
  }

  let kcal = tdee;

  if (!isChild && m.sex === 'f' && m.pregnancy !== 'nu') {
    if (goal !== 'mentinere') warnings.push('În sarcină sau alăptare nu se recomandă deficit caloric. Ținta e pentru menținere plus necesarul suplimentar.');
    goal = 'mentinere';
  }

  if (!isChild && goal === 'slabire' && bmi < 18.5) {
    warnings.push(`IMC-ul tău e ${bmi.toFixed(1)} (subponderal). Am setat ținta la menținere. Discută cu un medic înainte de orice deficit.`);
    goal = 'mentinere';
  }

  if (!isChild && goal === 'slabire') {
    const wanted = m.rateKg * 1100;
    const maxDef = tdee * 0.25;
    if (wanted > maxDef) warnings.push(`Ritmul ales cere un deficit prea mare. L-am limitat la ${Math.round(maxDef)} kcal/zi (25% din necesar).`);
    kcal = tdee - Math.min(wanted, maxDef);
    const floor = m.sex === 'm' ? 1500 : 1200;
    if (kcal < floor) {
      kcal = floor;
      warnings.push(`Ținta nu coboară sub ${floor} kcal/zi, minimul sigur fără supraveghere medicală.`);
    }
  } else if (!isChild && goal === 'masa') {
    kcal = tdee + Math.min(m.rateKg * 1100, 500);
  }

  kcal += Number.isFinite(m.kcalAdjust) ? m.kcalAdjust : 0;
  // date greșite sau extreme (vârstă, înălțime, ajustare manuală): ținta rămâne într-un interval omenesc
  if (!Number.isFinite(kcal)) kcal = isChild ? 1400 : 2000;
  kcal = isChild ? clampN(kcal, 600, 3500) : clampN(kcal, goal === 'slabire' ? (m.sex === 'm' ? 1500 : 1200) : 1000, 6000);
  if (!Number.isFinite(tdee)) tdee = kcal;
  if (!Number.isFinite(bmr)) bmr = kcal / 1.4;
  kcal = round10(kcal);

  // Proteine: peste IMC 25 se socotesc pe greutatea ajustată (nu pe tot surplusul), și cel mult ~32% din calorii,
  // cât se poate mânca din mâncare obișnuită. Sub 0,8 g/kg nu coboară niciodată.
  const refW = bmi > 25 ? 25 * hM * hM + 0.25 * (w - 25 * hM * hM) : w;
  const gPerKg = isChild ? 1.0 : m.pregnancy !== 'nu' ? 1.3 : (goal === 'mentinere' ? 1.2 : 1.6) + (m.highProtein ? 0.4 : 0);
  const capPct = m.highProtein ? 0.38 : 0.32;
  const protein = Math.round(Math.max(0.8 * refW, Math.min(refW * gPerKg, (kcal * capPct) / 4)));
  const fat = Math.round(Math.max((kcal * 0.3) / 9, 0.6 * w));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((kcal / 1000) * 14);

  if (m.medical) warnings.push('Ai indicat o afecțiune care cere dietă medicală. Folosește valorile doar după ce le confirmi cu medicul sau nutriționistul.');

  const saltMax = age < 4 ? 2 : age < 7 ? 3 : age < 11 ? 5 : 5;
  return { kcal, bmr: Math.round(bmr), tdee: round10(tdee), protein, fat, carbs, fiber, saltMax, bmi, age, isChild, goal, method, warnings };
}

/** Pantă kg/săptămână prin regresie liniară pe ultimele `days` zile */
export function weightTrend(log: WeightEntry[], days = 28): { slope: number; n: number; spanDays: number } | null {
  if (log.length < 3) return null;
  const sorted = [...log].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  const last = sorted[sorted.length - 1].dateISO;
  const pts = sorted.filter((e) => daysBetween(e.dateISO, last) <= days);
  if (pts.length < 3) return null;
  const x = pts.map((e) => daysBetween(pts[0].dateISO, e.dateISO));
  const y = pts.map((e) => e.kg);
  const span = x[x.length - 1];
  if (span < 10) return null;
  const mx = x.reduce((a, b) => a + b, 0) / x.length;
  const my = y.reduce((a, b) => a + b, 0) / y.length;
  let num = 0, den = 0;
  x.forEach((xi, i) => { num += (xi - mx) * (y[i] - my); den += (xi - mx) ** 2; });
  if (den === 0) return null;
  return { slope: (num / den) * 7, n: pts.length, spanDays: span };
}

/** Sugestie de ajustare (kcal/zi) comparând trendul real cu ritmul dorit */
export function adaptiveSuggestion(m: Member, log: WeightEntry[]): { delta: number; text: string } | null {
  const t = weightTrend(log);
  if (!t) return null;
  const desired = m.goal === 'slabire' ? -m.rateKg : m.goal === 'masa' ? m.rateKg : 0;
  const diff = t.slope - desired; // kg/săpt
  const fmt = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)} kg/săpt.`;
  if (Math.abs(diff) < 0.15) return { delta: 0, text: `Trend ${fmt(t.slope)} – ești pe drumul bun, nu schimba nimic.` };
  // diferența în kcal/zi, limitată la ±200 pe pas
  const delta = Math.max(-200, Math.min(200, -Math.round((diff * 1100) / 50) * 50));
  const dir = delta < 0 ? 'scade' : 'crește';
  return { delta, text: `Trend real ${fmt(t.slope)}, ținta e ${fmt(desired)}. Recomand să ${dir} ținta cu ${Math.abs(delta)} kcal/zi.` };
}
