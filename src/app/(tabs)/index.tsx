import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ING } from '../../data/ingredients';
import { RECIPE } from '../../data/recipes';
import { addDays, DAY_NAMES, DAY_SHORT, fromISO, todayISO, toISO, weekdayMon } from '../../logic/dates';
import { computeTargets } from '../../logic/energy';
import { daysLeft } from '../../logic/pantry';
import { cookNext, MAIN_SLOTS, missingFor, sidesLabel, SLOT_ORDER } from '../../logic/planner';
import { fmtRon } from '../../logic/format';
import type { PlannedMeal, Slot, WeekPlan } from '../../logic/types';
import { eatenKey, ownedBy, planForDate, useActiveMember, useFeature, useStore } from '../../store/useStore';
import { MealsPerDay } from '../../ui/forms';
import { success, tick } from '../../ui/haptics';
import { Btn, DISPLAY, Icon, Row, T, useTheme } from '../../ui/kit';
import { MealSheet } from '../../ui/MealSheet';
import { RefitBanner } from '../../ui/RefitBanner';
import { Cloth, Dish, DishDot, LineRow } from '../../ui/table';
import { Toast } from '../../ui/Toast';
import { UpdateBanner } from '../../ui/UpdateBanner';

const SLOT_SHORT: Record<Slot, string> = { mic_dejun: 'Mic dejun', gustare1: 'Gustare', pranz: 'Prânz', gustare2: 'Gustare', cina: 'Cină' };

/**
 * Săptămâna: masa pusă, cu mâncarea de azi în farfurie; dedesubt banii, caloriile tale,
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
  const [slotSel, setSlotSel] = useState<Slot | null>(null);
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
  useEffect(() => { if (seenDay !== today) { setSeenDay(today); setSel(today); setSlotSel(null); } }, [today, seenDay]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const iso = toISO(addDays(fromISO(today), i));
    const f = planForDate(plans, iso);
    const meals = f ? f.plan.meals.filter((m) => m.day === f.day && (!main || m.shares.some((x) => x.memberId === main.id)))
      .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)) : [];
    const face = [...meals].reverse().find((m) => MAIN_SLOTS.includes(m.slot)) ?? meals[0];
    return { iso, plan: f?.plan, day: f?.day ?? -1, meals, face };
  }), [plans, today, main]);
  if (!main) return null;

  const cur = days.find((d) => d.iso === sel) ?? days[0];
  const isToday = cur.iso === today;
  const { plan, meals } = cur;
  const log = foodLog.filter((f) => f.dateISO === today && ownedBy(main.id, owner, f.memberId));
  const stateOf = (m: PlannedMeal) => (plan?.eaten.includes(eatenKey(main.id, m.day, m.slot)) ? 'done' : plan?.skipped?.includes(eatenKey(main.id, m.day, m.slot)) ? 'skipped' : 'todo');
  const next = isToday ? meals.find((m) => stateOf(m) === 'todo') : undefined;
  const meal = meals.find((m) => m.slot === slotSel) ?? next ?? cur.face;
  const recipe = meal ? RECIPE[meal.recipeId] : undefined;
  const session = meal && plan ? plan.sessions.find((s) => s.id === meal.sessionId) : undefined;
  const done = meal ? stateOf(meal) === 'done' : false;
  const toCook = !!session && !session.done && !session.nocook && session.day <= cur.day;

  const target = computeTargets(main).kcal;
  const left = Math.round(target - log.reduce((a, f) => a + f.kcal, 0));
  const active = days[0].plan;
  const cook = active ? cookNext(active, days[0].day, meal && isToday ? meal.sessionId : undefined) : null;
  const missing = active && cook ? missingFor(active, cook.sessions) : [];

  const monday = toISO(addDays(fromISO(today), -weekdayMon(new Date())));
  const nextMonday = toISO(addDays(fromISO(monday), 7));
  const needNext = !!active && weekdayMon(new Date()) >= 3 && !planForDate(plans, nextMonday);
  const showRecap = weekdayMon(new Date()) <= 2 && lastRecapISO !== monday && foodLog.some((f) => f.dateISO < monday);
  const yesterday = toISO(addDays(fromISO(today), -1));
  const pendingY = pendingMeals(yesterday);
  const expiring = pantryOn ? pantry.filter((p) => daysLeft(p, today) <= 2 && !ING[p.ingId]?.staple) : [];

  const eat = () => {
    if (!plan || !meal) return;
    const name = RECIPE[meal.recipeId]?.name ?? 'Masa';
    toggleEaten(plan.id, meal.day, meal.slot, done);
    if (done) { tick(); say(`Am scos ${name.toLowerCase()} din ce ai mâncat azi.`, () => toggleEaten(plan.id, meal.day, meal.slot)); }
    else { success(); setSlotSel(null); say(`Notat: ${name.toLowerCase()}.`, () => toggleEaten(plan.id, meal.day, meal.slot, true)); }
  };
  const goCook = (s: { id: string; recipeId: string; portions: number }) =>
    router.push({ pathname: '/gatit/[id]', params: { id: s.recipeId, portions: String(s.portions), planId: active?.id ?? '', sessionId: s.id } });
  const action = !plan ? { title: 'Fă planul săptămânii', go: () => router.push('/bucatarii') }
    : !meal ? { title: 'Vezi săptămâna', go: () => router.push('/saptamana') }
    : done && isToday ? { title: 'Mâncată', go: eat }
    : toCook && isToday ? { title: 'Gătește', go: () => goCook(session!) }
    : isToday ? { title: 'Am mâncat-o', go: eat }
    : { title: 'Vezi rețeta', go: () => router.push({ pathname: '/reteta/[id]', params: { id: meal.recipeId, portions: String(session?.portions ?? 1) } }) };

  const dayWord = isToday ? 'Azi' : cur.iso === days[1].iso ? 'Mâine' : DAY_NAMES[weekdayMon(fromISO(cur.iso))];
  const title = !plan ? (isToday ? 'Masa e goală' : 'Nimic în plan') : recipe ? recipe.name.replace(/\s*\([^)]*\)/g, '') : 'Nu mănânci acasă';
  const sides = meal ? sidesLabel(meal) : '';
  const top = Math.max(insets.top, 14) + 10;
  // farfuria se micșorează pe telefoanele scunde sau înguste, ca butonul și cifrele să rămână pe ecran
  const win = useWindowDimensions();
  const dish = Math.round(Math.max(170, Math.min(250, win.width * 0.62, win.height * 0.29)));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ zIndex: 1 }}>
          <Cloth style={{ paddingTop: top, paddingBottom: 38 }}>
            <Row gap={12} style={{ alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 20 }}>
              <View style={{ flex: 1, backgroundColor: t.card, borderWidth: 1, borderColor: 'rgba(20,20,40,0.16)', elevation: 3, borderRadius: 16, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 11 }}>
                <Row gap={14} wrap style={{ minHeight: 34 }}>
                  <T v="small" color={t.text} style={{ fontSize: 15 }}>{dayWord}</T>
                  {meals.length > 1 && meals.map((m) => (
                    <Pressable key={m.slot} hitSlop={{ top: 8, bottom: 6, left: 5, right: 5 }} onPress={() => { tick(); setSlotSel(m.slot); }} accessibilityRole="button" accessibilityState={{ selected: m === meal }}
                      style={{ borderBottomWidth: 2, borderBottomColor: m === meal ? t.primary : 'transparent' }}>
                      <T v="small" color={m === meal ? t.text : t.muted} style={{ fontSize: 15, fontWeight: m === meal ? '700' : '400' }}>{SLOT_SHORT[m.slot]}</T>
                    </Pressable>
                  ))}
                </Row>
                <T numberOfLines={2} style={{ fontFamily: DISPLAY, fontSize: 24, lineHeight: 28 }}>{title}</T>
                {sides ? <T v="small" numberOfLines={1}>{sides}</T> : null}
              </View>
              <Pressable onPress={() => router.push('/profil')} accessibilityRole="button" accessibilityLabel="Setări"
                style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                <Icon name="options-outline" size={24} />
              </Pressable>
            </Row>
            <Pressable onPress={() => (plan && meal ? setOpen({ plan, meal }) : action.go())} accessibilityRole="button" accessibilityLabel={recipe ? `${recipe.name}: ce poți face cu masa asta` : title}
              style={({ pressed }) => ({ alignSelf: 'center', marginTop: 14, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <Dish recipe={recipe} size={dish} />
              {done && isToday && (
                <View style={{ position: 'absolute', right: 8, top: 8, width: 48, height: 48, borderRadius: 24, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="checkmark" size={28} color={t.onPrimary} />
                </View>
              )}
            </Pressable>
          </Cloth>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: -27, alignItems: 'center' }}>
            <Pressable onPress={() => { tick(); action.go(); }} accessibilityRole="button"
              style={({ pressed }) => ({ minWidth: 160, height: 54, paddingHorizontal: 26, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: t.primary, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <T color={t.onPrimary} style={{ fontFamily: DISPLAY, fontSize: 20, lineHeight: 26 }}>{action.title}</T>
            </Pressable>
          </View>
        </View>

        <View style={{ paddingHorizontal: 24, paddingTop: 42 }}>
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
          {active && (
            <Row style={{ justifyContent: 'space-between', paddingTop: 14, alignItems: 'flex-start' }} gap={0}>
              {days.map((d) => {
                const on = d.iso === cur.iso;
                return (
                  <Pressable key={d.iso} onPress={() => { tick(); setSel(d.iso); setSlotSel(null); }} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ alignItems: 'center', gap: 4 }}>
                    {d.face ? <DishDot recipe={RECIPE[d.face.recipeId]} size={44} /> : <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.border }} />}
                    <View style={{ borderBottomWidth: 3, borderBottomColor: on ? t.primary : 'transparent', paddingBottom: 1 }}>
                      <T style={{ fontFamily: DISPLAY, fontSize: 14, lineHeight: 18 }}>{d.iso === today ? 'Azi' : DAY_SHORT[weekdayMon(fromISO(d.iso))]}</T>
                    </View>
                  </Pressable>
                );
              })}
            </Row>
          )}
          {active && <LineRow title="Toată săptămâna" value="mese, gătit, plan nou" onPress={() => router.push('/saptamana')} />}

          <View style={{ gap: 12, paddingTop: 4 }}>
            <UpdateBanner />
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
