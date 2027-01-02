import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ING } from '../data/ingredients';
import { genericId } from '../data/generic_photos';
import { RECIPE } from '../data/recipes';
import { hasPicture } from '../logic/picture';
import { addDays, DAY_NAMES, DAY_SHORT, fromISO, toISO, weekdayMon } from '../logic/dates';
import { computeTargets, exerciseKcal } from '../logic/energy';
import { fastInfo } from '../logic/fasting';
import { fmtRon, nf } from '../logic/format';
import { daysLeft } from '../logic/pantry';
import { mealLabel, mealMacros, sessionMeals, sidesLabel, SLOT_ORDER } from '../logic/planner';
import { Toast } from '../ui/Toast';
import { foodSpent, type FoodLogEntry, type Member, type PlannedMeal, type Slot, type WeekPlan } from '../logic/types';
import { eatenKey, ownedBy, planForDate, useActiveMember, useFeature, useStore } from '../store/useStore';
import { Btn, DISPLAY, DISPLAY_X, Divider, FoodImage, Icon, Row, T, useTheme } from '../ui/kit';
import { MealSheet } from '../ui/MealSheet';
import { MiniArc } from '../ui/MealArc';
import { LineRow, PageTitle } from '../ui/table';
import { AboutYou } from '../ui/AboutYou';
import { WeightSection } from '../ui/Weight';
import { success, tick } from '../ui/haptics';
import { useToday } from '../ui/useToday';

export function loggingStreak(dates: string[], today: string): number {
  const set = new Set(dates);
  let d = set.has(today) ? fromISO(today) : addDays(fromISO(today), -1);
  let n = 0;
  while (set.has(toISO(d))) { n++; d = addDays(d, -1); }
  return n;
}

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

type DayRow = { kind: 'plan'; meal: PlannedMeal; state: 'done' | 'skipped' | 'replaced' | 'todo' } | { kind: 'extra'; slot?: Slot; entry: FoodLogEntry };

/**
 * Doar pentru tine: ce ai mâncat, cât ți-a rămas din țintă și greutatea. Nimic de aici nu ajunge la familie.
 */
export default function YouPage() {
  const main = useActiveMember();
  const [later, setLater] = useState(false);
  // la prima deschidere cer greutatea și obiectivul; „Mai târziu” arată pagina cu o porție obișnuită
  return main?.isMain && main.portion && !later ? <AboutYou me={main} onLater={() => setLater(true)} /> : <You />;
}

function You() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { members, plans, foodLog, pantry, settings, spend, removeFood, toggleEaten } = useStore();
  const main = useActiveMember();
  const postOn = useFeature('post');
  const pantryOn = useFeature('camara');
  const mainMemberId = members.find((m) => m.isMain)?.id;
  const [open, setOpen] = useState<{ plan: WeekPlan; meal: PlannedMeal } | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (text: string, undo?: () => void) => {
    setToast({ text, undo });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  };

  const today = useToday();
  // ziua pe care o privești: azi, sau o zi trecută (săgețile de sus sau săptămâna de jos)
  // „azi” nu se ține ca dată: după miezul nopții trece singur pe ziua nouă
  const [other, setOther] = useState<string | null>(null);
  const sel = other ?? today;
  const setSel = (iso: string) => setOther(iso === today ? null : iso);
  const isToday = sel === today;
  const yesterdayISO = toISO(addDays(fromISO(today), -1));
  const myLog = useMemo(() => foodLog.filter((f) => ownedBy(main?.id, mainMemberId, f.memberId)), [foodLog, main?.id, mainMemberId]);
  if (!main) return null;

  const now = new Date();
  const tg = computeTargets(main);
  const log = myLog.filter((f) => f.dateISO === sel);
  const found = planForDate(plans, sel);
  const selDate = fromISO(sel);
  const plan = found?.plan;
  const day = found?.day ?? -1;
  const fi = fastInfo(now, settings.fasting, settings.fishOnDispensation);

  // rândurile zilei, în ordinea meselor
  const rows: DayRow[] = [];
  const extras = log.filter((f) => !f.mealKey);
  for (const slot of SLOT_ORDER) {
    const m = plan?.meals.find((x) => x.day === day && x.slot === slot);
    const slotExtras = extras.filter((f) => f.slot === slot && !f.desert);
    // ce ai mâncat „pe lângă” nu ține locul mesei din plan
    const instead = slotExtras.filter((f) => !f.extra);
    // la masa asta nu e acasă (serviciu, școală): nu apare în ziua lui
    if (m && plan && !m.shares.some((x) => x.memberId === main.id)) continue;
    if (m && plan) {
      const key = eatenKey(main.id, m.day, m.slot);
      const state = plan.eaten.includes(key) ? 'done' : instead.length ? 'replaced' : plan.skipped?.includes(key) ? 'skipped' : 'todo';
      rows.push({ kind: 'plan', meal: m, state });
    }
    for (const e of slotExtras) rows.push({ kind: 'extra', slot, entry: e });
  }
  for (const e of extras.filter((f) => !f.desert && (!f.slot || !SLOT_ORDER.includes(f.slot as Slot)))) rows.push({ kind: 'extra', entry: e });
  const desserts = extras.filter((f) => f.desert);
  const next = rows.find((r) => r.kind === 'plan' && r.state === 'todo') as Extract<DayRow, { kind: 'plan' }> | undefined;
  const kcalOf = (m: PlannedMeal) => mealMacros(m, main.id).kcal;

  const cookToday = plan ? plan.sessions.filter((s) => s.day === day && !s.done && !s.nocook && sessionMeals(plan, s.id).length > 1) : [];
  const expiring = pantry.filter((p) => daysLeft(p, today) <= 2 && !ING[p.ingId]?.staple);
  const monday = toISO(addDays(fromISO(today), -weekdayMon(now)));
  const spentWeek = spend.filter((x) => x.dateISO >= monday).reduce((a, x) => a + foodSpent(x), 0);

  const check = (r: Extract<DayRow, { kind: 'plan' }>) => {
    if (!plan) return;
    const was = r.state === 'done';
    // debifat din cerc: o atingere greșită, masa redevine „de mâncat” (și iar mare, dacă e următoarea);
    // „n-am mâncat-o” rămâne în fereastra mesei
    toggleEaten(plan.id, r.meal.day, r.meal.slot, was);
    const name = RECIPE[r.meal.recipeId]?.name ?? 'Masa';
    if (was) { tick(); say(isToday ? `Am scos ${name.toLowerCase()} din ce ai mâncat azi.` : `Am scos ${name.toLowerCase()} din ziua asta.`, () => toggleEaten(plan.id, r.meal.day, r.meal.slot)); }
    else { success(); say(`Notat: ${name.toLowerCase()}.`, () => toggleEaten(plan.id, r.meal.day, r.meal.slot, r.state === 'todo')); }
  };

  const eatenKcal = Math.round(log.reduce((a, f) => a + f.kcal, 0));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 14, paddingBottom: 60, gap: 22 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <PageTitle title="Doar pentru tine" sub="Familia nu vede nimic din pagina asta." onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" onPress={() => setSel(toISO(addDays(selDate, -1)))} hitSlop={10} accessibilityLabel={tr("Ziua de dinainte")} style={{ width: 44, height: 44, justifyContent: 'center' }}><Icon name="chevron-back" size={20} /></Pressable>
            <Pressable accessibilityRole="button" onPress={() => setSel(today)}><T v="h3">{isToday ? 'Azi' : sel === yesterdayISO ? 'Ieri' : `${DAY_NAMES[weekdayMon(selDate)]}, ${selDate.getDate()} ${MONTHS[selDate.getMonth()]}`}</T></Pressable>
            <Pressable accessibilityRole="button" disabled={isToday} onPress={() => setSel(toISO(addDays(selDate, 1)))} hitSlop={10} accessibilityLabel={tr("Ziua următoare")} style={{ width: 44, height: 44, justifyContent: 'center', alignItems: 'flex-end', opacity: isToday ? 0.2 : 1 }}><Icon name="chevron-forward" size={20} /></Pressable>
          </Row>
          <Row style={{ alignItems: 'baseline', justifyContent: 'space-between' }}>
            <T v="hero">{eatenKcal.toLocaleString('ro-RO')} <T v="h2">kcal</T></T>
            <T v="small" style={{ fontSize: 16 }}>din {tg.kcal.toLocaleString('ro-RO')}</T>
          </Row>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: t.arcTrack, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(Math.min(1, eatenKcal / (tg.kcal || 1)) * 100)}%`, height: 10, borderRadius: 5, backgroundColor: t.primary }} />
          </View>
          <Row gap={18} style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <MacroBar label="Proteine" value={log.reduce((a, f) => a + f.p, 0)} max={tg.protein} color={t.primary} />
            <MacroBar label="Carbohidrați" value={log.reduce((a, f) => a + f.c, 0)} max={tg.carbs} color={t.primary} />
            <MacroBar label="Grăsimi" value={log.reduce((a, f) => a + f.f, 0)} max={tg.fat} color={t.primary} />
          </Row>
          <Btn title={isToday ? 'Adaugă ce ai mâncat' : 'Adaugă o masă în ziua asta'} variant="secondary" icon="add" onPress={() => router.push(isToday ? '/adauga' : { pathname: '/adauga', params: { date: sel } })} style={{ marginTop: 6 }} />
          {isToday && postOn && fi.level !== 'none' && <T v="small" color={t.accent}>{fi.reason}</T>}
        </View>

        {(rows.length > 0 || desserts.length > 0 || (plan && isToday)) && (
          <View style={{ gap: 8 }}>
            {groupRows(rows).map(({ slot, items }) => {
              const replaced = items.find((r): r is Extract<DayRow, { kind: 'plan' }> => r.kind === 'plan' && r.state === 'replaced');
              const kcal = items.reduce((a, r) => a + (r.kind === 'extra' ? r.entry.kcal : r.state === 'replaced' ? 0 : kcalOf(r.meal)), 0);
              return (
                <View key={slot ?? 'altele'} style={{ gap: 8 }}>
                  <SlotHead slot={slot} kcal={kcal} />
                  {items.map((r) => r.kind === 'plan'
                    ? r.state === 'replaced' ? null
                      : <MealCard key={`p${r.meal.slot}`} row={r} next={r === next} mainId={main.id} plan={plan!}
                          cooking={cookToday.some((c) => c.id === r.meal.sessionId)} onCheck={() => check(r)} onOpen={() => setOpen({ plan: plan!, meal: r.meal })} />
                    : <ExtraCard key={r.entry.id} entry={r.entry} onRemove={() => { removeFood(r.entry.id); tick(); }} />)}
                  {replaced && plan && (
                    <Pressable onPress={() => setOpen({ plan, meal: replaced.meal })} hitSlop={6}>
                      <T v="small" style={{ paddingHorizontal: 4 }}>În loc de {RECIPE[replaced.meal.recipeId]?.name.toLowerCase()}</T>
                    </Pressable>
                  )}
                </View>
              );
            })}
            {(isToday || desserts.length > 0) && (
              <View style={{ gap: 8 }}>
                <SlotHead desert kcal={desserts.reduce((a, f) => a + f.kcal, 0)} />
                {desserts.map((e) => <ExtraCard key={e.id} entry={e} onRemove={() => { removeFood(e.id); tick(); }} />)}
                <Pressable onPress={() => router.push({ pathname: '/adauga', params: isToday ? { slot: 'desert' } : { slot: 'desert', date: sel } })} accessibilityRole="button"
                  style={({ pressed }) => ({ borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.border, borderRadius: 16, padding: 12, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
                  <T v="small">{desserts.length ? '+ Încă un desert' : '+ Ai mâncat ceva dulce? Adaugă aici'}</T>
                </Pressable>
              </View>
            )}
          </View>
        )}

        <DayNumbers main={main} log={log} spent={spentWeek} budget={settings.budgetRon} onBudget={() => router.push('/cheltuieli')}
          expiring={isToday && pantryOn && expiring.length > 0 ? `${expiring.slice(0, 3).map((p) => ING[p.ingId]?.name.toLowerCase()).join(', ')}${expiring.length > 3 ? ' și altele' : ''}` : undefined}
          onPantry={() => router.push({ pathname: '/lista', params: { tab: 'camara' } })} />
        <WeekStrip log={myLog} target={tg.kcal} sel={sel} today={today} onPick={setSel} />
        <WeightSection main={main} />
        <LineRow title="Date personale și obiectiv" value={`${main.heightCm} cm, ${tg.age} ani`} onPress={() => router.push({ pathname: '/membru/[id]', params: { id: main.id } })} last />
      </ScrollView>

      {toast && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: 12 + Math.max(0, insets.bottom - 30) }}>
          <Toast text={toast.text} onUndo={toast.undo ? () => { toast.undo!(); tick(); setToast(null); } : undefined} />
        </View>
      )}

      <MealSheet open={open} mainId={main.id} onClose={() => setOpen(null)} onSay={(x) => say(x)} />
    </SafeAreaView>
  );
}


/** săptămâna ca șapte semicercuri mici: atingi o zi și o vezi sus, cu mesele ei */
function WeekStrip({ log, target, sel, today, onPick }: { log: FoodLogEntry[]; target: number; sel: string; today: string; onPick: (iso: string) => void }) {
  const t = useTheme();
  const monday = addDays(fromISO(sel), -weekdayMon(fromISO(sel)));
  const week = Array.from({ length: 7 }, (_, i) => {
    const iso = toISO(addDays(monday, i));
    return { iso, kcal: log.filter((f) => f.dateISO === iso).reduce((a, f) => a + f.kcal, 0) };
  });
  const past = week.filter((w) => w.iso < today && w.kcal > 0);
  const avg = past.length ? Math.round(past.reduce((a, w) => a + w.kcal, 0) / past.length) : 0;
  const overDays = past.filter((w) => w.kcal > target * 1.05).length;
  return (
    <View style={{ gap: 10 }}>
      <T v="h3">Săptămâna</T>
      <Row style={{ backgroundColor: t.card, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.border, paddingVertical: 12, paddingHorizontal: 6, justifyContent: 'space-between' }}>
        {week.map((w, i) => {
          const future = w.iso > today;
          const over = w.kcal > target * 1.05;
          const on = w.iso === sel;
          return (
            <Pressable key={w.iso} disabled={future} onPress={() => { tick(); onPick(w.iso); }} accessibilityRole="button" accessibilityLabel={tr(`${DAY_NAMES[i]}, ${Math.round(w.kcal)} kcal`)}
              style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 44 }}>
              <MiniArc value={w.kcal} max={target} size={40} stroke={5} color={over ? t.warn : on ? t.primary : t.arcMid} dashed={future} />
              <T style={{ fontSize: 13, fontFamily: on ? DISPLAY_X : undefined }} color={on ? t.primary : t.muted}>{DAY_SHORT[i].slice(0, 1)}</T>
              <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: on ? t.primary : 'transparent' }} />
            </Pressable>
          );
        })}
      </Row>
      {past.length > 0 && (
        <T v="small">În medie {avg.toLocaleString('ro-RO')} kcal pe zi.{overDays ? ` Peste țintă ${overDays === 1 ? 'într-o zi' : `în ${overDays} zile`}.` : ' Nicio zi peste țintă.'}</T>
      )}
    </View>
  );
}

const SLOT_ICON: Record<string, React.ComponentProps<typeof Icon>['name']> = {
  mic_dejun: 'cafe-outline', gustare1: 'nutrition-outline', gustare2: 'nutrition-outline', pranz: 'restaurant-outline', cina: 'moon-outline', desert: 'ice-cream-outline', altele: 'fast-food-outline',
};

/** rândurile zilei strânse pe mese, în ordinea zilei (ce n-are masă la final) */
function groupRows(rows: DayRow[]): { slot?: Slot; items: DayRow[] }[] {
  const out: { slot?: Slot; items: DayRow[] }[] = [];
  for (const r of rows) {
    const slot = r.kind === 'plan' ? r.meal.slot : r.slot;
    const g = out.find((x) => x.slot === slot);
    if (g) g.items.push(r); else out.push({ slot, items: [r] });
  }
  return out;
}

/** titlul unei mese: iconiță și culoare, o linie subțire și caloriile */
function SlotHead({ slot, desert, kcal }: { slot?: Slot; desert?: boolean; kcal: number }) {
  const t = useTheme();
  const key = desert ? 'desert' : slot ?? 'altele';
  const c = t.text;
  const label = desert ? 'Desert' : slot ? mealLabel(slot) : 'Altele';
  return (
    <Row gap={8} style={{ marginTop: 12 }}>
      <Icon name={SLOT_ICON[key]} size={17} color={t.muted} />
      <T style={{ fontFamily: DISPLAY_X, fontSize: 15 }} color={c}>{label}</T>
      <View style={{ flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: t.border }} />
      {kcal > 0 && <T v="small" style={{ fontVariant: ['tabular-nums'] }}>{Math.round(kcal).toLocaleString('ro-RO')} kcal</T>}
    </Row>
  );
}

/** ziua în cifre: fibre, sare, zaharuri, bugetul săptămânii; dedesubt ținta (cu „de unde vine”, la atingere) */
function DayNumbers({ main, log, spent, budget, onBudget, expiring, onPantry }: {
  main: Member; log: FoodLogEntry[]; spent: number; budget: number; onBudget: () => void; expiring?: string; onPantry: () => void;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const tg = computeTargets(main);
  const sum = log.reduce((a, f) => ({ kcal: a.kcal + f.kcal, fib: a.fib + (f.fib ?? 0), sug: a.sug + (f.sug ?? 0), salt: a.salt + (f.salt ?? 0) }), { kcal: 0, fib: 0, sug: 0, salt: 0 });
  const sport = main.job ? Math.min(Math.round(exerciseKcal(main)), Math.max(0, tg.tdee - tg.bmr)) : 0;
  const move = tg.tdee - tg.bmr - sport;
  const diff = tg.kcal - tg.tdee;
  const hair = StyleSheet.hairlineWidth * 2;
  const sugMax = Math.round(tg.kcal * 0.1 / 4);
  const cells: { label: string; value: string; f: number; color: string; onPress?: () => void }[] = [
    { label: 'Fibre', value: `${Math.round(sum.fib)} din ${tg.fiber} g`, f: sum.fib / (tg.fiber || 1), color: t.fiber },
    { label: 'Sare', value: `${nf(sum.salt)} din maximum ${tg.saltMax} g`, f: sum.salt / (tg.saltMax || 1), color: sum.salt > tg.saltMax ? t.danger : t.warn },
    { label: 'Zaharuri', value: `${Math.round(sum.sug)} din ${sugMax} g`, f: sum.sug / (sugMax || 1), color: sum.sug > sugMax ? t.danger : t.carbs },
    { label: 'Buget', value: `${fmtRon(spent)} din ${fmtRon(budget)}`, f: spent / (budget || 1), color: spent > budget ? t.danger : t.arcMid, onPress: onBudget },
  ];
  return (
    <View style={{ gap: 10 }}>
      <T v="h3" style={{ marginTop: 10 }}>Ziua în cifre</T>
      <View style={{ backgroundColor: t.card, borderRadius: 18, borderWidth: hair, borderColor: t.border, padding: 14, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 16 }}>
          {cells.map((c) => (
            <Pressable key={c.label} disabled={!c.onPress} onPress={c.onPress} style={{ width: '46%', gap: 4 }}>
              <T style={{ fontFamily: DISPLAY, fontSize: 15 }}>{c.label}</T>
              <T v="small">{c.value}</T>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: t.arcTrack, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(Math.min(1, c.f) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: c.color }} />
              </View>
            </Pressable>
          ))}
        </View>
        {expiring && (
          <Pressable onPress={onPantry} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.warnSoft, borderRadius: 12, padding: 10 }}>
            <Icon name="alert-circle-outline" size={18} color={t.warn} />
            <T v="small" color={t.text} style={{ flex: 1 }}>Se strică în curând: {expiring}.</T>
            <Icon name="chevron-forward" size={16} color={t.warn} />
          </Pressable>
        )}
        <Divider />
        <Pressable onPress={() => { tick(); setOpen(!open); }} accessibilityRole="button" aria-expanded={open} style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="small">Ținta ta: <T v="small" color={t.text} style={{ fontWeight: '700' }}>{tg.kcal.toLocaleString('ro-RO')} kcal</T>, arzi {tg.tdee.toLocaleString('ro-RO')}</T>
            <Row gap={4}>
              <T v="small">{open ? 'Mai puțin' : 'De unde vine'}</T>
              <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} color={t.muted} />
            </Row>
          </Row>
          {open && (
            <View style={{ gap: 8 }}>
              <Line label="Metabolism (corpul în repaus)" value={tg.bmr} />
              <Line label="Mișcarea de zi cu zi" value={move} />
              {sport > 0 && <Line label="Sport, în medie pe zi" value={sport} />}
              <Divider />
              <Line label="Arzi într-o zi" value={tg.tdee} bold />
              {diff !== 0 && <Line label={diff < 0 ? 'Deficit, ca să slăbești' : 'Surplus, ca să crești'} value={diff} sign />}
              <Line label="Ținta ta" value={tg.kcal} bold color={t.primary} />
              {diff < 0 && <T v="small">Un deficit de {Math.abs(diff)} kcal pe zi înseamnă cam {nf(Math.abs(diff) * 7 / 7700)} kg pe săptămână.</T>}
              <T v="small">Calculat pentru {main.sex === 'm' ? 'bărbat' : 'femeie'}, {tg.age} ani, {main.heightCm} cm, {nf(main.weightKg)} kg, cu formula {tg.method}.</T>
              {tg.warnings.map((w) => <T key={w} v="small" color={t.danger}>{w}</T>)}
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function Line({ label, value, bold, sign, color }: { label: string; value: number; bold?: boolean; sign?: boolean; color?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <T color={color} style={bold ? { fontFamily: DISPLAY } : undefined}>{label}</T>
      <T color={color} style={{ fontFamily: bold ? DISPLAY : undefined, fontVariant: ['tabular-nums'] }}>{sign && value > 0 ? '+' : ''}{value.toLocaleString('ro-RO')} kcal</T>
    </Row>
  );
}

/** cât ai strâns azi dintr-un macro: o bară subțire care se umple */
function MacroBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const t = useTheme();
  const f = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={{ flex: 1, maxWidth: 104, gap: 4 }}>
      <T v="small" numberOfLines={1}>{label}</T>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: t.arcTrack, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round(f * 100)}%`, height: 6, borderRadius: 3, backgroundColor: color }} />
      </View>
      <T v="small" style={{ fontVariant: ['tabular-nums'] }}><T v="small" color={t.text} style={{ fontWeight: '700' }}>{Math.round(value)}</T> / {Math.round(max)} g</T>
    </View>
  );
}

/** o masă din plan: poza, ce e, cât are, și cercul pe care îl bifezi */
function MealCard({ row, next, cooking, mainId, plan, onOpen, onCheck }: {
  row: Extract<DayRow, { kind: 'plan' }>; next: boolean; cooking: boolean; mainId: string; plan: WeekPlan; onOpen: () => void; onCheck: () => void;
}) {
  const t = useTheme();
  const r = RECIPE[row.meal.recipeId];
  const f = row.meal.shares.find((x) => x.memberId === mainId)?.factor ?? 1;
  const kcal = Math.round(mealMacros(row.meal, mainId).kcal);
  const sidesTxt = sidesLabel(row.meal);
  const leftover = plan.sessions.find((s) => s.id === row.meal.sessionId)?.day !== row.meal.day;
  const label = mealLabel(row.meal.slot);
  const status = row.state === 'done' ? `${label}, mâncată` : row.state === 'replaced' ? `${label}, ai mâncat altceva`
    : row.state === 'skipped' ? `${label}, n-ai mâncat-o` : next ? `${label}, urmează` : label;
  const extra = cooking ? '' : leftover ? (row.meal.frozen ? ', din congelator' : ', e deja gătită') : '';
  // ce se gătește azi: o etichetă mică pe masă (detaliile sunt în Săptămâna, la „De gătit azi”)
  const cookTag = cooking && r ? <CookTag min={r.prep} /> : null;
  const dim = row.state === 'replaced' || row.state === 'skipped';
  const done = row.state === 'done';
  const checkLabel = done ? 'Nu am mâncat-o' : 'Am mâncat-o';
  // masa care urmează: mare, cu poza întreagă și butonul la îndemână
  if (next && !done) {
    return (
      <Squish onPress={onOpen} style={{ backgroundColor: t.card, borderRadius: 22, borderWidth: 2, borderColor: t.primary, overflow: 'hidden' }}>
        {(r && hasPicture(r)) ? (
          <View>
            <FoodImage recipe={r} width="100%" height={150} radius={0} />
            <View style={{ position: 'absolute', left: 10, top: 10 }}><NextChip label={label} /></View>
          </View>
        ) : null}
        <View style={{ padding: 12, gap: 10 }}>
          <Row gap={12} style={{ alignItems: 'center' }}>
            {!(r && hasPicture(r)) && <FoodImage recipe={r} size={72} radius={36} />}
            <View style={{ flex: 1, gap: 2, alignItems: 'flex-start' }}>
              {!(r && hasPicture(r)) && <NextChip label={label} />}
              <T numberOfLines={2} style={{ fontFamily: DISPLAY, fontSize: 18 }}>{r?.name}</T>
              {sidesTxt ? <T v="small" numberOfLines={1} color={t.text}>{sidesTxt}</T> : null}
              <T v="small">{kcal.toLocaleString('ro-RO')} kcal{f !== 1 ? `, porția ×${nf(f)}` : ''}{extra}</T>
              {cookTag}
            </View>
          </Row>
          <EatButton onPress={onCheck} />
        </View>
      </Squish>
    );
  }
  return (
    <Squish onPress={onOpen} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: done ? t.accentSoft : t.card, borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth * 2, borderColor: done ? t.accentSoft : t.border, padding: 10, opacity: dim ? 0.55 : 1 }}>
      <FoodImage recipe={r} size={64} radius={32} />
      <View style={{ flex: 1, gap: 1 }}>
        {row.state !== 'todo' && <T v="small" color={done ? t.accent : t.muted} style={{ fontWeight: '600' }}>{status}</T>}
        <T numberOfLines={2} style={{ fontFamily: DISPLAY, fontSize: 16, textDecorationLine: dim ? 'line-through' : 'none' }}>{r?.name}</T>
        {sidesTxt ? <T v="small" numberOfLines={1} color={t.text}>{sidesTxt}</T> : null}
        <T v="small">{kcal.toLocaleString('ro-RO')} kcal{f !== 1 ? `, porția ×${nf(f)}` : ''}{extra}</T>
        {done ? null : cookTag}
      </View>
      <CheckDot done={done} active={next} onPress={onCheck} label={checkLabel} />
    </Squish>
  );
}

function CookTag({ min }: { min: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, backgroundColor: t.primarySoft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 }}>
      <Icon name="flame" size={12} color={t.primary} />
      <T v="small" color={t.primary} style={{ fontSize: 12 }}>Gătești azi, {min} min</T>
    </View>
  );
}

function NextChip({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.primary, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Icon name="time-outline" size={13} color={t.onPrimary} />
      <T v="small" color={t.onPrimary} style={{ fontWeight: '700' }}>{label}, urmează</T>
    </View>
  );
}

/** butonul mare de pe masa care urmează */
function EatButton({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" aria-checked={false} accessibilityLabel={tr("Am mâncat-o")}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 23,
        backgroundColor: t.primary, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Icon name="checkmark-circle" size={22} color={t.onPrimary} />
      <T color={t.onPrimary} style={{ fontFamily: DISPLAY, fontSize: 16 }}>Am mâncat-o</T>
    </Pressable>
  );
}

function ExtraCard({ entry, onRemove }: { entry: FoodLogEntry; onRemove: () => void }) {
  const t = useTheme();
  const r = entry.ref?.startsWith('r:') ? RECIPE[entry.ref.slice(2)] : undefined;
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: t.card, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.border, padding: 10 }}>
      {r || genericId(entry.ref) ? <FoodImage recipe={r} food={genericId(entry.ref)} size={52} radius={26} /> : (
        <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: t.arcMid, alignItems: 'center', justifyContent: 'center' }}><Icon name="restaurant" color="#fff" /></View>
      )}
      <View style={{ flex: 1 }}>
        <T numberOfLines={1} style={{ fontFamily: DISPLAY, fontSize: 16 }}>{entry.label}</T>
        <T v="small">{entry.approx ? '≈ ' : ''}{Math.round(entry.kcal).toLocaleString('ro-RO')} kcal, {entry.extra ? 'pe lângă masa din plan' : 'adăugată de tine'}</T>
      </View>
      <Pressable accessibilityRole="button" onPress={onRemove} hitSlop={10} accessibilityLabel={tr("Șterge")} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="close" color={t.muted} size={20} />
      </Pressable>
    </View>
  );
}

/** cercul din dreapta mesei: „+” punctat (ca locurile de pe arc); atins, se face bifă verde cu un inel care se împrăștie */
function CheckDot({ done, active, onPress, label }: { done: boolean; active: boolean; onPress: () => void; label: string }) {
  const t = useTheme();
  const scale = useState(() => new Animated.Value(1))[0];
  const ring = useState(() => new Animated.Value(0))[0];
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (done) {
      scale.setValue(0.6); ring.setValue(0);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
        Animated.timing(ring, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    }
  }, [done]);
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="checkbox" aria-checked={done} accessibilityLabel={tr(label)}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: t.accent,
        opacity: ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.7, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }] }} />
      <Animated.View style={{ transform: [{ scale }], width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
        borderWidth: 2, borderStyle: done ? 'solid' : 'dashed', borderColor: done ? t.accent : active ? t.primary : t.muted, backgroundColor: done ? t.accent : 'transparent' }}>
        <Icon name={done ? 'checkmark' : 'add'} size={22} color={done ? '#fff' : active ? t.primary : t.muted} />
      </Animated.View>
    </Pressable>
  );
}

/** apăsare care se simte: cardul se strânge puțin sub deget */
function Squish({ onPress, style, children }: { onPress: () => void; style?: object; children: React.ReactNode }) {
  const s = useState(() => new Animated.Value(1))[0];
  const to = (v: number) => Animated.spring(s, { toValue: v, friction: 6, tension: 220, useNativeDriver: true }).start();
  return (
    <Pressable onPress={onPress} onPressIn={() => to(0.97)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}



