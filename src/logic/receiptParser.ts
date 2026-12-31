import { ING } from '../data/ingredients';
import { norm, toNum } from './ocr';

export interface ReceiptItem {
  raw: string;
  name: string;
  total: number;
  qty?: number;
  unit?: 'buc' | 'kg';
  unitPrice?: number;
  /** grame deduse din bon sau din denumire */
  grams?: number;
  /** ingredientul propus */
  ingId?: string;
  /** ce fel de produs e: mâncare (în cămară), altă mâncare/băutură (dulciuri, suc) sau nu e mâncare (detergent, hârtie, vase) */
  kind: ItemKind;
  /** prețul nu s-a putut citi: e dedus din totalul bonului (sau 0) */
  noPrice?: boolean;
}

export type ItemKind = 'aliment' | 'altele' | 'nealimentar';

/*
 * Pe același bon sunt și lucruri care nu se mănâncă: ele nu intră în cămară și nu se socotesc la mâncare.
 * Cuvintele sunt cele de pe bonurile din România (prescurtate cum le scriu casele de marcat).
 */
const NON_FOOD = /(DETERG|ARIEL|PERSIL|\bDERO\b|BONUX|\bDASH\b|\bTIDE\b|BALSAM.*RUF|LENOR|COCCOLINO|SILAN|CALGON|VANISH|FAIRY|\bPUR\b.*(VASE|BALSAM|GEL)|\bJAR\b.*VASE|PRONTO|DOMESTOS|CIF\b|MR\.? ?PROPER|\bCLOR|INALBITOR|ODORIZ|SPRAY.*(CASA|MOBIL|GEAM|INSECT|PARFUM|CAMERA)|INSECTIC|HARTIE.*(IGIEN|COPT)|H\.? ?IGIEN|PROSOP.*HART|ROLA.*HART|SERVET|BATISTE|SAPUN|SAMPON|SHAMPOO|GEL.*DUS|DEODOR|ANTIPERSP|PASTA.*DINTI|PERIUT|COLGATE|BLEND-?A|SENSODYNE|SCUTEC|PAMPERS|HUGGIES|ABSORB|TAMPOAN|ALWAYS|DISCHETE|BETISOARE|LAME|GILLETTE|SPUMA.*RAS|CREMA.*(MAINI|FATA|CORP)|BURETE|LAVET|MOP|\bMATURA\b|SACI?\b.*(MENAJ|GUNOI)|SAC.*GUNOI|PUNGA|SACOSA|FOLIE.*(ALIM|ALUMIN)|CASOLET|PAHAR.*PLAST|FARFURI.*(UNIC|CARTON|PLAST)|TACAMURI|BATERI|ACUMULATOR|\bBEC\b|LUMANAR|CHIBRIT|BRICHET|TIGARI|TIGARETE|\bIQOS|HEETS|TERREA|NISIP.*PISIC|ASTERNUT|HRANA.*(PISIC|CAINI|CAINE)|WHISKAS|PEDIGREE|FRISKIES|PURINA|FELIX|SHEBA|ROYAL CANIN|OALA|TIGAIE|CRATITA|CUTIT|SPATULA|POLONIC|RAZATOARE|CASEROL|RECIPIENT|CUTIE.*DEPOZ|GARANTIE|SGR|AMBALAJ)/;
/** băuturi: sunt mâncare, dar nu ingrediente („SUC PORTOCALE” nu e portocale) */
const DRINK = /(\bSUC\b|NECTAR|\bAPA\b|AQUA|BORSEC|DORNA|COLA\b|PEPSI|FANTA|SPRITE|SCHWEPPES|ENERGIZ|RED ?BULL|\bBERE\b|\bVIN\b|CAFEA|ESPRESSO|NESCAFE|\bCEAI\b|LIMONAD|SMOOTHIE)/;

export function itemKind(name: string, ingId?: string): ItemKind {
  const n = norm(name);
  if (NON_FOOD.test(n)) return 'nealimentar';
  // ce nu e ingredient de gătit dar nici detergent (dulciuri, suc, cafea, salam): tot mâncare, doar că nu intră în cămară
  return ingId ? 'aliment' : 'altele';
}

const PRICE_END = /(-?\d{1,4}[.,]\d{2})\s*[A-Z]?\s*$/;
const QTY = /(?:^|\s)(\d{1,3}(?:[.,]\d{1,3})?)\s*(BUC|BC|KG|KGM)?\s*[X*]\s*(\d{1,4}[.,]\d{2})/;
// cuvinte întregi: „BRANZA DE CASA”, „FLORA” sau „PORTOCALE” sunt produse, nu „CASA 2”, „ORA 12:30”
const SKIP = /\b(TOTAL|SUBTOTAL|TVA|CARD|NUMERAR|CASH|REST|BON FISCAL|C\.?I\.?F|COD FISCAL|NR\.?\s*BON|PLATA|DATA|ORA|CASIER|CASA\s*(?:NR|\d)|MULTUMIM|PUNCTE|SUMA|ACHITAT|VISA|MASTERCARD)\b|\bLEI\s*$/;

/** denumiri de pe bonuri → ingredient (ordinea contează: întâi cele mai specifice) */
const MAP: [RegExp, string][] = [
  // întâi cele care altfel ar fi luate drept altceva („OUA COD” nu e pește cod, „PATE DE CURCAN” nu e piept de curcan)
  [/\bOUA\b|\bOUE\b|OUA /, 'oua'], [/\bPATE\b|\bPATEU/, 'pate'], [/GORGONZ|RGONZOL|ROQUEFORT|MUCEGAI/, 'gorgonzola'], [/CAM[EN]MBERT|CAMEMB|\bBRIE\b/, 'camembert'],
  [/CORN ?FLAKES|FULGI.*(PORUMB|CEREALE)|\bCEREALE\b|MUSLI|MUESLI|GRANOLA/, 'cereale'], [/DROJD|DROIE PROASP|DIE PROASP/, 'drojdie'],
  [/ZZARELL|ZARELLA/, 'mozzarella'], [/CREMA.*PUFOAS/, 'crema_branza'], [/BRANZA PUFOASA(?!.*CREMA)/, 'branza_vaci'], [/CLEMENTIN|MANDARIN/, 'mandarine'],
  [/UNT.*ARAHID|PEANUT/, 'unt_arahide'], [/PIEPT.*CURCAN.*(FEL|SUNCA)|SUNCA.*CURCAN|CURCAN.*FELI/, 'sunca_curcan'],
  [/PIEPT.*PUI|FILE.*PUI|PUI.*PIEPT/, 'pui_piept'], [/PULP.*PUI|PUI.*PULP|PUI.*DEZOS/, 'pui_pulpe'], [/FICAT/, 'ficat_pui'],
  [/TOCAT.*CURCAN|CURCAN.*TOCAT/, 'tocata_curcan'], [/PIEPT.*CURCAN|CURCAN/, 'curcan_piept'],
  [/TOCAT.*VIT|VIT.*TOCAT/, 'tocata_vita'], [/TOCAT/, 'tocata_mixta'], [/CEAFA/, 'ceafa_porc'], [/MUSCHI/, 'muschi_porc'],
  [/VITA|VITEL/, 'vita_pulpa'], [/CARNATI|CIRNATI|CABANOS/, 'carnati'], [/COSTITA|BACON|SLANINA/, 'costita'],
  [/SOMON/, 'somon'], [/PASTRAV/, 'pastrav'], [/MACROU|SCRUMBIE/, 'macrou'], [/\bCOD\b|MERLUCIU|HEK|PANGASIUS/, 'cod'],
  [/CREVETI/, 'creveti'], [/SARDIN/, 'sardine'], [/\bTON\b/, 'ton'],
  [/(LAPTE|BAUTURA).*(SOIA|SOYA)/, 'lapte_soia'], [/KEFIR|\bSANA\b|LAPTE BATUT/, 'kefir'],
  [/IAURT.*GREC|GREEK/, 'iaurt_grec'], [/IAURT/, 'iaurt'], [/BR.*VACI|BRANZA (DE )?CASA|BRANZA PROASPATA/, 'branza_vaci'], [/RICOTTA/, 'ricotta'],
  [/CREMA.*BRANZ|PHILADELPHIA|CREMA DE BR/, 'crema_branza'], [/TELEMEA|\bFETA\b/, 'telemea'],
  [/MOZZARELLA/, 'mozzarella'], [/PARMEZAN|PARMIGIANO|GRANA/, 'parmezan'], [/CASCAVAL|GOUDA|EDAM|CHEDDAR|SVAIT/, 'cascaval'],
  [/SMANTANA/, 'smantana'], [/\bUNT\b|MARGARIN|\bFLORA\b|\bRAMA\b/, 'unt'], [/LAPTE|\bAPTE\b/, 'lapte'], [/TOFU/, 'tofu'],
  [/ULEI.*MASLIN|OLIVE/, 'ulei_masline'], [/ULEI/, 'ulei'], [/FAINA|\bAINA\b/, 'faina'], [/OREZ/, 'orez'],
  [/PASTE|SPAGHET|PENNE|FUSILLI|TAGLIATELL|MACAROANE|FARFALLE|LASAGN/, 'paste'], [/OVAZ/, 'ovaz'], [/MALAI|MAMALIG/, 'malai'],
  [/BULGUR/, 'bulgur'], [/CUSCUS|COUSCOUS/, 'cuscus'], [/QUINOA/, 'quinoa'], [/HRISCA/, 'hrisca'], [/\bGRIS\b/, 'gris'], [/PESMET/, 'pesmet'],
  [/PAINE.*INTEGR|GRAHAM/, 'paine_integrala'], [/LIPII|TORTILLA|WRAP/, 'tortilla'], [/PAINE|BAGHET|FRANZEL|CHIFL/, 'paine'],
  [/CARTOF.*DULC|BATAT/, 'cartofi_dulci'], [/CARTOF/, 'cartofi'], [/CEAPA.*VERDE/, 'ceapa_verde'], [/CEAPA/, 'ceapa'], [/PRAZ/, 'praz'],
  [/USTUROI/, 'usturoi'], [/MORCOV/, 'morcov'], [/PASTARNAC/, 'pastarnac'], [/TELINA/, 'telina'], [/SFECLA/, 'sfecla'],
  [/ARDEI.*IUTE|CHILI/, 'ardei_iute'], [/ARDEI|GOGOSAR|KAPIA/, 'ardei'],
  [/ROSII.*(PASAT|CONSERV|TOCAT)|PASSATA|BULION|PULPA DE ROSII/, 'rosii_pasate'], [/PASTA.*(TOMAT|ROSII)/, 'pasta_tomate'],
  [/ROSII|TOMATE|CHERRY/, 'rosii'], [/CASTRAVE/, 'castraveti'], [/RIDICH/, 'ridichi'], [/DOVLECE|ZUCCHIN/, 'dovlecei'],
  [/DOVLEAC/, 'dovleac'], [/VINETE/, 'vinete'], [/VARZA.*ROSI/, 'varza_rosie'], [/VARZA.*MURAT/, 'varza_murata'], [/VARZA/, 'varza'],
  [/CONOPID/, 'conopida'], [/BROCCOLI/, 'broccoli'], [/SPANAC/, 'spanac'], [/CIUPERC|CHAMPIGNON/, 'ciuperci'],
  [/SALATA (VERDE|ICEBERG)|LAPTUC|ICEBERG/, 'salata'], [/RUCOLA|RUCOLLA/, 'rucola'], [/PATRUNJEL/, 'patrunjel'], [/MARAR/, 'marar'],
  [/LEUSTEAN/, 'leustean'], [/BUSUIOC/, 'busuioc_verde'], [/AVOCADO/, 'avocado'], [/MAZARE/, 'mazare'],
  [/FASOLE.*VERDE|PASTAI/, 'fasole_verde'], [/FASOLE.*ROSI|KIDNEY/, 'fasole_rosie'], [/FASOLE/, 'fasole_conserva'],
  [/NAUT/, 'naut'], [/LINTE/, 'linte'], [/PORUMB/, 'porumb'], [/MASLINE/, 'masline'], [/\bBORS\b/, 'bors'], [/SOS.*SOIA|SOIA/, 'sos_soia'],
  [/BANAN/, 'banana'], [/\bMERE\b|\bMAR\b/, 'mar'], [/\bPERE\b|\bPARA\b/, 'pere'], [/PORTOCAL/, 'portocale'], [/KIWI/, 'kiwi'],
  [/STRUGUR/, 'struguri'], [/LAMAI/, 'lamaie'], [/FRUCTE.*PADURE|AFINE|ZMEUR|MURE/, 'fructe_padure'], [/CAPSUN/, 'capsuni'],
  [/PRUNE.*USCAT/, 'prune_uscate'], [/STAFIDE/, 'stafide'], [/\bNUCI\b|MIEZ.*NUC/, 'nuci'], [/MIGDAL/, 'migdale'], [/ALUNE/, 'alune'],
  [/SEMINTE.*DOVLEAC/, 'seminte_dovleac'], [/SEMINTE/, 'seminte_floarea'], [/CHIA/, 'chia'], [/TAHINI/, 'tahini'],
  [/MIERE/, 'miere'], [/ZAHAR/, 'zahar'], [/\bGEM\b|DULCEATA/, 'gem'], [/CACAO/, 'cacao'], [/CIOCOLAT/, 'ciocolata'],
  [/MUSTAR/, 'mustar'], [/MAIONEZ/, 'maioneza'], [/KETCHUP/, 'ketchup'],
];

/** produse gata făcute: „SOS CU PARMEZAN” nu e parmezan, „KINDER ... CARAMEL” nu e ingredient */
const PREPARED = /^SOS (?!(DE )?(ROSII|TOMAT|SOIA))|\bCHIPS|\bNAPOLITAN|\bKINDER\b|INGHETATA|\bSNACK/;

export function matchIngredient(name: string): string | undefined {
  const n = norm(name);
  if (PREPARED.test(n)) return undefined;
  // întâi ce e produsul („CRACKERS CU SUSAN”), abia apoi ce are în el
  const head = n.split(/\s+CU\s+/)[0];
  for (const text of head === n ? [n] : [head, n]) for (const [re, id] of MAP) if (re.test(text) && ING[id]) return id;
  return undefined;
}

/** grame din denumire: „LAPTE 1,5% 1L”, „PASTE 500G” */
function gramsFromName(n: string): number | undefined {
  const m = /(\d{1,4}(?:[.,]\d{1,3})?)\s*(KG|G|GR|L|ML)\b/.exec(n.replace(/\d+[.,]?\d*\s*%/g, ''));
  if (!m) return undefined;
  const v = toNum(m[1]);
  return m[2] === 'KG' || m[2] === 'L' ? v * 1000 : v;
}

/**
 * Greșelile tipice ale OCR-ului la prețul de la capătul rândului: „12,9%” (9 citit %), „21,598” (litera B de TVA citită 8),
 * „1O,49” / „S,99” (O și S în loc de 0 și 5). Le repar doar când rândul are și o denumire.
 */
export function fixPriceTail(n: string): string {
  if (!/[A-Z]{3,}/.test(n)) return n;
  let x = n.replace(/(\s)([\dOS]{1,4})[.,]([\dOS]{2})(\s*[A-Z]?\s*)$/, (_m, sp, a, b, t) => `${sp}${a.replace(/O/g, '0').replace(/S/g, '5')},${b.replace(/O/g, '0').replace(/S/g, '5')}${t}`);
  x = x.replace(/(\s\d{1,4}[.,]\d)%\s*[A-Z]?\s*$/, '$19');
  x = x.replace(/(\s\d{1,4}[.,]\d{2})[83]\s*$/, '$1 B');
  return x;
}

/** „1BUC x” citit greșit („PBUC”, „18UC”, „L BUC”, „UC”): îl refac, altfel rândul de cantitate ajunge în numele produsului */
export function fixQtyWord(n: string): string {
  return fixQtyLine(n)
    .replace(/(^|\s)(\d{1,2}?|[ILP|])\s?[B8]UC(?=\.?\s*[X*]\s*\d)/, (_m, sp, q) => `${sp}${/\d/.test(q) ? q : '1'} BUC`)
    .replace(/(?<=^|\s)(?<!\d\s?)B?UC(?=\s*[X*]\s*\d)/, '1 BUC');
}

/** rândul care are doar cantitatea și prețul („1,000 BUC x 7,99”), chiar dacă „x” sau cifrele s-au citit prost („B,99”) */
function fixQtyLine(n: string): string {
  const m = /^([\dOIl]{1,3}(?:[.,]\d{1,3})?)\s*(BUC|BC|KGM?)\b\s*[^\d\s]{0,2}\s+([\dOSB]{1,4})[.,]([\dOSB]{2})\s*$/.exec(n);
  if (!m) return n;
  const d = (x: string) => x.replace(/[Ol]/g, '0').replace(/I/g, '1').replace(/S/g, '5').replace(/B/g, '8');
  return `${d(m[1])} ${m[2]} X ${d(m[3])},${d(m[4])}`;
}

/** cantitatea trebuie să se potrivească cu totalul rândului: „7 BUC x 6,99 = 6,99” e de fapt o bucată */
function checkQty<T extends { qty: number; unit?: 'buc' | 'kg'; unitPrice: number }>(info: T, total: number): T {
  if (total <= 0 || info.unitPrice <= 0 || Math.abs(info.qty * info.unitPrice - total) < 0.06 + total * 0.02) return info;
  const k = total / info.unitPrice;
  if (info.unit === 'kg') return k < 20 ? { ...info, qty: Math.round(k * 1000) / 1000 } : info;
  return Math.round(k) >= 1 && Math.abs(Math.round(k) * info.unitPrice - total) < 0.06 ? { ...info, qty: Math.round(k) } : info;
}

export function parseReceipt(rows: string[]): ReceiptItem[] {
  const items: ReceiptItem[] = [];
  let pending: { qty: number; unit?: 'buc' | 'kg'; unitPrice: number } | null = null;
  // OCR-ul desparte des coloanele: numele pe un rând, „2 x 6,49” pe următorul, totalul pe încă unul
  let nameOnly: string | null = null;
  let skipPrice: number | null = null;
  const finish = (it: Omit<ReceiptItem, 'kind'> & { kind?: ItemKind }) => {
    const nonFood = NON_FOOD.test(norm(it.name));
    it.ingId = nonFood || (DRINK.test(norm(it.name)) && !/OTET/.test(norm(it.name))) ? undefined : matchIngredient(it.name);
    it.kind = itemKind(it.name, it.ingId);
    const inName = gramsFromName(it.name);
    // la ouă contează numărul de pe cutie („10 OUA”, „6 B COD O/M OUA”), nu gramele
    const eggs = it.ingId === 'oua' ? /(?:^|\s)(4|6|10|12|20|30)(?=\s|$|BUC|OU)/.exec(norm(it.name))?.[1] : undefined;
    if (eggs) it.grams = Math.round(Number(eggs) * (ING.oua.gPerPiece ?? 55) * (it.qty ?? 1));
    else if (it.unit === 'kg' && it.qty) it.grams = Math.round(it.qty * 1000);
    // „1L” sunt mililitri: în aplicație se țin în grame, după densitate
    else if (inName) it.grams = Math.round(inName * (it.ingId && ING[it.ingId].unit === 'ml' && /\d\s*(ML|L)\b/.test(norm(it.name)) ? ING[it.ingId].density ?? 1 : 1) * (it.qty ?? 1));
    else if (it.ingId) it.grams = Math.round(ING[it.ingId].pkg * (it.qty ?? 1));
    items.push(it as ReceiptItem);
  };
  const cleanName = (x: string) => x.replace(/[^A-Z0-9%.,\s-]/g, ' ').replace(/\b\d{5,}\b/g, '').replace(/\s{2,}/g, ' ').trim();

  for (const raw of rows) {
    const n = fixQtyWord(fixPriceTail(norm(raw).replace(/\s+/g, ' ').trim()));
    if (!n) continue;
    const q = QTY.exec(n);
    if (q) {
      // „1,000 BUC” e o bucată, nu un kilogram. La bucăți nu există zecimale, iar zerourile tăiate se citesc adesea 6 sau 8 („1,688”).
      const pieces = /BUC|BC/.test(q[2] ?? '');
      const unit: 'buc' | 'kg' = !pieces && (/KG/.test(q[2] ?? '') || /\d[.,]\d{3}/.test(q[1])) ? 'kg' : 'buc';
      const qty = pieces ? Math.max(1, Math.floor(toNum(q[1]))) : toNum(q[1]);
      let info = { qty, unit, unitPrice: toNum(q[3]) };
      const before = cleanName(n.slice(0, q.index));
      const tail = n.slice(q.index + q[0].length);
      const tp = PRICE_END.exec(tail);
      if (tp) info = checkQty(info, toNum(tp[1]));
      if (/[A-Z]{3,}/.test(before) && !SKIP.test(before)) {
        // totul pe un rând: „PIEPT PUI 0,856 KG X 32,99 28,24 B”
        finish({ raw, name: before, total: tp ? toNum(tp[1]) : Math.round(info.qty * info.unitPrice * 100) / 100, ...info });
        pending = null; nameOnly = null;
        continue;
      }
      if (nameOnly) {
        // numele a fost pe rândul de deasupra: „PIEPT PUI” / „0,850 KG x 29,99 25,49”
        const total = tp ? toNum(tp[1]) : Math.round(info.qty * info.unitPrice * 100) / 100;
        finish({ raw, name: nameOnly, total, ...info });
        skipPrice = tp ? null : total; // totalul poate veni singur pe rândul următor
        nameOnly = null; pending = null;
        continue;
      }
      const last = items[items.length - 1];
      if (last && last.qty === undefined && Math.abs(last.total - qty * info.unitPrice) < 0.06 + last.total * 0.02) {
        Object.assign(last, info);
        if (unit === 'kg') last.grams = Math.round(qty * 1000);
        else if (last.ingId && !/\d\s*(KG|G|GR|L|ML)\b/.test(last.name)) last.grams = Math.round(ING[last.ingId].pkg * qty);
      } else pending = info;
      continue;
    }
    if (SKIP.test(n)) {
      if (nameOnly && matchIngredient(nameOnly) && /\bTOTAL\b/.test(n)) finish({ raw: nameOnly, name: nameOnly, total: 0, noPrice: true });
      pending = null; nameOnly = null; skipPrice = null; continue;
    }
    const p = PRICE_END.exec(n);
    if (!p) {
      const nm = cleanName(n);
      nameOnly = /[A-Z]{3,}/.test(nm) && nm.length <= 60 ? nm : null;
      continue;
    }
    const total = toNum(p[1]);
    const name = cleanName(n.slice(0, p.index));
    if (!/[A-Z]{3,}/.test(name)) {
      // un preț singur pe rând: totalul produsului de deasupra (dacă nu l-am luat deja)
      if (skipPrice !== null && Math.abs(skipPrice - total) < 0.06) { skipPrice = null; continue; }
      if (nameOnly && total > 0) { finish({ raw, name: nameOnly, total }); nameOnly = null; }
      continue;
    }
    // rândul de deasupra avea doar denumirea (prețul n-a putut fi citit): îl păstrez, cu prețul dedus din total
    if (nameOnly && matchIngredient(nameOnly) && !SKIP.test(nameOnly)) finish({ raw: nameOnly, name: nameOnly, total: 0, noPrice: true });
    nameOnly = null; skipPrice = null;
    if (total < 0 || /DISCOUNT|REDUCERE|RED\.|PROMO/.test(name)) {
      const last = items[items.length - 1];
      if (last) last.total = Math.max(0, Math.round((last.total + total) * 100) / 100);
      continue;
    }
    if (!/[A-Z]{3,}/.test(name)) continue;
    const it: Omit<ReceiptItem, 'kind'> = { raw, name, total };
    // cantitatea scrisă deasupra produsului; la cântărite, greutatea se potrivește după preț dacă s-a citit prost
    if (pending) {
      const fit = checkQty(pending, total);
      if (Math.abs(fit.qty * fit.unitPrice - total) < 0.06 + total * 0.02) Object.assign(it, fit);
    }
    pending = null;
    finish(it);
  }
  return items;
}

/** prețul pe ambalajul standard al ingredientului, din ce ai plătit */
export function pricePerPackage(item: ReceiptItem): number | undefined {
  if (!item.ingId || !item.grams || item.total <= 0) return undefined;
  return Math.round(((item.total / item.grams) * ING[item.ingId].pkg) * 10) / 10;
}

/** cât din bon e mâncare și cât nu (detergent, hârtie, vase…); diferența până la total se socotește mâncare */
export function splitReceipt(items: Pick<ReceiptItem, 'kind' | 'total'>[], paid?: number): { food: number; other: number; nonFood: number; total: number } {
  const sum = (k: ItemKind) => Math.round(items.filter((i) => i.kind === k).reduce((a, i) => a + i.total, 0) * 100) / 100;
  const nonFood = sum('nealimentar');
  const total = paid && paid > 0 ? paid : Math.round(items.reduce((a, i) => a + i.total, 0) * 100) / 100;
  const other = sum('altele');
  return { food: Math.max(0, Math.round((total - nonFood) * 100) / 100), other, nonFood, total };
}

/** totalul de plată de pe bon (rândul TOTAL), dacă se poate citi */
export function receiptTotal(rows: string[]): number | undefined {
  let best: number | undefined;
  for (const raw of rows) {
    const line = raw.toUpperCase();
    if (!/\bTOTAL\b/.test(line) || /SUBTOTAL|TVA|DISCOUNT|PUNCTE/.test(line)) continue;
    const nums = [...line.matchAll(/(\d{1,5}[.,]\d{2})\b/g)].map((m) => Number(m[1].replace(',', '.')));
    if (nums.length) best = Math.max(best ?? 0, nums[nums.length - 1]);
  }
  return best;
}

/** un singur produs fără preț citit: primește diferența până la totalul bonului (dacă e plauzibilă) */
export function fillMissingPrice<T extends Pick<ReceiptItem, 'total' | 'noPrice'>>(items: T[], paid?: number): T[] {
  const miss = items.filter((i) => i.noPrice && i.total === 0);
  if (miss.length !== 1 || !paid) return items;
  const rest = Math.round((paid - items.reduce((a, i) => a + i.total, 0)) * 100) / 100;
  if (rest > 0.5 && rest < paid * 0.6) miss[0].total = rest;
  return items;
}
