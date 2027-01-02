import { Alert } from '../i18n/Text';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RECIPE } from '../data/recipes';
import { addDays, DAY_NAMES, fmtDate, fromISO, todayISO, toISO, weekdayMon } from '../logic/dates';
import { fastInfo } from '../logic/fasting';
import { fmtRon } from '../logic/format';
import { cookNext, mealLabel, missingFor, sidesLabel, SLOT_ORDER } from '../logic/planner';
import { STORE } from '../logic/stores';
import type { PlannedMeal, WeekHousehold, WeekPlan } from '../logic/types';
import { planForDate, useActiveMember, useStore } from '../store/useStore';
import { ToggleRow } from '../ui/forms';
import { Btn, Chip, DISPLAY, Icon, NumberField, Progress, Row, Segmented, T, useTheme } from '../ui/kit';
import { Dish, PageTitle } from '../ui/table';
import { MealSheet } from '../ui/MealSheet';
import { RefitBanner } from '../ui/RefitBanner';

/** Săptămâna: zilele una sub alta, cu pozele meselor. Fără tabele, fără cifre în plus. */
export default function WeekScreen() {
  const t = useTheme();
  const router = useRouter();
  const { plans } = useStore();
  const today = todayISO();
  const current = planForDate(plans, today)?.plan;
  const upcoming = Object.values(plans).filter((p) => p.startISO > today).sort((a, b) => a.startISO.localeCompare(b.startISO));
  const viewable = [current, ...upcoming].filter(Boolean) as WeekPlan[];
  const [viewId, setViewId] = useState<string | undefined>();
  const plan = viewable.find((p) => p.id === viewId) ?? viewable[0];
  const [newWeek, setNewWeek] = useState(false);
  // un plan nou (din bucătării, din glisare sau „Fă-l tu”): închid formularul și arăt planul nou
  const ids = Object.keys(plans).sort().join(',');
  const [seenIds, setSeenIds] = useState(ids);
  if (ids !== seenIds) {
    const fresh = Object.values(plans).filter((p) => !seenIds.split(',').includes(p.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    setSeenIds(ids);
    if (fresh) { setNewWeek(false); setViewId(fresh.id); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 14, paddingBottom: 40, gap: 20 }} showsVerticalScrollIndicator={false}>
        <RefitBanner />
        <PageTitle title="Săptămâna" sub={plan && !newWeek ? `${fmtDate(fromISO(plan.startISO))} – ${fmtDate(addDays(fromISO(plan.startISO), 6))}` : undefined} onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />

        {viewable.length > 1 && !newWeek && (
          <Segmented options={viewable.slice(0, 2).map((p, i) => ({ label: i === 0 && p === current ? 'Săptămâna asta' : `De la ${fmtDate(fromISO(p.startISO))}`, value: p.id }))}
            value={plan!.id} onChange={setViewId} />
        )}

        {(!plan || newWeek) && <NewWeek defaultStart={plan ? toISO(addDays(fromISO(plan.startISO), 7)) : today} onCancel={plan ? () => setNewWeek(false) : undefined} />}
        {plan && !newWeek && <WeekView plan={plan} onNew={() => setNewWeek(true)} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function NewWeek({ defaultStart, onCancel }: { defaultStart: string; onCancel?: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const { members, settings, plans, generate } = useStore();
  const today = todayISO();
  // cu un plan deja în curs, planul nou începe implicit de azi și îl înlocuiește; „de luni” rămâne o alegere la vedere
  const [start, setStart] = useState(onCancel ? today : defaultStart < today ? today : defaultStart);
  const lastHh = Object.values(plans).sort((a, b) => b.startISO.localeCompare(a.startISO))[0]?.household;
  const [ids, setIds] = useState<string[]>(lastHh?.memberIds.filter((id) => members.some((m) => m.id === id)) ?? members.map((m) => m.id));
  const [guests, setGuests] = useState(0);
  const [applyFasting, setApplyFasting] = useState(true);
  const [more, setMore] = useState(false);
  const startOpts = Array.from({ length: 10 }, (_, i) => toISO(addDays(fromISO(today), i)));
  const fastDays = useMemo(() => Array.from({ length: 7 }, (_, d) => fastInfo(addDays(fromISO(start), d), settings.fasting, settings.fishOnDispensation)).filter((f) => f.level !== 'none').length, [start, settings]);
  const hh: WeekHousehold = { memberIds: ids.length ? ids : members.map((m) => m.id), guests, applyFasting };

  return (
    <View style={{ gap: 16 }}>
      <T color={t.muted}>Alegi ce bucătării ai chef, iar eu pun mâncarea pe zile, în bugetul de {fmtRon(settings.budgetRon)}, și fac lista pentru {STORE[settings.mainStore ?? 'lidl'].name}.</T>
      {onCancel && defaultStart > today && (
        <View style={{ gap: 6 }}>
          <Segmented options={[{ label: 'De azi', value: today }, { label: `De ${DAY_NAMES[weekdayMon(fromISO(defaultStart))].toLowerCase()}, ${fmtDate(fromISO(defaultStart))}`, value: defaultStart }]}
            value={start === today ? today : defaultStart} onChange={setStart} />
          <T v="small">{start === today ? 'Planul de acum se înlocuiește de azi, iar lista de cumpărături se reface.' : 'Planul de acum rămâne până atunci; cel nou apare singur din prima lui zi.'}</T>
        </View>
      )}
      <Btn title="Alege bucătăriile" icon="restaurant" onPress={() => router.push({
        pathname: '/bucatarii', params: { start, ids: hh.memberIds.join(','), guests: String(guests), fast: applyFasting ? '1' : '0' },
      })} />
      <Btn title="Fă-l tu, fără întrebări" variant="secondary" onPress={() => { generate(start, hh, undefined, undefined, settings.lastWeekCuisines ? { cuisines: settings.lastWeekCuisines } : undefined); onCancel?.(); }} />
      <Pressable accessibilityRole="button" onPress={() => setMore(!more)} hitSlop={8}>
        <Row gap={6}>
          <Icon name={more ? 'chevron-up' : 'chevron-down'} color={t.muted} size={16} />
          <T v="small">Începe {start === today ? 'de azi' : `de ${DAY_NAMES[weekdayMon(fromISO(start))].toLowerCase()}`}{members.length > 1 ? `, pentru ${hh.memberIds.length} persoane` : ''}{guests ? ` și ${guests} musafiri` : ''}</T>
        </Row>
      </Pressable>
      {more && (
        <View style={{ gap: 14 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {startOpts.map((iso) => {
              const d = fromISO(iso);
              return <Chip key={iso} label={iso === today ? 'Azi' : `${DAY_NAMES[weekdayMon(d)].slice(0, 3)} ${d.getDate()}`} selected={iso === start} onPress={() => setStart(iso)} />;
            })}
          </ScrollView>
          {members.length > 1 && (
            <Row wrap>
              {members.map((m) => (
                <Chip key={m.id} label={m.name} selected={ids.includes(m.id)}
                  onPress={() => setIds((x) => (x.includes(m.id) ? (m.isMain && x.length === 1 ? x : x.filter((y) => y !== m.id)) : [...x, m.id]))} />
              ))}
            </Row>
          )}
          <NumberField label="Musafiri toată săptămâna" value={guests} onChange={setGuests} min={0} max={20} suffix="pers." />
          {settings.fasting !== 'niciunul' && (
            <ToggleRow title="Respectă postul" desc={fastDays ? `${fastDays} zile de post în perioada asta.` : 'Nicio zi de post în perioada asta.'} value={applyFasting} onChange={setApplyFasting} />
          )}
          <Pressable accessibilityRole="button" onPress={() => router.push('/setari')}><T v="small" color={t.primary} style={{ fontWeight: '700' }}>Zilele de gătit, mesele pe zi și bugetul se schimbă din Setări</T></Pressable>
        </View>
      )}
      {onCancel && <Btn title="Înapoi la săptămâna curentă" variant="ghost" small onPress={onCancel} />}
    </View>
  );
}

function WeekView({ plan, onNew }: { plan: WeekPlan; onNew: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const { generate, deletePlan, settings } = useStore();
  const main = useActiveMember();
  const [open, setOpen] = useState<PlannedMeal | null>(null);
  const [showWarn, setShowWarn] = useState(false);
  const store = plan.store ?? settings.mainStore ?? 'lidl';
  const start = fromISO(plan.startISO);
  const lockedList = (plan.locked ?? []).map((k) => {
    const [d, slot] = k.split('|');
    const m = plan.meals.find((x) => x.day === Number(d) && x.slot === slot);
    return m ? { day: m.day, slot: m.slot, recipeId: m.recipeId } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x);

  return (
    <View style={{ gap: 22 }}>
      {/* banii, într-o frază, și drumul spre listă */}
      <Pressable onPress={() => router.push({ pathname: '/lista', params: { tab: 'lista' } })} style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View>
            <T v="big">{fmtRon(plan.cost)}</T>
            <T v="small" color={plan.cost > plan.budget ? t.warn : undefined}>la {STORE[store].name}, {plan.cost > plan.budget ? `cu ${fmtRon(plan.cost - plan.budget)} peste bugetul de ${fmtRon(plan.budget)}` : `din bugetul de ${fmtRon(plan.budget)}`}</T>
          </View>
          <Row gap={4}><T style={{ fontFamily: DISPLAY, color: t.primary }}>Lista</T><Icon name="chevron-forward" color={t.primary} size={18} /></Row>
        </Row>
        <Progress value={plan.cost} max={plan.budget} height={6} color={plan.cost > plan.budget ? t.warn : t.accent} />
        </Pressable>

      {plan.warnings.length > 0 && (
        <Pressable onPress={() => setShowWarn(!showWarn)} style={{ gap: 6 }}>
          <Row gap={6}>
            <Icon name="information-circle-outline" color={t.muted} size={18} />
            <T v="small" style={{ flex: 1 }}>{plan.warnings.length === 1 ? 'Un lucru de știut despre planul ăsta' : `${plan.warnings.length} lucruri de știut despre planul ăsta`}</T>
            <Icon name={showWarn ? 'chevron-up' : 'chevron-down'} color={t.muted} size={16} />
          </Row>
          {showWarn && plan.warnings.map((w) => <T key={w} v="small" color={t.text}>{w}</T>)}
        </Pressable>
      )}

      {Array.from({ length: 7 }, (_, d) => {
        const date = addDays(start, d);
        const isToday = toISO(date) === todayISO();
        const meals = plan.meals.filter((m) => m.day === d).sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
        const fast = plan.fastDays[d] !== 'none';
        // aceeași regulă ca pe prima pagină, ca să fie aceleași lipsuri în ambele locuri
        const next = isToday ? cookNext(plan, d) : null;
        const cook = next?.inDays === 0 ? next.sessions : [];
        const lack = cook.length ? missingFor(plan, cook).length : 0;
        return (
          <View key={d} style={{ gap: 12, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 14 }}>
            <Row style={{ alignItems: 'baseline' }} gap={8}>
              <T v="h2" color={isToday ? t.primary : t.text}>{isToday ? 'Azi' : DAY_NAMES[weekdayMon(date)]}</T>
              <T v="small" style={{ flex: 1 }}>{date.getDate()}{fast ? ', zi de post' : ''}</T>
              {lack > 0 && (
                <Pressable hitSlop={10} accessibilityRole="button" onPress={() => router.push({ pathname: '/lista', params: { tab: 'lista' } })}>
                  <T v="small" color={t.primary} style={{ fontWeight: '700' }}>{lack === 1 ? 'Lipsește 1' : `Lipsesc ${lack}`}</T>
                </Pressable>
              )}
            </Row>
            <Row wrap gap={0} style={{ alignItems: 'flex-start', rowGap: 14 }}>
              {meals.map((m) => {
                const r = RECIPE[m.recipeId];
                const s = plan.sessions.find((x) => x.id === m.sessionId);
                const ready = !!s && (s.done || s.day < d);
                const isLocked = plan.locked?.includes(`${m.day}|${m.slot}`);
                return (
                  <Pressable key={m.slot} onPress={() => setOpen(m)} accessibilityRole="button" style={({ pressed }) => ({ width: '33.33%', alignItems: 'center', gap: 2, paddingHorizontal: 4, opacity: pressed ? 0.7 : 1 })}>
                    <View>
                      <Dish recipe={r} size={88} />
                      {isLocked && <View style={{ position: 'absolute', right: -2, top: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: t.ink, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="lock-closed" size={14} color={t.bg} />
                      </View>}
                    </View>
                    <T v="small" style={{ fontSize: 12 }}>{mealLabel(m.slot)}</T>
                    <T numberOfLines={2} style={{ fontWeight: '700', fontSize: 13, lineHeight: 17, textAlign: 'center' }}>{r?.name}</T>
                    {sidesLabel(m) ? <T v="small" numberOfLines={2} style={{ fontSize: 12, lineHeight: 16, textAlign: 'center' }}>{sidesLabel(m)}</T> : null}
                    {s && !s.nocook && (
                      <T v="small" color={ready ? t.accent : t.primary} style={{ fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
                        {!ready ? 'de gătit' : s.day === d ? 'gătit' : `gătit ${DAY_NAMES[weekdayMon(addDays(start, s.day))].toLowerCase()}`}
                      </T>
                    )}
                  </Pressable>
                );
              })}
            </Row>
            {cook.length > 0 && (
              <Btn title="Începe să gătești" onPress={() => router.push({ pathname: '/gatit/[id]', params: { id: cook[0].recipeId, portions: String(cook[0].portions), planId: plan.id, sessionId: cook[0].id } })} />
            )}
          </View>
        );
      })}

      <View style={{ gap: 4, marginTop: 6 }}>
        <Row gap={10}>
          <Btn title="Ce-ți place?" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/gusturi', params: { runda: '1' } })} />
          <Btn title="Plan nou" variant="secondary" style={{ flex: 1 }} onPress={onNew} />
        </Row>
        <Row style={{ justifyContent: 'center', gap: 22, marginTop: 6 }}>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => Alert.alert('Alte mâncăruri?', lockedList.length
            ? `Păstrez bucătăriile și cele ${lockedList.length} mese fixate cu lacătul, restul se schimbă. Lista de cumpărături se reface.`
            : 'Păstrez bucătăriile alese și schimb mâncărurile. Ca să păstrezi o masă, atinge-o și pune lacătul. Lista de cumpărături se reface.', [
            { text: 'Nu', style: 'cancel' },
            { text: 'Da', onPress: () => generate(plan.startISO, plan.household, undefined, plan.store, { wanted: plan.wanted, cuisines: plan.cuisines, locked: lockedList }) },
          ])}><T v="small" color={t.primary} style={{ fontWeight: '700' }}>Alte mâncăruri</T></Pressable>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => Alert.alert('Ștergi planul?', '', [
            { text: 'Nu', style: 'cancel' }, { text: 'Șterge', style: 'destructive', onPress: () => deletePlan(plan.id) },
          ])}><T v="small" color={t.muted} style={{ fontWeight: '700' }}>Șterge planul</T></Pressable>
        </Row>
      </View>

      {main && <MealSheet open={open ? { plan, meal: open } : null} mainId={main.id} onClose={() => setOpen(null)} onSay={(x) => Alert.alert('Gata', x)} />}
    </View>
  );
}
