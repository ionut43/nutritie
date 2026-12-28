/*
 * Testul de gust: cam 30 de feluri pe care le știe toată lumea, fiecare cu „Da”, „Rar” sau „Nu”.
 * Fiecare carte acoperă o familie de feluri (după nume), nu o singură rețetă: „Nu” la sarmale
 * scoate toate sarmalele din plan, „Nu” la ficăței scoate toate organele, „Rar” le lasă o dată la câteva săptămâni.
 * Răspunsurile sunt ale fiecărei persoane; planul casei le ia pe toate în calcul (un „Nu” al oricui contează).
 */
import { proteinKind, type ProteinKind } from './nutrition';
import type { Member, Recipe, RecipeMeal } from './types';

export type TasteAnswer = 'da' | 'rar' | 'nu';

export interface TasteCard {
  id: string;
  /** ce scrie pe carte */
  label: string;
  /** ce prinde din numele rețetelor (fără diacritice, litere mici) */
  rx: RegExp;
  /** „Nu” aici înseamnă tot felul ăsta de carne (organe, pește, miel) */
  kind?: ProteinKind;
  /** la ce masă se uită (implicit felurile principale) */
  meal?: RecipeMeal;
  /** rețeta din poză, dacă vrei una anume */
  photo?: string;
}

export const TASTE_CARDS: TasteCard[] = [
  { id: 'ciorba_burta', label: 'Ciorbă de burtă', rx: /ciorba de burta/ },
  { id: 'ciorba_perisoare', label: 'Ciorbă de perișoare', rx: /perisoare/ },
  { id: 'ciorba_fasole', label: 'Ciorbă de fasole', rx: /ciorba de fasole|zama de fasole/ },
  { id: 'supa_pui', label: 'Supă sau ciorbă de pui', rx: /^(supa|ciorba)( taraneasca)? de pui|supa reginei/ },
  { id: 'ciorba_legume', label: 'Ciorbă de legume, de post', rx: /ciorba de legume|bors de sfecla|ciorba de varza/ },
  { id: 'supa_crema', label: 'Supă cremă', rx: /^supa crema/ },
  { id: 'sarmale', label: 'Sarmale', rx: /sarmal/ },
  { id: 'mici', label: 'Mici', rx: /^mici\b|mititei|cevapi|plescavit/ },
  { id: 'ficatei', label: 'Ficăței și alte organe', rx: /ficat|drob|pipot|inimi|burta/, kind: 'organe' },
  { id: 'peste', label: 'Pește', rx: /peste|pastrav|somon|macrou|cod\b|merluciu|biban|crap|ton\b/, kind: 'peste' },
  { id: 'miel', label: 'Miel', rx: /miel|berbecut/, kind: 'miel' },
  { id: 'fasole', label: 'Fasole cu cârnați sau afumătură', rx: /^(fasole|iahnie|mancare de fasole)/ },
  { id: 'varza', label: 'Varză călită sau murată', rx: /^varza|varza a la cluj|musaca de varza|^(gulas )?secuiesc|toros/ },
  { id: 'mazare', label: 'Mâncare de mazăre', rx: /mazare/ },
  { id: 'cartofi', label: 'Tocăniță de cartofi, ghiveci', rx: /ghiveci|tocanita de cartofi|mancare de cartofi|tocana de cartofi/ },
  { id: 'pilaf', label: 'Pilaf', rx: /pilaf/ },
  { id: 'umpluti', label: 'Ardei sau roșii umplute', rx: /umplut/ },
  { id: 'snitel', label: 'Șnițel', rx: /snitel|cordon bleu|pane\b|in pesmet/ },
  { id: 'porc', label: 'Friptură sau ceafă de porc', rx: /ceafa|friptura de porc|cotlet|muschiulet|piept de porc|coaste de porc|pulpa de porc/ },
  { id: 'pui_cuptor', label: 'Pui la cuptor', rx: /^(pui|pulpe de pui|jumatati de pui)( intreg)? (la cuptor|cu cartofi|fript|pe sticla|la gratar)|pulpe de pui/ },
  { id: 'aripioare', label: 'Aripioare', rx: /aripioare|aripi de/ },
  { id: 'chiftele', label: 'Chiftele, pârjoale', rx: /chiftel|parjoale/ },
  { id: 'musaca', label: 'Musaca', rx: /musaca/ },
  { id: 'tocanita_pui', label: 'Tocăniță, papricaș sau ciulama de pui', rx: /papricas|ciulama|tocanita de pui|ostropel|pui cu smantana|pui la capac/ },
  { id: 'gulas', label: 'Gulaș sau tocană de vită', rx: /gulas|tocana de vita|tocanita de vita|stufat|vita inabusita/ },
  { id: 'paste', label: 'Paste', rx: /^(paste|spaghete|penne|macaroane|lasagna|tagliatelle|fettuccine|linguine|rigatoni|taitei)/ },
  { id: 'pizza', label: 'Pizza', rx: /pizza/ },
  { id: 'linte', label: 'Linte sau năut', rx: /linte|naut/ },
  { id: 'mamaliga', label: 'Mămăligă cu brânză', rx: /mamalig(a|uta) cu branza|bulz|mamaliga in lapte/ },
  { id: 'omleta', label: 'Omletă, ochiuri', rx: /omleta|ochiuri|oua |jumari de oua/, meal: 'mic_dejun' },
  { id: 'terci', label: 'Terci, griș sau orez cu lapte', rx: /terci|gris cu lapte|orez cu lapte|ovaz|overnight/, meal: 'mic_dejun' },
  { id: 'clatite', label: 'Clătite', rx: /clatit|pancakes/, meal: 'mic_dejun' },
  { id: 'avocado', label: 'Avocado', rx: /avocado/ },
];

/** câte feluri întreb o dată: șase după fiecare plan nou, nu tot testul deodată */
export const TASTE_ROUND = 6;
/** întâi felurile care îi despart cel mai tare pe oameni: din ele planul învață cel mai mult */
const FIRST = ['peste', 'ficatei', 'ciorba_perisoare', 'paste', 'linte', 'sarmale', 'miel', 'pizza', 'fasole', 'supa_crema', 'aripioare', 'mamaliga'];

/** următoarele cărți fără răspuns; `can` spune dacă felul are voie să apară la omul ăsta (alergii, ce nu mănâncă) */
export function nextTasteCards(taste: Member['taste'], can: (c: TasteCard) => boolean, n = TASTE_ROUND): TasteCard[] {
  const rank = (c: TasteCard) => { const i = FIRST.indexOf(c.id); return i < 0 ? FIRST.length : i; };
  return TASTE_CARDS.filter((c) => !taste?.[c.id] && can(c)).sort((a, b) => rank(a) - rank(b)).slice(0, n);
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** cărțile care se potrivesc unei rețete (după nume și, pentru carne, după felul cărnii) */
export function cardsOf(r: Recipe): TasteCard[] {
  const n = norm(r.name);
  const k = proteinKind(r);
  return TASTE_CARDS.filter((c) => (c.meal ? r.meal.includes(c.meal) : true) && (c.rx.test(n) || (!!c.kind && c.kind === k)));
}

export interface HouseTaste {
  /** cineva din casă a zis „Nu” */
  banned: (r: Recipe) => boolean;
  /** cineva a zis „Rar” (și nimeni „Nu”) */
  rare: (r: Recipe) => boolean;
  /** câți au zis „Da” (pentru un mic bonus) */
  yes: (r: Recipe) => number;
  /** au răspuns la test (altfel totul e neutru) */
  any: boolean;
}

/** gusturile celor care mănâncă împreună: „Nu” al oricui scoate felul, „Rar” îl rărește, „Da” îl urcă puțin */
export function houseTaste(members: Pick<Member, 'taste'>[]): HouseTaste {
  const ans = members.map((m) => m.taste ?? {}).filter((t) => Object.keys(t).length);
  const memo = new Map<string, { nu: boolean; rar: boolean; da: number }>();
  const of = (r: Recipe) => {
    let v = memo.get(r.id);
    if (!v) {
      const cs = cardsOf(r);
      v = { nu: false, rar: false, da: 0 };
      for (const t of ans) for (const c of cs) {
        const a = t[c.id];
        if (a === 'nu') v.nu = true;
        else if (a === 'rar') v.rar = true;
        else if (a === 'da') v.da++;
      }
      memo.set(r.id, v);
    }
    return v;
  };
  return {
    banned: (r) => ans.length > 0 && of(r).nu,
    rare: (r) => ans.length > 0 && !of(r).nu && of(r).rar,
    yes: (r) => (ans.length ? of(r).da : 0),
    any: ans.length > 0,
  };
}
