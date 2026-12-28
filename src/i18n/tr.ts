/*
 * Engleza aplicației. Textele rămân scrise în română în ecrane; aici se traduc la afișare:
 * întâi textul exact (și numele rețetelor, pașii, ingredientele), apoi șabloanele cu {0}, apoi listele („a, b și c”).
 * Ce scrie omul (nume, rețetele lui) rămâne cum l-a scris. Fără React Native: merge și în testele Node.
 */
import { CATALOG } from '../data/catalog';
import { GENERIC_FOODS } from '../data/generic_foods';
import { BASE_INGREDIENTS } from '../data/ingredients';
import { EN, FOOD_EN, ING_EN } from './en';

export type Lang = 'ro' | 'en';
let lang: Lang = 'ro';
const listeners = new Set<() => void>();
export const getLang = () => lang;
export const subscribeLang = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export function setLang(l: Lang | undefined) {
  const next: Lang = l === 'en' ? 'en' : 'ro';
  if (next === lang) return;
  lang = next;
  listeners.forEach((f) => f());
}

const MON: Record<string, string> = {
  ian: 'Jan', feb: 'Feb', mar: 'Mar', apr: 'Apr', mai: 'May', iun: 'Jun', iul: 'Jul', aug: 'Aug', sep: 'Sep', oct: 'Oct', nov: 'Nov', dec: 'Dec',
  ianuarie: 'January', februarie: 'February', martie: 'March', aprilie: 'April', iunie: 'June', iulie: 'July', august: 'August',
  septembrie: 'September', octombrie: 'October', noiembrie: 'November', decembrie: 'December',
};
const DAY1: Record<string, string> = { L: 'M', J: 'T', V: 'F', S: 'S', D: 'S', Lu: 'Mo', Ma: 'Tu', Mi: 'We', Jo: 'Th', Vi: 'Fr', Sâ: 'Sa', Du: 'Su' };

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const low = (s: string) => (/^(I\b|I'|[A-Z]{2}|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|Romanian|European|Italian|Mediterranean|Middle Eastern|Asian|Indian|Mexican|American|French|Spanish|Greek|Hungarian|German|Turkish|Russian|British|Easter|Caesar|Székely|Moldavian|Transylvanian)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

let exact: Map<string, string> | null = null;
let soft: Map<string, string>;
type Pat = { rx: RegExp; out: string; key: string; weak: boolean };
let pats: Pat[] = [];
function load() {
  exact = new Map(); soft = new Map();
  const add = (a: string, b: string) => { const k = squash(a); if (!exact!.has(k)) { exact!.set(k, b); soft.set(k.toLowerCase(), b); } };
  for (const [a, b] of Object.entries(EN)) if (!/\{\d\}/.test(a)) add(a, b);
  for (const r of CATALOG) { add(r.name, r.en!); r.steps.forEach((s, i) => add(s, r.stepsEn![i])); }
  for (const i of BASE_INGREDIENTS) if (ING_EN[i.id]) add(i.name, ING_EN[i.id]);
  for (const g of GENERIC_FOODS) if (FOOD_EN[g.id]) add(g.name, FOOD_EN[g.id]);
  pats = Object.entries(EN).filter(([a]) => /\{\d\}/.test(a) && a.replace(/\{\d\}/g, '').replace(/[^a-zA-ZăâîșțĂÂÎȘȚ]/g, '').length >= (/^[a-zA-Z]/.test(a) ? 2 : 3))
    .sort((a, b) => b[0].replace(/\{\d\}/g, '').length - a[0].replace(/\{\d\}/g, '').length)
    .map(([a, b]) => {
      const lit = a.split(/\{\d\}/).map(squash).sort((x, y) => y.length - x.length)[0];
      const rx = new RegExp('^' + a.split(/(\{\d\})/).map((x) => (/^\{\d\}$/.test(x) ? '([\\s\\S]*?)' : x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'))).join('') + '$');
      // „{0} din {1}”, „cu {0}”: prea generale, se încearcă abia după ce textul e desfăcut în bucăți
      const weak = a.replace(/\{\d\}/g, '').replace(/[^a-zA-ZăâîșțĂÂÎȘȚ]/g, '').length < 5;
      return { rx, out: b, key: lit, weak };
    });
}

/** 1.234,5 → 1,234.5 */
const num = (s: string) => s.replace(/\d[\d.,]*\d|\d/g, (x) => (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x) || /^\d+,\d+$/.test(x) ? x.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.')) : x));

function fromPats(s: string, depth: number, weak: boolean, comma = false): string | undefined {
  for (const p of pats) {
    if ((p.weak !== weak && !comma) || !s.includes(p.key) || (comma && !p.out.startsWith(', '))) continue;
    const m = p.rx.exec(s);
    if (m) return p.out.replace(/\{(\d)\}/g, (_, i) => part(m[Number(i) + 1] ?? '', depth + 1));
  }
  return undefined;
}

const cache = new Map<string, string>();
function one(s: string, depth: number): string | undefined {
  const e = exact!.get(s);
  if (e !== undefined) return e;
  if (DAY1[s]) return DAY1[s];
  if (/^[^a-zA-ZăâîșțĂÂÎȘȚ]*$/.test(s)) return num(s);
  const sf = soft.get(s.toLowerCase());
  if (sf !== undefined) return s === s.toLowerCase() ? low(sf) : cap(sf);
  const d = /^(\d{1,2}) ([a-z]+)( \d{4})?$/.exec(s);
  if (d && MON[d[2]]) return `${d[1]} ${MON[d[2]]}${d[3] ?? ''}`;
  const mo = MON[s]; if (mo && s !== 'mar') return mo;
  if (s.endsWith('…') && exact!.has(s.slice(0, -1))) return exact!.get(s.slice(0, -1))! + '…';
  if (depth > 5) return undefined;
  const strong = fromPats(s, depth, false);
  if (strong !== undefined) return strong;
  // „a, b și c”, „a · b”, „a: b”, mai multe propoziții
  for (const [sep, to] of [['\n', '\n'], [' · ', ' · '], [' – ', ' – '], ['; ', '; '], ['. ', '. '], [': ', ': '], [', ', ', '], [' și ', ' and '], [' sau ', ' or '], [' + ', ' + '], [' / ', ' / '], [' (', ' ('], [' x ', ' x ']] as const) {
    if (!s.includes(sep)) continue;
    const xs = s.split(sep);
    let hit = false;
    const ys: string[] = [];
    for (let i = 0; i < xs.length;) {
      // cea mai lungă bucată cunoscută („Mămăligă cu brânză, smântână și ou” rămâne un singur nume)
      let k = xs.length, known: string | undefined;
      for (; k > i + 1; k--) { const x = xs.slice(i, k).join(sep).trim(); const bare = x.replace(/…$/, ''); known = i === 0 && k === xs.length && bare === x ? undefined : exact!.get(bare); if (known !== undefined && bare !== x) known += '…'; if (known !== undefined) break; }
      if (known !== undefined) { ys.push(known); hit = true; i = k; continue; }
      const x = xs[i];
      // „, gătești” are traducerea ei, cu tot cu virgulă
      const lead = i > 0 && sep === ', ' ? exact!.get(`, ${x}`) ?? fromPats(`, ${x}`, depth + 1, false, true) : undefined;
      const y = lead?.startsWith(', ') ? lead.slice(2) : part(x, depth + 1);
      if (y !== x) hit = true;
      ys.push(y); i++;
    }
    if (hit || to !== sep) return ys.join(to);
  }
  const tail = /^([„“(•\-–≈~+×]*\s*)([\s\S]*?)([.,:;!?…”)]*)$/.exec(s);
  if (tail && (tail[1] || tail[3]) && tail[2] && tail[2] !== s) {
    const y = one(tail[2], depth + 1);
    if (y !== undefined && y !== tail[2]) return tail[1].replace('„', '“') + y + tail[3];
  }
  const w = fromPats(s, depth, true);
  if (w !== undefined) return w;
  // „3 mese”, „1,5 kg”
  const q = /^([\d.,]+|[\d.,]*[¼½¾])\s+([\s\S]+)$/.exec(s);
  if (q) return `${num(q[1])} ${one(q[2], depth + 1) ?? q[2]}`;
  return undefined;
}
function part(s: string, depth: number): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
  if (!m[2]) return s;
  const y = (m[2].includes('\n') ? exact!.get(squash(m[2]))?.replace(/\. /g, '.\n') : undefined) ?? one(m[2].includes('\n') ? m[2] : squash(m[2]), depth);
  return y === undefined ? s : m[1] + y + m[3];
}

/** textul în limba aleasă */
export function tr<S extends string | undefined | null>(s: S): S {
  if (lang === 'ro' || !s) return s;
  if (!exact) load();
  let y = cache.get(s);
  if (y === undefined) {
    y = part(s, 0);
    if (cache.size > 6000) cache.clear();
    cache.set(s, y);
  }
  return y as S;
}
