import React, { useId } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import type { Recipe } from '../logic/types';
import { FoodImage, Icon, isRoundDish, T, THEME_LIST, themePreview, useIsDark, useTheme, type Theme } from './kit';
import { getThemeId, type ThemeId } from './themeState';

/*
 * Masa pusă: fața de masă a temei, farfuria sau tava cu mâncarea de azi, și rândurile simple de sub ea.
 * Culoarea stă sus, pe pânză și în mâncare; jos e un fundal liniștit, cu un singur accent.
 */

type Weave = { kind: 'carouri' | 'dungi' | 'zabrele'; color: string; base: string; soft: number };

function weave(id: ThemeId, dark: boolean, t: Theme): Weave {
  switch (id) {
    case 'horezu': return { kind: 'dungi', color: '#A8512F', base: dark ? '#5A3A26' : '#F4E8D6', soft: 1 };
    case 'piata': return { kind: 'carouri', color: '#2F6E4E', base: '#F6F7EE', soft: 0.62 };
    case 'anotimp': return { kind: 'zabrele', color: t.primary, base: dark ? '#2A2430' : t.primarySoft, soft: 0.55 };
    case 'alexia': return { kind: 'carouri', color: '#E064A5', base: '#FFE9F4', soft: 0.6 };
    default: return { kind: 'carouri', color: dark ? '#3A5FD0' : '#1B4ABE', base: dark ? '#C9D6F7' : '#FFFFFF', soft: 0.62 };
  }
}

/** pânza: umple caseta în care o pui */
export function Cloth({ theme, scale = 1, style, children }: { theme?: ThemeId; scale?: number; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  useTheme();
  const id = theme ?? getThemeId();
  const systemDark = useIsDark();
  const dark = systemDark && id !== 'piata' && id !== 'alexia';
  const w = weave(id, dark, themePreview(id, dark));
  const key = `p${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const s = (w.kind === 'dungi' ? 65 : w.kind === 'zabrele' ? 40 : 52) * scale;
  return (
    <View style={[{ backgroundColor: w.base, overflow: 'hidden' }, style]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id={key} width={s} height={s} patternUnits="userSpaceOnUse" patternTransform={w.kind === 'zabrele' ? 'rotate(45)' : undefined}>
            {w.kind === 'dungi' ? (
              <>
                <Rect x={30 * scale} y={0} width={12 * scale} height={s + 1} fill={w.color} />
                <Rect x={47 * scale} y={0} width={3 * scale} height={s + 1} fill={w.color} />
              </>
            ) : (
              <>
                <Rect x={0} y={0} width={w.kind === 'zabrele' ? 14 * scale : s / 2} height={s} fill={w.color} opacity={w.soft} />
                <Rect x={0} y={0} width={s} height={w.kind === 'zabrele' ? 14 * scale : s / 2} fill={w.color} opacity={w.soft} />
              </>
            )}
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${key})`} />
      </Svg>
      {children}
    </View>
  );
}

/** farfurie rotundă pentru mâncarea fotografiată de sus, tavă pentru restul */
export function Dish({ recipe, size = 252 }: { recipe?: Recipe; size?: number }) {
  const round = isRoundDish(recipe) || !recipe;
  const w = round ? size : size * 1.1;
  const rim = round ? 13 : 12;
  const r = round ? size / 2 : 42;
  return (
    <View style={{ width: w, height: size + 9 }}>
      <View style={{ position: 'absolute', left: 0, top: 9, width: w, height: size, borderRadius: r, backgroundColor: 'rgba(20,20,40,0.22)' }} />
      <View style={{ width: w, height: size, borderRadius: r, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        {recipe
          ? <FoodImage recipe={recipe} width={w - rim * 2} height={size - rim * 2} radius={round ? size / 2 - rim : 31} />
          : <View style={{ width: size * 0.72, height: size * 0.72, borderRadius: size, borderWidth: 2, borderColor: '#E3E6EB' }} />}
      </View>
    </View>
  );
}

/** aceeași formă, mică (zilele săptămânii) */
export const DishDot = ({ recipe, size = 48 }: { recipe?: Recipe; size?: number }) => (
  <FoodImage recipe={recipe} size={size} radius={isRoundDish(recipe) ? size / 2 : size * 0.27} />
);

/** temele, ca bucăți de pânză */
export function ClothPicker({ value, onChange }: { value: ThemeId; onChange: (id: ThemeId) => void }) {
  const t = useTheme();
  const cur = THEME_LIST.find((x) => x.id === value) ?? THEME_LIST[0];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {THEME_LIST.map((x) => (
          <Pressable key={x.id} onPress={() => onChange(x.id)} accessibilityRole="radio" accessibilityLabel={x.name} accessibilityState={{ selected: x.id === value }}
            style={{ width: 60, height: 60, borderRadius: 30, borderWidth: x.id === value ? 4 : 1, borderColor: x.id === value ? t.primary : t.border, overflow: 'hidden' }}>
            <Cloth theme={x.id} scale={0.55} style={{ flex: 1 }} />
          </Pressable>
        ))}
      </View>
      <T v="small"><T v="small" color={t.text} style={{ fontWeight: '700' }}>{cur.name}</T>, {cur.desc.charAt(0).toLowerCase() + cur.desc.slice(1)}</T>
    </View>
  );
}

/** un rând simplu, cu linie dedesubt: ce e, valoarea, și unde duce */
export function LineRow({ title, sub, value, valueColor, onPress, right, last }: {
  title: string; sub?: string; value?: string; valueColor?: string; onPress?: () => void; right?: React.ReactNode; last?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.border, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1, gap: 1 }}>
        <T style={{ fontSize: 17 }}>{title}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </View>
      {value ? <T color={valueColor ?? t.muted} style={{ fontSize: 16, maxWidth: 190, textAlign: 'right', fontWeight: valueColor ? '700' : '400' }} numberOfLines={2}>{value}</T> : null}
      {right}
      {onPress && !right ? <Icon name="chevron-forward" size={16} color={t.muted} /> : null}
    </Pressable>
  );
}

/** titlul unei pagini deschise peste celelalte, cu închiderea în dreapta */
export function PageTitle({ title, sub, onClose, right }: { title: string; sub?: string; onClose?: () => void; right?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <T v="big" style={{ flex: 1 }}>{title}</T>
        {right}
        {onClose && (
          <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel="Închide"
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
            <Icon name="close" size={22} />
          </Pressable>
        )}
      </View>
      {sub ? <T v="small" style={{ fontSize: 15 }}>{sub}</T> : null}
    </View>
  );
}

/** file cu linie dedesubt */
export function LineTabs<V extends string>({ options, value, onChange }: { options: { label: string; value: V }[]; value: V; onChange: (v: V) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 24 }}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: o.value === value }}
          style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: o.value === value ? t.primary : 'transparent' }}>
          <T style={{ fontSize: 18, fontWeight: '700' }} color={o.value === value ? t.text : t.muted}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}
