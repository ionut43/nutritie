import { Text } from '../i18n/Text';
import { tr } from '../i18n/tr';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, PanResponder, Platform, Pressable, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { RECIPE } from '../data/recipes';
import { DAY_NAMES, DAY_SHORT, fmtDate, fromISO, weekdayMon } from '../logic/dates';
import type { PlannedMeal, Recipe, Slot } from '../logic/types';
import { tick } from './haptics';
import { Btn, DISPLAY, Icon, IngImage, T, useTheme } from './kit';
import { Cloth, Dish } from './table';

export const SLOT_SHORT: Record<Slot, string> = { mic_dejun: 'Mic dejun', gustare1: 'Gustare', pranz: 'Prânz', gustare2: 'Gustare', cina: 'Cină' };
const PAPER_EDGE = 'rgba(20,20,40,0.16)';
const clean = (s?: string) => (s ?? '').replace(/\s*\([^)]*\)/g, '');

/** cartonaș așezat pe fața de masă */
export function Paper({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: PAPER_EDGE }, style]}>{children}</View>;
}

/** ce ai mâncat în locul mesei din plan */
export type Ate = { id: string; label: string; recipe?: Recipe; food?: string; ingId?: string };
export type TableMeal = { meal: PlannedMeal; state: 'todo' | 'done' | 'skipped'; sub: string; ate?: Ate[] };
export type TableAction = { label: string; main?: boolean; run: () => void; close?: boolean };
export type TableDay = { id: string; hasPlan: boolean; meals: TableMeal[] };

/** câte farfurii pe fiecare rând al mesei: trei stau ca la masă, două sus și una jos */
const ROWS: Record<number, number[]> = { 1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [2, 1, 2] };
const MAX = 5;
/** un arc blând: pornește repede, se așază fără să sară */
const SPRING = { stiffness: 120, damping: 19, mass: 1, restDisplacementThreshold: 0.002, restSpeedThreshold: 0.002, useNativeDriver: true } as const;
/**
 * În browser (iPhone) nu există fir nativ: Animated ar reface pagina la fiecare cadru și se mișcă greu.
 * Acolo pun direct pozițiile finale și las browserul să le miște, prin tranziții CSS.
 */
const WEB = Platform.OS === 'web';
const glide = (on: boolean, ms = 360, delay = 0) => (WEB && on
  ? ({ transitionProperty: 'transform, opacity', transitionDuration: `${ms}ms`, transitionDelay: `${delay}ms`, transitionTimingFunction: 'cubic-bezier(.22,.8,.24,1)' } as object)
  : null);
const LABEL_H = 58; // numele mesei și felul, pe două rânduri

const sizes = (W: number, n: number) => {
  const big = Math.round(Math.min(214, W * 0.54));
  const small = Math.round(Math.min(n > 3 ? 88 : 108, W * (n > 3 ? 0.225 : 0.277)));
  return { big, small, rowH: small + 8 + LABEL_H + 8 };
};

/** mișcările unei zile: farfuriile ei și etichetele de sub ele */
type Motion = { slides: Animated.Value[]; fade: Animated.Value };

/**
 * Masa cu farfurii mici. Apeși una: se mărește și vine în mijloc, celelalte alunecă de pe masă.
 *
 * Ca să nu se simtă nicio întârziere, toate cele 7 zile stau gata desenate, una lângă alta, cu pozele deja încărcate:
 * la schimbarea zilei doar pornesc două mișcări pe firul nativ (ziua veche iese, cea nouă intră), chiar din apăsare,
 * fără să aștepte refacerea paginii. De aceea ziua aleasă se ține aici, nu în pagina mare.
 */
export const WeekTable = React.memo(function WeekTable({ days, today, top, actions, onMore, onSettings, onPlan }: {
  days: TableDay[]; today: string; top: number; actions: (dayId: string, m: PlannedMeal) => TableAction[];
  onMore: (dayId: string, m: PlannedMeal) => void; onSettings: () => void; onPlan: () => void;
}) {
  const t = useTheme();
  const { width: W } = useWindowDimensions();
  const [day, setDay] = useState(0);
  const [mounted, setMounted] = useState(1);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [prev, setPrev] = useState(0);
  const [still, setStill] = useState(false);
  const p = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(1)).current;
  const now = useRef(0);
  const calm = useRef(false);
  const motion = useRef<Motion[] | null>(null);
  motion.current ??= Array.from({ length: 7 }, (_, i) => ({ slides: Array.from({ length: MAX }, () => new Animated.Value(i ? 1 : 0)), fade: new Animated.Value(i ? 0 : 1) }));
  const mv = motion.current;
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then((v) => { calm.current = v; setStill(v); }).catch(() => {}); }, []);

  // celelalte zile se desenează după ce pagina s-a așezat, câte una, ca pornirea să rămână ușoară
  useEffect(() => {
    if (mounted >= 7) return;
    const h = setTimeout(() => setMounted((x) => x + 1), mounted === 1 ? 500 : 90);
    return () => clearTimeout(h);
  }, [mounted]);

  const toggle = useCallback((open: boolean) => {
    setIsOpen(open);
    if (WEB) return;
    if (calm.current) { p.setValue(open ? 1 : 0); if (!open) setSlot(null); return; }
    Animated.spring(p, { toValue: open ? 1 : 0, ...SPRING }).start(({ finished }) => { if (finished && !open) setSlot(null); });
  }, [p]);
  const live = useRef({ slot, isOpen, days });
  live.current = { slot, isOpen, days };
  const tap = useCallback((s: Slot) => {
    tick();
    if (live.current.isOpen && live.current.slot === s) { toggle(false); return; }
    setSlot(s); toggle(true);
  }, [toggle]);

  const pick = useCallback((i: number) => {
    const from = now.current;
    if (i === from) return;
    now.current = i;
    const dir = i > from ? 1 : -1;
    const a = mv[from], b = mv[i];
    // farfuria mărită rămâne pe aceeași masă a zilei; dacă ziua nouă n-o are, revin toate
    const keep = live.current.isOpen && live.current.days[i]?.meals.some((m) => m.meal.slot === live.current.slot);
    if (live.current.isOpen && !keep) toggle(false);
    mv.forEach((m, k) => { if (k !== from && k !== i) { m.slides.forEach((s) => s.setValue(1)); m.fade.setValue(0); } });
    setPrev(from);
    if (WEB) { setMounted(7); setDay(i); return; }
    if (calm.current) {
      a.slides.forEach((s) => s.setValue(1)); a.fade.setValue(0); b.slides.forEach((s) => s.setValue(0)); b.fade.setValue(1);
    } else {
      b.slides.forEach((s) => s.setValue(dir)); b.fade.setValue(0);
      Animated.parallel([
        ...a.slides.map((s, k) => Animated.timing(s, { toValue: -dir, duration: 260, delay: k * 18, easing: Easing.inOut(Easing.quad), useNativeDriver: true })),
        Animated.timing(a.fade, { toValue: 0, duration: 110, useNativeDriver: true }),
        ...b.slides.map((s, k) => Animated.spring(s, { toValue: 0, delay: 40 + k * 40, ...SPRING })),
        Animated.timing(b.fade, { toValue: 1, duration: 220, delay: 230, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.sequence([Animated.timing(card, { toValue: 0, duration: 90, useNativeDriver: true }), Animated.timing(card, { toValue: 1, duration: 220, delay: 150, useNativeDriver: true })]),
      ]).start();
    }
    setMounted(7); setDay(i);
  }, [mv, card, toggle]);

  // tragi cu degetul peste masă: ziua următoare sau cea dinainte (apăsarea pe farfurie rămâne apăsare)
  const count = useRef(days.length);
  const swipe = useRef(pick);
  useEffect(() => {
    count.current = days.length;
    swipe.current = pick;
  });
  const [pan] = useState(() => {
    const sideways = (_: unknown, g: { dx: number; dy: number }) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5;
    return PanResponder.create({
      onMoveShouldSetPanResponder: sideways,
      onMoveShouldSetPanResponderCapture: sideways,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) < 50 && Math.abs(g.vx) < 0.4) return;
        const to = now.current + (g.dx < 0 ? 1 : -1);
        if (to < 0 || to >= count.current) return;
        tick();
        swipe.current(to);
      },
    });
  });

  // trece miezul nopții cu aplicația deschisă: lista de zile se mută, revin pe azi
  const first = days[0]?.id;
  const seen = useRef(first);
  useEffect(() => { if (seen.current !== first) { seen.current = first; pick(0); } }, [first, pick]);

  useEffect(() => {
    if (!isOpen) return;
    const h = BackHandler.addEventListener('hardwareBackPress', () => { toggle(false); return true; });
    return () => h.remove();
  }, [isOpen, toggle]);

  const cur = days[day] ?? days[0];
  const most = Math.min(MAX, Math.max(3, ...days.map((d) => d.meals.length)));
  const { big } = sizes(W, most);
  const cardTop = big + 14;
  const H = Math.max(...days.map((d) => { const n = Math.min(MAX, d.meals.length); return (ROWS[n]?.length ?? 0) * sizes(W, n).rowH; }), cardTop + 124);
  const sel = cur.meals.find((m) => m.meal.slot === slot);
  const date = fromISO(cur.id);

  return (
    <Cloth style={{ paddingTop: top, paddingBottom: 16, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        <Paper style={{ paddingHorizontal: 14, paddingVertical: 7, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <T style={{ fontFamily: DISPLAY, fontSize: 21, lineHeight: 27 }}>{cur.id === today ? 'Azi' : day === 1 ? 'Mâine' : DAY_NAMES[weekdayMon(date)]}</T>
          <T style={{ fontSize: 14 }} color={t.muted}>{fmtDate(date)}</T>
        </Paper>
        <Pressable onPress={onSettings} accessibilityRole="button" accessibilityLabel={tr("Setări")}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: t.card, borderWidth: 1, borderColor: PAPER_EDGE, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
          <Icon name="options-outline" size={24} />
        </Pressable>
      </View>

      {/* în browser: sus-jos derulează pagina, stânga-dreapta ajunge la noi */}
      <View {...pan.panHandlers} style={[{ height: H, zIndex: 1 }, WEB && ({ touchAction: 'pan-y', userSelect: 'none' } as object)]}>
        {days.map((d, i) => (i === day || i < mounted) && (
          <DayPlates key={d.id} d={d} on={i === day} side={Math.sign(i - day)} moves={!still && (i === day || i === prev)} W={W} H={H} p={p} m={mv[i]} slot={slot} isOpen={isOpen} tap={tap} onPlan={onPlan} isToday={d.id === today} />
        ))}

        {sel && (
          <Animated.View pointerEvents={isOpen ? 'auto' : 'none'} style={{ position: 'absolute', left: 14, right: 14, top: cardTop, zIndex: 4,
            opacity: WEB ? (isOpen ? 1 : 0) : Animated.multiply(p.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' }), card),
            transform: [{ translateY: WEB ? (isOpen ? 0 : 26) : p.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }], ...glide(!still, 260, isOpen ? 120 : 0) }}>
            <Paper style={{ paddingHorizontal: 13, paddingTop: 8, paddingBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <T v="small" numberOfLines={1} style={{ lineHeight: 17 }}>{sel.sub}</T>
                  <T numberOfLines={1} style={{ fontFamily: DISPLAY, fontSize: 18, lineHeight: 23 }}>{clean(RECIPE[sel.meal.recipeId]?.name)}</T>
                </View>
                <Pressable onPress={() => { tick(); onMore(cur.id, sel.meal); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={tr("Mai multe despre masa asta")}
                  style={({ pressed }) => ({ width: 40, height: 40, marginRight: -6, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
                  <Icon name="ellipsis-horizontal" size={22} color={t.muted} />
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                {actions(cur.id, sel.meal).map((a) => (
                  <Pressable key={a.label} accessibilityRole="button" onPress={() => { a.run(); if (a.close) toggle(false); else tick(); }}
                    style={({ pressed }) => ({ flex: a.label.length > 9 ? 1.35 : 1, height: 44, borderRadius: 22, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: t.primary, backgroundColor: a.main ? t.primary : 'transparent', opacity: pressed ? 0.7 : 1 })}>
                    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15} style={{ fontFamily: DISPLAY, fontSize: W < 380 ? 14 : 15, color: a.main ? t.onPrimary : t.text }}>{a.label}</Text>
                  </Pressable>
                ))}
              </View>
            </Paper>
          </Animated.View>
        )}

        <Animated.View pointerEvents={isOpen ? 'auto' : 'none'} style={{ position: 'absolute', top: 2, zIndex: 5, left: W / 2 + big / 2 + 6, opacity: p }}>
          <Pressable onPress={() => { tick(); toggle(false); }} accessibilityRole="button" accessibilityLabel={tr("Înapoi la toate farfuriile")}
            style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: PAPER_EDGE, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={22} />
          </Pressable>
        </Animated.View>
      </View>

      <Paper style={{ marginHorizontal: 14, marginTop: 4, padding: 5, flexDirection: 'row' }}>
        {days.map((d, i) => {
          const on = i === day, x = fromISO(d.id);
          return (
            <Pressable key={d.id} onPress={() => { tick(); pick(i); }} accessibilityRole="tab" aria-selected={on} accessibilityLabel={tr(`${DAY_NAMES[weekdayMon(x)]}, ${fmtDate(x)}`)}
              style={{ flex: 1, height: 52, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : 'transparent' }}>
              <T style={{ fontFamily: DISPLAY, fontSize: 16, lineHeight: 20 }} color={on ? t.onPrimary : t.text}>{d.id === today ? 'Azi' : DAY_SHORT[weekdayMon(x)]}</T>
              <T v="small" style={{ fontSize: 13, lineHeight: 16 }} color={on ? t.onPrimary : t.muted}>{x.getDate()}</T>
            </Pressable>
          );
        })}
      </Paper>
    </Cloth>
  );
});

/** în locul mesei din plan: farfurii mai mici cu ce ai mâncat (cel mult două, restul ca număr) */
function AtePlates({ ate, size }: { ate: Ate[]; size: number }) {
  const t = useTheme();
  const shown = ate.slice(0, 2);
  const one = shown.length === 1;
  const d = Math.round(size * (one ? 0.74 : 0.62));
  return (
    <View style={{ width: size, height: size }}>
      {shown.map((a, i) => (
        <View key={a.id} style={{ position: 'absolute', left: one ? (size - d) / 2 : i * (size - d), top: one ? (size - d) / 2 : i * (size - d) }}>
          <Dish recipe={a.recipe} food={a.food} size={d}>
            {a.ingId ? <IngImage id={a.ingId} size={d * 0.74} /> : <Icon name="fast-food" size={d * 0.45} color="#C9772E" />}
          </Dish>
        </View>
      ))}
      {ate.length > 2 && (
        <View style={{ position: 'absolute', right: 0, top: 0, width: size * 0.3, height: size * 0.3, borderRadius: size, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontFamily: DISPLAY, fontSize: size * 0.14, lineHeight: size * 0.18 }} color={t.onPrimary}>{`+${ate.length - 2}`}</T>
        </View>
      )}
    </View>
  );
}

/** farfuriile unei zile; stau desenate și când ziua nu e aleasă, în afara mesei */
const DayPlates = React.memo(function DayPlates({ d, on, side, moves, W, H, p, m: mot, slot, isOpen, tap, onPlan, isToday }: {
  d: TableDay; on: boolean; side: number; moves: boolean; W: number; H: number; p: Animated.Value; m: Motion; slot: Slot | null; isOpen: boolean; tap: (s: Slot) => void; onPlan: () => void; isToday: boolean;
}) {
  const t = useTheme();
  const list = d.meals.slice(0, MAX);
  const n = list.length;
  const { big, small, rowH } = sizes(W, n);
  const k = small / big;
  const rows = ROWS[n] ?? [];
  const pad = Math.max(0, (H - rows.length * rowH) / 2);
  const labelW = Math.min(154, (W - 28) / 2 - 12);
  const slideX = (i: number) => (WEB ? side * W * 1.05 : mot.slides[i].interpolate({ inputRange: [-1, 1], outputRange: [-W * 1.05, W * 1.05] }));
  /** de la „masa întreagă” (a) la „o farfurie mare” (b) */
  const at = (a: number, b: number) => (WEB ? (isOpen ? b : a) : p.interpolate({ inputRange: [0, 1], outputRange: [a, b] }));
  const spots = rows.flatMap((c, r) => Array.from({ length: c }, (_, i) => ({
    cx: c === 1 ? W / 2 : i === 0 ? 14 + labelW / 2 : W - 14 - labelW / 2,
    cy: pad + r * rowH + small / 2,
    wide: c === 1,
    // încotro pleacă de pe masă când se mărește alta
    ax: c === 1 ? 0 : (i === 0 ? -1 : 1) * W * 0.62, ay: c === 1 ? H * 0.8 : 0,
  })));
  const open = slot && list.some((x) => x.meal.slot === slot) ? slot : null;
  const labelFade = WEB ? (on && !(open && isOpen) ? 1 : 0)
    : Animated.multiply(open ? p.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }) : 1, mot.fade);

  return (
    <View pointerEvents={on ? 'box-none' : 'none'} aria-hidden={!on} accessibilityElementsHidden={!on} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
      style={{ position: 'absolute', left: 0, right: 0, top: 0, height: H, zIndex: on ? 2 : 1 }}>
      {!n && (
        <Animated.View style={{ height: H, alignItems: 'center', justifyContent: 'center', gap: 14, transform: [{ translateX: slideX(0) }], ...glide(moves) }}>
          <Dish size={Math.min(190, W * 0.5)} />
          <Paper style={{ paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center', gap: 10 }}>
            <T style={{ fontFamily: DISPLAY, fontSize: 20 }}>{d.hasPlan ? 'Nu mănânci acasă' : isToday ? 'Masa e goală' : 'Nimic în plan'}</T>
            {!d.hasPlan && <Btn title="Fă planul săptămânii" onPress={onPlan} />}
          </Paper>
        </Animated.View>
      )}
      {list.map((m, i) => {
        const s = spots[i];
        const r = RECIPE[m.meal.recipeId];
        const me = open === m.meal.slot;
        const lw = s.wide ? Math.min(240, W - 60) : labelW;
        const x0 = s.cx - W / 2, y0 = s.cy - big / 2;
        const tx = me ? at(x0, 0) : open ? at(x0, x0 + s.ax) : x0;
        const ty = me ? at(y0, 0) : open ? at(y0, y0 + s.ay) : y0;
        const scale = me ? at(k, 1) : k;
        const opacity = me || !open ? 1 : WEB ? (isOpen ? 0 : 1) : p.interpolate({ inputRange: [0, 0.75], outputRange: [1, 0], extrapolate: 'clamp' });
        return (
          <React.Fragment key={m.meal.slot}>
            <Animated.View pointerEvents={isOpen ? 'none' : 'auto'} style={{ position: 'absolute', left: s.cx - lw / 2, top: s.cy + small / 2 + 8, width: lw, opacity: labelFade, ...glide(moves, 220, on && !isOpen ? 160 : 0) }}>
              <Pressable onPress={() => tap(m.meal.slot)} accessible={false}>
                <Paper style={{ borderRadius: 12, paddingHorizontal: 7, paddingTop: 4, paddingBottom: 5 }}>
                  <T style={{ fontFamily: DISPLAY, fontSize: 15, lineHeight: 18, textAlign: 'center' }}>{SLOT_SHORT[m.meal.slot]}</T>
                  <T v="small" numberOfLines={s.wide ? 1 : 2} style={{ fontSize: 13, lineHeight: 16, textAlign: 'center' }}>{m.ate ? m.ate.map((a) => clean(a.label)).join(', ') : clean(r?.name)}</T>
                </Paper>
              </Pressable>
            </Animated.View>
            <Animated.View pointerEvents={isOpen && !me ? 'none' : 'auto'}
              style={{ position: 'absolute', left: W / 2 - big / 2, top: 0, width: big, height: big, zIndex: me ? 3 : 2, opacity, transform: [{ translateX: WEB ? (tx as number) + (slideX(i) as number) : Animated.add(tx as number, slideX(i)) }, { translateY: ty }, { scale }], ...glide(moves, 360, i * 18) }}>
              <Pressable onPress={() => tap(m.meal.slot)} accessibilityRole="button" aria-expanded={me && isOpen}
                accessibilityLabel={tr(me && isOpen ? `${SLOT_SHORT[m.meal.slot]}, înapoi la toate farfuriile` : `${SLOT_SHORT[m.meal.slot]}: ${m.ate ? m.ate.map((a) => clean(a.label)).join(', ') : clean(r?.name)}`)}>
                {m.ate ? <AtePlates ate={m.ate} size={big} /> : <Dish recipe={r} size={big} dim={m.state !== 'todo'} />}
                {m.state === 'done' && (
                  <View style={{ position: 'absolute', left: big / 2 - 36, top: big / 2 - 36, width: 72, height: 72, borderRadius: 36, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="checkmark" size={42} color={t.onPrimary} />
                  </View>
                )}
              </Pressable>
            </Animated.View>
          </React.Fragment>
        );
      })}
    </View>
  );
});
