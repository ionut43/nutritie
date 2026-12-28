import { tr } from '../i18n/tr';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { Recipe } from '../logic/types';
import { DISPLAY_X, FoodImage, Icon, T, useTheme } from './kit';

const APath = Animated.createAnimatedComponent(Path);

export interface ArcPiece {
  kcal: number;
  /** culoarea bucății (masă din plan, masă notată de tine) */
  color?: string;
  /** poza de pe arc */
  recipe?: Recipe;
}

/**
 * Semicercul caloriilor, ca o farfurie a zilei: fiecare masă mâncată e o felie din arc, cu poza ei,
 * iar mesele care urmează din plan își așteaptă locul pe arc (poza ștearsă, cu „+”): o atingi și e notată.
 * `ghost` = ce urmează din plan (mai deschis); `preview` = masa pe care o adaugi acum (se vede înainte să confirmi).
 */
export function MealArc({ target, pieces, ghost = 0, preview = 0, size = 300, stroke = 22, center = true, onPiece, upcoming, onUpcoming }: {
  target: number; pieces: ArcPiece[]; ghost?: number; preview?: number; size?: number; stroke?: number; center?: boolean;
  onPiece?: (i: number) => void;
  /** mesele din plan care urmează azi, în ordine (pentru locurile lor de pe arc) */
  upcoming?: ArcPiece[];
  onUpcoming?: (i: number) => void;
}) {
  const t = useTheme();
  const badge = Math.round(stroke * 2);
  // loc pentru pozele care ies puțin din arc
  const pad = Math.max(0, badge / 2 - stroke / 2) + 2;
  const r = (size - stroke) / 2 - pad;
  const cx = size / 2;
  const cy = size / 2;
  const h = size / 2 + stroke / 2;
  const len = Math.PI * r;
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const frac = (k: number) => (target > 0 ? Math.max(0, Math.min(1, k / target)) : 0);
  const at = (f: number, rad = r) => { const th = Math.PI * (1 - f); return { x: cx + rad * Math.cos(th), y: cy - rad * Math.sin(th) }; };

  const eaten = pieces.reduce((a, p) => a + p.kcal, 0);
  const cum: number[] = [];
  pieces.reduce((a, p, i) => { cum[i] = a + p.kcal; return cum[i]; }, 0);
  const left = Math.round(target - eaten - preview);
  const over = left < 0;
  const up = upcoming ?? [];
  const ghostTotal = Math.max(ghost, up.reduce((a, p) => a + p.kcal, 0));
  // ziua e completă: nimic de mâncat din plan și ținta atinsă (cu o marjă)
  const complete = center && up.length === 0 && ghost === 0 && preview === 0 && target > 0 && eaten >= target * 0.85 && eaten <= target * 1.1;

  // feliile mâncate: poza la mijlocul fiecărei felii destul de mari
  const badges = pieces.map((p, i) => {
    const a = frac(cum[i] - p.kcal);
    const b = frac(cum[i]);
    if (b - a < 0.06) return null;
    const c = at((a + b) / 2);
    return { i, x: c.x - badge / 2, y: c.y - badge / 2, recipe: p.recipe, color: p.color ?? t.primary };
  });
  // locurile meselor care urmează
  let run = eaten;
  const slots = up.map((p, i) => {
    const a = frac(run); run += p.kcal; const b = frac(run);
    if (b - a < 0.06 || a > 0.97) return null;
    const c = at((a + b) / 2);
    return { i, x: c.x - badge / 2, y: c.y - badge / 2, recipe: p.recipe };
  });
  // tăieturile dintre felii, ca la o farfurie împărțită
  const cuts = [...cum.slice(0, -1), ...(up.length ? up.slice(0, -1).reduce<number[]>((acc, p) => [...acc, (acc[acc.length - 1] ?? eaten) + p.kcal], []) : []), ...(up.length && pieces.length ? [eaten] : [])]
    .map(frac).filter((f) => f > 0.01 && f < 0.99);
  const tip = eaten > 0 && eaten < target ? at(frac(eaten)) : null;

  return (
    <View style={{ width: size, height: h + 4, alignItems: 'center' }}>
      <Svg width={size} height={h}>
        <Path d={d} stroke={t.arcTrack} strokeWidth={stroke} strokeLinecap="round" fill="none" />
        {preview > 0 && <Grow d={d} len={len} stroke={stroke} frac={frac(eaten + preview)} color={over ? t.warn : t.arcPreview} />}
        {ghostTotal > 0 && <Grow d={d} len={len} stroke={stroke} frac={frac(eaten + ghostTotal)} color={t.arcGhost} />}
        {pieces.map((_, k) => {
          const i = pieces.length - 1 - k; // de la ultima la prima, ca fiecare bucată să stea peste următoarea
          return <Grow key={i} d={d} len={len} stroke={stroke} frac={frac(cum[i])} color={pieces[i].color ?? t.primary} />;
        })}
        {cuts.map((f, k) => {
          const a = at(f, r - stroke / 2 - 1), b = at(f, r + stroke / 2 + 1);
          return <Line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={t.bg} strokeWidth={3} />;
        })}
        {tip && <Circle cx={tip.x} cy={tip.y} r={stroke * 0.22} fill={t.card} />}
      </Svg>
      {slots.map((b) => b && (
        <Pressable key={`u${b.i}`} onPress={onUpcoming ? () => onUpcoming(b.i) : undefined} disabled={!onUpcoming} hitSlop={6}
          accessibilityRole="button" accessibilityLabel={tr(`Notează ${b.recipe?.name.toLowerCase() ?? 'masa'}`)}
          style={({ pressed }) => ({ position: 'absolute', left: b.x, top: b.y, width: badge, height: badge, transform: [{ scale: pressed ? 0.9 : 1 }] })}>
          <View style={{ width: badge, height: badge, borderRadius: badge / 2, borderWidth: 2, borderStyle: 'dashed', borderColor: t.primary, backgroundColor: t.card, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ opacity: 0.45 }}>
              {b.recipe ? <FoodImage recipe={b.recipe} size={badge - 8} radius={(badge - 8) / 2} /> : <Icon name="restaurant" size={badge * 0.42} color={t.muted} />}
            </View>
          </View>
          <View style={{ position: 'absolute', right: -3, bottom: -3, width: 20, height: 20, borderRadius: 10, backgroundColor: t.primary, borderWidth: 2, borderColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="add" size={13} color={t.onPrimary} />
          </View>
        </Pressable>
      ))}
      {badges.map((b) => b && (
        <Badge key={b.i} x={b.x} y={b.y} size={badge} color={b.color} recipe={b.recipe} onPress={onPiece ? () => onPiece(b.i) : undefined} />
      ))}
      {center && (
        <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' }}>
          {complete ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 }}>
              <Icon name="sparkles" size={15} color={t.accent} />
              <T v="small" color={t.accent} style={{ fontWeight: '700' }}>Ziua e completă</T>
            </View>
          ) : null}
          <Count value={Math.abs(left)} size={size * 0.165} color={over ? t.warn : t.text} />
          <T v="small" color={t.muted}>{over ? 'kcal peste ținta de azi' : preview > 0 ? 'kcal îți mai rămân azi' : `kcal rămase din ${target.toLocaleString('ro-RO')}`}</T>
        </View>
      )}
    </View>
  );
}

/** poza unei mese mâncate pe arc: apare cu o mică săritură când o notezi */
function Badge({ x, y, size, color, recipe, onPress }: { x: number; y: number; size: number; color: string; recipe?: Recipe; onPress?: () => void }) {
  const t = useTheme();
  const s = useState(() => new Animated.Value(0.3))[0];
  useEffect(() => { Animated.spring(s, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start(); }, []);
  return (
    <Animated.View style={{ position: 'absolute', left: x, top: y, transform: [{ scale: s }] }}>
      <Pressable onPress={onPress} disabled={!onPress} hitSlop={6} accessibilityLabel={tr(recipe?.name ?? 'Masă notată')}
        style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: t.card, overflow: 'hidden', backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        {recipe ? <FoodImage recipe={recipe} size={size - 6} radius={(size - 6) / 2} /> : <Icon name="restaurant" size={size * 0.42} color="#fff" />}
      </Pressable>
    </Animated.View>
  );
}

/** o bucată de arc care crește animat până la `frac` */
function Grow({ d, len, stroke, frac, color }: { d: string; len: number; stroke: number; frac: number; color: string }) {
  const v = useState(() => new Animated.Value(len))[0];
  useEffect(() => {
    Animated.timing(v, { toValue: len * (1 - frac), duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [frac, len]);
  return (
    <APath d={d} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none"
      strokeDasharray={`${len} ${len}`} strokeDashoffset={v} opacity={frac > 0.004 ? 1 : 0} />
  );
}

/** cifra din mijloc, care urcă sau coboară animat */
export function Count({ value, size, color }: { value: number; size: number; color?: string }) {
  const v = useState(() => new Animated.Value(value))[0];
  const [shown, setShown] = useState(Math.round(value));
  useEffect(() => {
    const id = v.addListener(({ value: x }) => setShown(Math.round(x)));
    return () => v.removeListener(id);
  }, []);
  useEffect(() => {
    Animated.timing(v, { toValue: value, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value]);
  return (
    <T color={color} style={{ fontFamily: DISPLAY_X, fontSize: size, lineHeight: size * 1.08, letterSpacing: -1.5, fontVariant: ['tabular-nums'] }}>
      {shown.toLocaleString('ro-RO')}
    </T>
  );
}

/** un semicerc mic (macro, zilele săptămânii) */
export function MiniArc({ value, max, color, size = 96, stroke = 9, dashed }: { value: number; max: number; color: string; size?: number; stroke?: number; dashed?: boolean }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const len = Math.PI * r;
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const f = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <Svg width={size} height={size / 2 + stroke / 2}>
      <Path d={d} stroke={t.arcTrack} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={dashed ? `${stroke * 0.6} ${stroke * 0.9}` : undefined} />
      {!dashed && <Grow d={d} len={len} stroke={stroke} frac={f} color={color} />}
    </Svg>
  );
}
