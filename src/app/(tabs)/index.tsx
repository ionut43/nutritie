import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ING } from '../../data/ingredients';
import { RECIPE } from '../../data/recipes';
import { addDays, DAY_NAMES, fromISO, toISO, weekdayMon } from '../../logic/dates';
import { computeTargets } from '../../logic/energy';
import { genericId } from '../../data/generic_photos';
import { foodFromRef, recipeOfEntry } from '../../logic/foods';
import { daysLeft } from '../../logic/pantry';
import { cookNext, mealKey, mealMacros, missingFor, sidesLabel, SLOT_ORDER } from '../../logic/planner';
import { fmtRon } from '../../logic/format';
import type { PlannedMeal, WeekPlan } from '../../logic/types';
import { eatenKey, ownedBy, planForDate, useActiveMember, useFeature, useStore } from '../../store/useStore';
import { success, tick } from '../../ui/haptics';
import { Btn, DISPLAY, Icon, Row, T, useTheme } from '../../ui/kit';
import { MealSheet } from '../../ui/MealSheet';
import { SLOT_SHORT, type TableAction, type TableDay, WeekTable } from '../../ui/MealTable';
import { RefitBanner } from '../../ui/RefitBanner';
import { LineRow } from '../../ui/table';
import { Toast } from '../../ui/Toast';
import { UpdateBanner } from '../../ui/UpdateBanner';
import { useToday } from '../../ui/useToday';

const stateIn = (plan: WeekPlan | undefined, who: string, m: PlannedMeal) => {
  const key = eatenKey(who, m.day, m.slot);
  return plan?.eaten.includes(key) ? 'done' : plan?.skipped?.includes(key) ? 'skipped' : 'todo';
};

/**
 * Săptămâna: masa pusă, câte o farfurie mică pentru fiecare masă a zilei; apeși una și se mărește, iar jos schimbi doar ziua. Dedesubt banii, caloriile tale,
 * ce ai mâncat, și ce ai de gătit (cu butoanele „Gătește” și „Am mâncat”).
 */
export default function Week() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { members, plans, foodLog, pantry, settings, lastRecapISO, toggleEaten, pendingMeals, confirmDay } = useStore();
  const main = useActiveMember();
  const pantryOn = useFeature('camara');
  const owner = members.find((m) => m.isMain)?.id;
  const today = useToday();
  const [open, setOpen] = useState<{ plan: WeekPlan; meal: PlannedMeal } | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (text: string, undo?: () => void) => {
    setToast({ text, undo });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 4000);
  };
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const iso = toISO(addDays(fromISO(today), i));
    const f = planForDate(plans, iso);
    const meals = f ? f.plan.meals.filter((m) => m.day === f.day && (!main || m.shares.some((x) => x.memberId === main.id)))
      .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)) : [];
    return { iso, plan: f?.plan, day: f?.day ?? -1, meals };
  }), [plans, today, main]);
  // masa primește doar ce se vede pe ea; ziua aleasă o ține ea, ca pagina asta să nu se refacă la fiecare zi
  const table = useMemo<TableDay[]>(() => days.map((d) => ({
    id: d.iso, hasPlan: !!d.plan,
    meals: main ? d.meals.map((m) => {
      const state = stateIn(d.plan, main.id, m);
      // ce ai scris că ai mâncat la masa asta, în locul ei (nu pe lângă ea și nu desert)
      const ate = state === 'done' ? [] : foodLog
        .filter((f) => f.dateISO === d.iso && f.slot === m.slot && !f.mealKey && !f.extra && !f.desert && ownedBy(main.id, owner, f.memberId))
        .map((f) => ({ id: f.id, label: f.label, recipe: recipeOfEntry(f, plans), food: genericId(f.ref), ingId: f.ref ? foodFromRef(f.ref)?.ingId : undefined }));
      return {
        meal: m, state, ate: ate.length ? ate : undefined,
        sub: ate.length ? 'Ai mâncat altceva. În plan era:'
          : [SLOT_SHORT[m.slot], `${RECIPE[m.recipeId]?.prep ?? 0} min`, `${Math.round(mealMacros(m, main.id).kcal)} kcal`, sidesLabel(m)].filter(Boolean).join(', '),
      };
    }) : [],
  })), [days, main, foodLog, plans, owner]);
  const ref = useRef<{ actions: (id: string, m: PlannedMeal) => TableAction[]; more: (id: string, m: PlannedMeal) => void }>({ actions: () => [], more: () => {} });
  const getActions = useCallback((id: string, m: PlannedMeal) => ref.current.actions(id, m), []);
  const more = useCallback((id: string, m: PlannedMeal) => ref.current.more(id, m), []);
  const settingsPage = useCallback(() => router.push('/profil'), [router]);
  const planPage = useCallback(() => router.push('/bucatarii'), [router]);
  if (!main) return null;

  const log = foodLog.filter((f) => f.dateISO === today && ownedBy(main.id, owner, f.memberId));
  const next = days[0].meals.find((m) => stateIn(days[0].plan, main.id, m) === 'todo');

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

  const eat = (plan: WeekPlan, m: PlannedMeal) => {
    const name = RECIPE[m.recipeId]?.name ?? 'Masa';
    toggleEaten(plan.id, m.day, m.slot);
    success();
    say(`Notat: ${name.toLowerCase()}.`, () => toggleEaten(plan.id, m.day, m.slot, true));
  };
  const goCook = (s: { id: string; recipeId: string; portions: number }) =>
    router.push({ pathname: '/gatit/[id]', params: { id: s.recipeId, portions: String(s.portions), planId: active?.id ?? '', sessionId: s.id } });

  const top = Math.max(insets.top, 14) + 8;
  // ce poți face cu masa mărită; restul (cine mănâncă, lacătul, altceva, nu-mi place) e la „…”
  const actionsFor = (id: string, m: PlannedMeal): TableAction[] => {
    const cur = days.find((d) => d.iso === id);
    const plan = cur?.plan;
    if (!cur || !plan) return [];
    const isToday = id === today;
    const s = plan.sessions.find((x) => x.id === m.sessionId);
    const state = stateIn(plan, main.id, m);
    const toCook = !!s && !s.done && !s.nocook && s.day <= cur.day && isToday;
    const recipe: TableAction = { label: 'Rețeta', run: () => router.push({ pathname: '/reteta/[id]', params: { id: m.recipeId, portions: String(s?.portions ?? 1) } }) };
    const swap: TableAction = { label: 'Schimbă', run: () => router.push({ pathname: '/schimba', params: { planId: plan.id, key: mealKey(m.day, m.slot) } }) };
    if (!isToday) return [{ ...recipe, main: true }, swap];
    if (state === 'done') return [{ label: 'N-am mâncat-o', run: () => toggleEaten(plan.id, m.day, m.slot, true), close: true }, recipe];
    const ate: TableAction = { label: 'Am mâncat-o', run: () => eat(plan, m), close: true };
    return toCook ? [{ label: 'Gătește', main: true, run: () => goCook(s!) }, ate, swap] : [{ ...ate, main: true }, recipe, swap];
  };

  ref.current = { actions: actionsFor, more: (id, m) => { const plan = days.find((d) => d.iso === id)?.plan; if (plan) setOpen({ plan, meal: m }); } };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <WeekTable days={table} today={today} top={top} actions={getActions} onMore={more} onSettings={settingsPage} onPlan={planPage} />

        <View style={{ paddingHorizontal: 24, paddingTop: 20 }}>
          <UpdateBanner />
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 12 }}>
            <Figure value={active ? fmtRon(active.cost) : fmtRon(settings.budgetRon)} sub={active ? `din ${fmtRon(active.budget)} pe plan` : 'bugetul pe săptămână'}
              onPress={() => router.push(active ? { pathname: '/lista', params: { tab: 'lista' } } : '/setari')} />
            {main.portion ? <Figure right value="Caloriile tale" sub="completează, un minut" onPress={() => router.push('/tu')} />
              : <Figure right value={`${Math.abs(left).toLocaleString('ro-RO')} kcal`} sub={left >= 0 ? 'ți-au rămas azi' : 'peste ținta de azi'} onPress={() => router.push('/tu')} />}
          </Row>
          <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10, gap: 8 }}>
            {cook && (
              <Pressable onPress={() => router.push('/saptamana')} accessibilityRole="button" style={({ pressed }) => ({ gap: 2, opacity: pressed ? 0.6 : 1 })}>
                <T v="h3" numberOfLines={1}>{cook.sessions.map((s) => RECIPE[s.recipeId]?.name.replace(/\s*\([^)]*\)/g, '')).filter(Boolean).slice(0, 2).join(', ') + (cook.sessions.length > 2 ? '…' : '')}</T>
                <Row gap={10}>
                <T v="small">{cook.inDays === 0 ? `De gătit azi${cook.sessions.length > 1 ? `, ${cook.sessions.length} feluri` : ''}` : `Gătești ${cook.inDays === 1 ? 'mâine' : DAY_NAMES[weekdayMon(addDays(fromISO(today), cook.inDays))].toLowerCase()}`}</T>
                <T v="small" color={missing.length ? t.primary : t.muted} style={{ fontWeight: '700' }}>{missing.length === 0 ? 'Ai tot' : missing.length === 1 ? 'Lipsește 1' : `Lipsesc ${missing.length}`}</T>
                </Row>
              </Pressable>
            )}
            <Row gap={10}>
              {cook?.inDays === 0 && <Btn title="Gătește" style={{ flex: 1 }} onPress={() => goCook(cook.sessions[0])} />}
              <Btn title="Am mâncat" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/adauga')} />
            </Row>
            {active && (
              <Pressable onPress={() => router.push('/saptamana')} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 36, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                <Row gap={4}><T v="small" style={{ fontSize: 15 }}>Toată săptămâna</T><Icon name="chevron-forward" size={14} color={t.muted} /></Row>
              </Pressable>
            )}
          </View>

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
          {expiring.length > 0 && <LineRow title="Se strică în curând" sub={`${expiring.slice(0, 3).map((p) => ING[p.ingId]?.name.toLowerCase()).join(', ')}${expiring.length > 3 ? ' și altele' : ''}`} onPress={() => router.push({ pathname: '/lista', params: { tab: 'camara' } })} />}
          {needNext && <LineRow title="Fă planul pentru săptămâna viitoare" onPress={() => router.push({ pathname: '/bucatarii', params: { start: nextMonday } })} />}
          {showRecap && <LineRow title="Săptămâna trecută, pe scurt" onPress={() => router.push('/recap')} />}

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
