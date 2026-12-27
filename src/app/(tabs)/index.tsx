import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ING } from '../../data/ingredients';
import { RECIPE } from '../../data/recipes';
import { addDays, DAY_NAMES, DAY_SHORT, fmtDate, fromISO, todayISO, toISO, weekdayMon } from '../../logic/dates';
import { computeTargets } from '../../logic/energy';
import { daysLeft } from '../../logic/pantry';
import { cookNext, mealKey, mealMacros, missingFor, sidesLabel, SLOT_ORDER } from '../../logic/planner';
import { fmtRon } from '../../logic/format';
import type { PlannedMeal, WeekPlan } from '../../logic/types';
import { eatenKey, ownedBy, planForDate, useActiveMember, useFeature, useStore } from '../../store/useStore';
import { MealsPerDay } from '../../ui/forms';
import { success, tick } from '../../ui/haptics';
import { Btn, DISPLAY, Icon, Row, T, useTheme } from '../../ui/kit';
import { MealSheet } from '../../ui/MealSheet';
import { MealTable, Paper, SLOT_SHORT, type TableAction } from '../../ui/MealTable';
import { RefitBanner } from '../../ui/RefitBanner';
import { Cloth, Dish, LineRow } from '../../ui/table';
import { Toast } from '../../ui/Toast';
import { UpdateBanner } from '../../ui/UpdateBanner';

/**
 * Săptămâna: masa pusă, câte o farfurie mică pentru fiecare masă a zilei; apeși una și se mărește, iar jos schimbi doar ziua. Dedesubt banii, caloriile tale,
 * ce ai mâncat, ce mai ai de gătit (și ce ingrediente lipsesc) și zilele care urmează.
 */
export default function Week() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { members, plans, foodLog, pantry, settings, lastRecapISO, toggleEaten, setMealSlots, pendingMeals, confirmDay } = useStore();
  const main = useActiveMember();
  const pantryOn = useFeature('camara');
  const owner = members.find((m) => m.isMain)?.id;
  const today = todayISO();
  const [sel, setSel] = useState(today);
  const [open, setOpen] = useState<{ plan: WeekPlan; meal: PlannedMeal } | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (text: string, undo?: () => void) => {
    setToast({ text, undo });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 4000);
  };
  // aplicația rămasă deschisă peste noapte: pagina trece singură pe ziua nouă
  const [seenDay, setSeenDay] = useState(today);
  useEffect(() => { if (seenDay !== today) { setSeenDay(today); setSel(today); } }, [today, seenDay]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const iso = toISO(addDays(fromISO(today), i));
    const f = planForDate(plans, iso);
    const meals = f ? f.plan.meals.filter((m) => m.day === f.day && (!main || m.shares.some((x) => x.memberId === main.id)))
      .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)) : [];
    return { iso, plan: f?.plan, day: f?.day ?? -1, meals };
  }), [plans, today, main]);
  if (!main) return null;

  const cur = days.find((d) => d.iso === sel) ?? days[0];
  const isToday = cur.iso === today;
  const { plan, meals } = cur;
  const log = foodLog.filter((f) => f.dateISO === today && ownedBy(main.id, owner, f.memberId));
  const stateOf = (m: PlannedMeal) => (plan?.eaten.includes(eatenKey(main.id, m.day, m.slot)) ? 'done' : plan?.skipped?.includes(eatenKey(main.id, m.day, m.slot)) ? 'skipped' : 'todo');
  const next = isToday ? meals.find((m) => stateOf(m) === 'todo') : undefined;

  const target = computeTargets(main).kcal;
  const left = Math.round(target - log.reduce((a, f) => a + f.kcal, 0));
  const active = days[0].plan;
  const cook = active ? cookNext(active, days[0].day, next?.sessionId) : null;
  const missing = active && cook ? missingFor(active, cook.sessions) : [];

  const monday = toISO(addDays(fromISO(today), -weekdayMon(new Date())));
  const nextMonday = toISO(addDays(fromISO(monday), 7));
  const needNext = !!active && weekdayMon(new Date()) >= 3 && !planForDate(plans, nextMonday);
  const showRecap = weekdayMon(new Date()) <= 2 && lastRecapISO !== monday && foodLog.some((f) => f.dateISO < monday);
  const yesterday = toISO(addDays(fromISO(today), -1));
  const pendingY = pendingMeals(yesterday);
  const expiring = pantryOn ? pantry.filter((p) => daysLeft(p, today) <= 2 && !ING[p.ingId]?.staple) : [];

  const eat = (m: PlannedMeal) => {
    if (!plan) return;
    const name = RECIPE[m.recipeId]?.name ?? 'Masa';
    toggleEaten(plan.id, m.day, m.slot);
    success();
    say(`Notat: ${name.toLowerCase()}.`, () => toggleEaten(plan.id, m.day, m.slot, true));
  };
  const goCook = (s: { id: string; recipeId: string; portions: number }) =>
    router.push({ pathname: '/gatit/[id]', params: { id: s.recipeId, portions: String(s.portions), planId: active?.id ?? '', sessionId: s.id } });

  const dayWord = isToday ? 'Azi' : cur.iso === days[1].iso ? 'Mâine' : DAY_NAMES[weekdayMon(fromISO(cur.iso))];
  const top = Math.max(insets.top, 14) + 8;
  const win = useWindowDimensions();
  // ce poți face cu masa mărită; restul (cine mănâncă, lacătul, altceva, nu-mi place) e la „…”
  const actionsFor = (m: PlannedMeal): TableAction[] => {
    if (!plan) return [];
    const s = plan.sessions.find((x) => x.id === m.sessionId);
    const state = stateOf(m);
    const toCook = !!s && !s.done && !s.nocook && s.day <= cur.day && isToday;
    const recipe: TableAction = { label: 'Rețeta', run: () => router.push({ pathname: '/reteta/[id]', params: { id: m.recipeId, portions: String(s?.portions ?? 1) } }) };
    const swap: TableAction = { label: 'Schimbă', run: () => router.push({ pathname: '/schimba', params: { planId: plan.id, key: mealKey(m.day, m.slot) } }) };
    if (!isToday) return [{ ...recipe, main: true }, swap];
    if (state === 'done') return [{ label: 'N-am mâncat-o', run: () => toggleEaten(plan.id, m.day, m.slot, true), close: true }, recipe];
    const ate: TableAction = { label: 'Am mâncat-o', run: () => eat(m), close: true };
    return toCook ? [{ label: 'Gătește', main: true, run: () => goCook(s!) }, ate, swap] : [{ ...ate, main: true }, recipe, swap];
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <Cloth style={{ paddingTop: top, paddingBottom: 16, gap: 10 }}>
          <Row gap={12} style={{ justifyContent: 'space-between', paddingHorizontal: 16 }}>
            <Paper style={{ paddingHorizontal: 14, paddingVertical: 7, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <T style={{ fontFamily: DISPLAY, fontSize: 21, lineHeight: 27 }}>{dayWord}</T>
              <T style={{ fontSize: 14 }} color={t.muted}>{fmtDate(fromISO(cur.iso))}</T>
            </Paper>
            <Pressable onPress={() => router.push('/profil')} accessibilityRole="button" accessibilityLabel="Setări"
              style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
              <Icon name="options-outline" size={24} />
            </Pressable>
          </Row>

          {plan && meals.length > 0 ? (
            <MealTable dayKey={{ id: cur.iso, order: days.indexOf(cur) }} actions={actionsFor} onMore={(m) => setOpen({ plan, meal: m })}
              meals={meals.map((m) => ({ meal: m, state: stateOf(m), sub: [SLOT_SHORT[m.slot], `${RECIPE[m.recipeId]?.prep ?? 0} min`, `${Math.round(mealMacros(m, main.id).kcal)} kcal`, sidesLabel(m)].filter(Boolean).join(', ') }))} />
          ) : (
            <View style={{ alignItems: 'center', gap: 16, paddingVertical: 14 }}>
              <Dish size={Math.min(230, win.width * 0.6)} />
              <Paper style={{ paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center', gap: 10 }}>
                <T style={{ fontFamily: DISPLAY, fontSize: 20 }}>{plan ? 'Nu mănânci acasă' : isToday ? 'Masa e goală' : 'Nimic în plan'}</T>
                {!plan && <Btn title="Fă planul săptămânii" onPress={() => router.push('/bucatarii')} />}
              </Paper>
            </View>
          )}

          <Paper style={{ marginHorizontal: 14, marginTop: 4, padding: 5, flexDirection: 'row' }}>
            {days.map((d) => {
              const on = d.iso === cur.iso;
              return (
                <Pressable key={d.iso} onPress={() => { tick(); setSel(d.iso); }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${DAY_NAMES[weekdayMon(fromISO(d.iso))]}, ${fmtDate(fromISO(d.iso))}`}
                  style={{ flex: 1, height: 52, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : 'transparent' }}>
                  <T style={{ fontFamily: DISPLAY, fontSize: 16, lineHeight: 20 }} color={on ? t.onPrimary : t.text}>{d.iso === today ? 'Azi' : DAY_SHORT[weekdayMon(fromISO(d.iso))]}</T>
                  <T v="small" style={{ fontSize: 13, lineHeight: 16 }} color={on ? t.onPrimary : t.muted}>{fromISO(d.iso).getDate()}</T>
                </Pressable>
              );
            })}
          </Paper>
        </Cloth>

        <View style={{ paddingHorizontal: 24, paddingTop: 20 }}>
          <UpdateBanner />
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 12 }}>
            <Figure value={active ? fmtRon(active.cost) : fmtRon(settings.budgetRon)} sub={active ? `din ${fmtRon(active.budget)} pe plan` : 'bugetul pe săptămână'}
              onPress={() => router.push(active ? { pathname: '/lista', params: { tab: 'lista' } } : '/setari')} />
            <Figure right value={`${Math.abs(left).toLocaleString('ro-RO')} kcal`} sub={left >= 0 ? 'ți-au rămas azi' : 'peste ținta de azi'} onPress={() => router.push('/tu')} />
          </Row>
          <View style={{ height: 1, backgroundColor: t.border }} />
          <LineRow title="Ce ai mâncat?" sub="poză, cod de bare sau scris"
            right={<Btn title="Adaugă" variant="outline" small onPress={() => router.push('/adauga')} />} />
          {cook && (
            <LineRow title={cook.sessions.map((s) => RECIPE[s.recipeId]?.name.replace(/\s*\([^)]*\)/g, '')).filter(Boolean).slice(0, 2).join(', ') + (cook.sessions.length > 2 ? '…' : '')}
              sub={cook.inDays === 0 ? `De gătit azi${cook.sessions.length > 1 ? `, ${cook.sessions.length} feluri` : ''}` : `Gătești ${cook.inDays === 1 ? 'mâine' : DAY_NAMES[weekdayMon(addDays(fromISO(today), cook.inDays))].toLowerCase()}`}
              value={missing.length === 0 ? 'Ai tot' : missing.length === 1 ? 'Lipsește 1' : `Lipsesc ${missing.length}`} valueColor={missing.length ? t.primary : t.muted}
              onPress={() => router.push('/saptamana')} />
          )}
          {active && <LineRow title="Toată săptămâna" value="mese, gătit, plan nou" onPress={() => router.push('/saptamana')} />}

          <View style={{ gap: 12, paddingTop: 4 }}>
            <RefitBanner />
          </View>
          {pendingY.length > 0 && (
            <View style={{ gap: 8, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.border }}>
              <T v="h3">Ieri: ai mâncat ce era în plan?</T>
              <T v="small">{pendingY.map((m) => RECIPE[m.recipeId]?.name.toLowerCase()).filter(Boolean).join(', ')}</T>
              <Row wrap gap={8}>
                <Btn small title="Da, tot" onPress={() => { confirmDay(yesterday, 'all'); success(); say('Am notat ziua de ieri.'); }} />
                {pendingY.length > 1 && <Btn small variant="outline" title="Doar prima masă" onPress={() => { confirmDay(yesterday, 'first'); success(); say('Am notat prima masă de ieri.'); }} />}
                <Btn small variant="outline" title="Altceva" onPress={() => { confirmDay(yesterday, 'none'); router.push({ pathname: '/adauga', params: { date: yesterday } }); }} />
              </Row>
            </View>
          )}
          {!settings.slotsAsked && (
            <View style={{ gap: 8, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.border }}>
              <T v="h3">Câte mese mănânci pe zi?</T>
              <MealsPerDay value={settings.slots} onChange={(slots) => { setMealSlots(slots); success(); say(`Gata: ${slots.length} ${slots.length === 1 ? 'masă' : 'mese'} pe zi, în ținta ta de calorii.`); }} />
            </View>
          )}
          {expiring.length > 0 && <LineRow title="Se strică în curând" sub={`${expiring.slice(0, 3).map((p) => ING[p.ingId]?.name.toLowerCase()).join(', ')}${expiring.length > 3 ? ' și altele' : ''}`} onPress={() => router.push({ pathname: '/lista', params: { tab: 'camara' } })} />}
          {needNext && <LineRow title="Fă planul pentru săptămâna viitoare" onPress={() => router.push({ pathname: '/bucatarii', params: { start: nextMonday } })} />}
          {showRecap && <LineRow title="Săptămâna trecută, pe scurt" onPress={() => router.push('/recap')} />}
          {!Object.keys(main.taste ?? {}).length && <LineRow title="Ce-ți place? Un minut" sub="Spui „Da”, „Rar” sau „Nu” la câteva feluri" onPress={() => router.push('/gusturi')} last />}
        </View>
      </ScrollView>

      {toast && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: 10 }}>
          <Toast text={toast.text} onUndo={toast.undo ? () => { toast.undo!(); tick(); setToast(null); } : undefined} />
        </View>
      )}
      <MealSheet open={open} mainId={main.id} onClose={() => setOpen(null)} onSay={(x) => say(x)} />
    </View>
  );
}

function Figure({ value, sub, right, onPress }: { value: string; sub: string; right?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ alignItems: right ? 'flex-end' : 'flex-start', opacity: pressed ? 0.6 : 1 })}>
      <T style={{ fontFamily: DISPLAY, fontSize: 27, lineHeight: 32 }}>{value}</T>
      <Row gap={3}>
        <T v="small" style={{ fontSize: 15 }}>{sub}</T>
        <Icon name="chevron-forward" size={13} color={t.muted} />
      </Row>
    </Pressable>
  );
}
