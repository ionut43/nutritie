import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { RECIPE } from '../data/recipes';
import type { PlannedMeal, Slot } from '../logic/types';
import { tick } from './haptics';
import { DISPLAY, Icon, T, useTheme } from './kit';
import { Dish } from './table';

export const SLOT_SHORT: Record<Slot, string> = { mic_dejun: 'Mic dejun', gustare1: 'Gustare', pranz: 'Prânz', gustare2: 'Gustare', cina: 'Cină' };
const PAPER_EDGE = 'rgba(20,20,40,0.16)';
const clean = (s?: string) => (s ?? '').replace(/\s*\([^)]*\)/g, '');

/** cartonaș așezat pe fața de masă */
export function Paper({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: PAPER_EDGE }, style]}>{children}</View>;
}

export type TableMeal = { meal: PlannedMeal; state: 'todo' | 'done' | 'skipped'; sub: string };
export type TableAction = { label: string; main?: boolean; run: () => void; close?: boolean };

/** câte farfurii pe fiecare rând al mesei: trei stau ca la masă, două sus și una jos */
const ROWS: Record<number, number[]> = { 1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [2, 1, 2] };
/** un arc blând: pornește repede, se așază fără să sară */
const SPRING = { stiffness: 120, damping: 19, mass: 1, overshootClamping: false, restDisplacementThreshold: 0.002, restSpeedThreshold: 0.002, useNativeDriver: true } as const;

/**
 * Masa cu farfurii mici. Apeși una: se mărește și vine în mijloc, celelalte alunecă de pe masă.
 * Toată mișcarea e din `transform` și `opacity`, pe firul nativ: farfuriile sunt desenate mari și micșorate,
 * ca poza să rămână clară și pagina să nu se rearanjeze în timpul animației.
 */
export function MealTable({ dayKey, meals, actions, onMore }: {
  /** se schimbă cu ziua; `order` spune în ce parte alunecă farfuriile */
  dayKey: { id: string; order: number }; meals: TableMeal[]; actions: (m: PlannedMeal) => TableAction[]; onMore: (m: PlannedMeal) => void;
}) {
  const t = useTheme();
  const { width: W } = useWindowDimensions();
  // ce se vede acum pe masă; la schimbarea zilei, farfuriile vechi ies întâi și abia apoi se pun cele noi
  const [shown, setShown] = useState({ key: dayKey, meals });
  const moving = shown.key.id !== dayKey.id;
  const list = moving ? shown.meals : meals;
  const [slot, setSlot] = useState<Slot | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const p = useRef(new Animated.Value(0)).current;
  const slides = useRef(Array.from({ length: 5 }, () => new Animated.Value(0))).current;
  const fade = useRef(new Animated.Value(1)).current;
  const calm = useRef(false);
  const latest = useRef({ key: dayKey, meals });
  latest.current = { key: dayKey, meals };
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then((v) => { calm.current = v; }).catch(() => {}); }, []);

  const to = (open: boolean) => {
    setIsOpen(open);
    if (calm.current) { p.setValue(open ? 1 : 0); if (!open) setSlot(null); return; }
    Animated.spring(p, { toValue: open ? 1 : 0, ...SPRING }).start(({ finished }) => { if (finished && !open) setSlot(null); });
  };
  const close = () => { tick(); to(false); };
  const tap = (s: Slot) => { tick(); if (isOpen && slot === s) { to(false); return; } setSlot(s); to(true); };

  useEffect(() => {
    if (!isOpen) return;
    const h = BackHandler.addEventListener('hardwareBackPress', () => { to(false); return true; });
    return () => h.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (shown.key.id === dayKey.id) return;
    const dir = dayKey.order >= shown.key.order ? 1 : -1;
    const land = () => {
      const now = latest.current;
      setShown(now);
      // farfuria mărită rămâne pe aceeași masă a zilei; dacă ziua n-o are, revin toate farfuriile
      if (slot && !now.meals.some((m) => m.meal.slot === slot)) { p.setValue(0); setIsOpen(false); setSlot(null); }
      if (calm.current) { slides.forEach((s) => s.setValue(0)); fade.setValue(1); return; }
      slides.forEach((s) => s.setValue(dir));
      Animated.parallel([
        Animated.stagger(45, slides.map((s) => Animated.spring(s, { toValue: 0, ...SPRING }))),
        Animated.timing(fade, { toValue: 1, duration: 260, delay: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start();
    };
    if (calm.current) { land(); return; }
    const out = Animated.parallel([
      Animated.stagger(25, slides.map((s) => Animated.timing(s, { toValue: -dir, duration: 210, easing: Easing.in(Easing.cubic), useNativeDriver: true }))),
      Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }),
    ]);
    out.start(({ finished }) => { if (finished) land(); });
    return () => out.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey.id]);

  const n = Math.min(5, list.length);
  const big = Math.round(Math.min(214, W * 0.54));
  const small = Math.round(Math.min(n > 3 ? 88 : 108, W * (n > 3 ? 0.225 : 0.277)));
  const k = small / big;
  const label = 58; // numele mesei și felul, pe două rânduri
  const rowH = small + 8 + label + 8;
  const rows = ROWS[n] ?? [];
  const cardTop = big + 14;
  const H = Math.max(rows.length * rowH, cardTop + 124);
  const pad = Math.max(0, (H - rows.length * rowH) / 2);
  const labelW = Math.min(154, (W - 28) / 2 - 12);

  const spots = useMemo(() => rows.flatMap((c, r) => Array.from({ length: c }, (_, i) => ({
    cx: c === 1 ? W / 2 : i === 0 ? 14 + labelW / 2 : W - 14 - labelW / 2,
    cy: pad + r * rowH + small / 2,
    wide: c === 1,
    // încotro pleacă de pe masă când se mărește alta
    ax: c === 1 ? 0 : (i === 0 ? -1 : 1) * W * 0.62, ay: c === 1 ? H * 0.8 : 0,
  }))), [rows, W, labelW, pad, rowH, small, H]);

  const sel = list.find((m) => m.meal.slot === slot);
  const cardFade = Animated.multiply(p.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' }), fade);
  const labelFade = Animated.multiply(p.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }), fade);

  return (
    <View style={{ height: H, zIndex: 1 }}>
      {list.slice(0, 5).map((m, i) => {
        const s = spots[i];
        const r = RECIPE[m.meal.recipeId];
        const me = slot === m.meal.slot;
        const lw = s.wide ? Math.min(240, W - 60) : labelW;
        const x0 = s.cx - W / 2, y0 = s.cy - big / 2;
        const slideX = slides[i].interpolate({ inputRange: [-1, 1], outputRange: [-W * 1.05, W * 1.05] });
        const tx = me ? p.interpolate({ inputRange: [0, 1], outputRange: [x0, 0] }) : slot ? p.interpolate({ inputRange: [0, 1], outputRange: [x0, x0 + s.ax] }) : x0;
        const ty = me ? p.interpolate({ inputRange: [0, 1], outputRange: [y0, 0] }) : slot ? p.interpolate({ inputRange: [0, 1], outputRange: [y0, y0 + s.ay] }) : y0;
        const scale = me ? p.interpolate({ inputRange: [0, 1], outputRange: [k, 1] }) : k;
        const opacity = me || !slot ? 1 : p.interpolate({ inputRange: [0, 0.75], outputRange: [1, 0], extrapolate: 'clamp' });
        return (
          <React.Fragment key={m.meal.slot}>
            <Animated.View pointerEvents={isOpen ? 'none' : 'auto'} style={{ position: 'absolute', left: s.cx - lw / 2, top: s.cy + small / 2 + 8, width: lw, opacity: labelFade }}>
              <Pressable onPress={() => tap(m.meal.slot)} accessible={false}>
                <Paper style={{ borderRadius: 12, paddingHorizontal: 7, paddingTop: 4, paddingBottom: 5 }}>
                  <T style={{ fontFamily: DISPLAY, fontSize: 15, lineHeight: 18, textAlign: 'center' }}>{SLOT_SHORT[m.meal.slot]}</T>
                  <T v="small" numberOfLines={s.wide ? 1 : 2} style={{ fontSize: 13, lineHeight: 16, textAlign: 'center' }}>{clean(r?.name)}</T>
                </Paper>
              </Pressable>
            </Animated.View>
            <Animated.View pointerEvents={isOpen && !me ? 'none' : 'auto'}
              style={{ position: 'absolute', left: W / 2 - big / 2, top: 0, width: big, height: big, zIndex: me ? 3 : 2, opacity, transform: [{ translateX: Animated.add(tx, slideX) }, { translateY: ty }, { scale }] }}>
              <Pressable onPress={() => tap(m.meal.slot)} accessibilityRole="button" accessibilityState={{ expanded: me && isOpen }}
                accessibilityLabel={me && isOpen ? `${SLOT_SHORT[m.meal.slot]}, înapoi la toate farfuriile` : `${SLOT_SHORT[m.meal.slot]}: ${clean(r?.name)}`}>
                <Dish recipe={r} size={big} dim={m.state !== 'todo'} />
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

      {sel && (
        <Animated.View pointerEvents={isOpen && !moving ? 'auto' : 'none'} style={{ position: 'absolute', left: 14, right: 14, top: cardTop, zIndex: 4, opacity: cardFade, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }] }}>
          <Paper style={{ paddingHorizontal: 13, paddingTop: 8, paddingBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T v="small" numberOfLines={1} style={{ lineHeight: 17 }}>{sel.sub}</T>
                <T numberOfLines={1} style={{ fontFamily: DISPLAY, fontSize: 18, lineHeight: 23 }}>{clean(RECIPE[sel.meal.recipeId]?.name)}</T>
              </View>
              <Pressable onPress={() => { tick(); onMore(sel.meal); }} hitSlop={6} accessibilityRole="button" accessibilityLabel="Mai multe despre masa asta"
                style={({ pressed }) => ({ width: 40, height: 40, marginRight: -6, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
                <Icon name="ellipsis-horizontal" size={22} color={t.muted} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {actions(sel.meal).map((a) => (
                <Pressable key={a.label} accessibilityRole="button" onPress={() => { a.run(); if (a.close) to(false); else tick(); }}
                  style={({ pressed }) => ({ flex: a.label.length > 9 ? 1.35 : 1, height: 44, borderRadius: 22, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: t.primary, backgroundColor: a.main ? t.primary : 'transparent', opacity: pressed ? 0.7 : 1 })}>
                  <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15} style={{ fontFamily: DISPLAY, fontSize: W < 380 ? 14 : 15, color: a.main ? t.onPrimary : t.text }}>{a.label}</Text>
                </Pressable>
              ))}
            </View>
          </Paper>
        </Animated.View>
      )}

      <Animated.View pointerEvents={isOpen ? 'auto' : 'none'} style={[st.close, { left: W / 2 + big / 2 + 6, opacity: p }]}>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Înapoi la toate farfuriile"
          style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: PAPER_EDGE, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={22} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({ close: { position: 'absolute', top: 2, zIndex: 5 } });
