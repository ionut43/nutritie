import { tr } from '../i18n/tr';
import React, { useState } from 'react';
import { Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Recipe } from '../logic/types';
import { FoodImage, Icon, T, THEME_LIST, themePreview, useIsDark, useTheme, type IconName, type Theme } from './kit';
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

/**
 * Pânza: umple caseta în care o pui. Din dreptunghiuri simple, măsurate pe caseta reală: modelul SVG
 * cu procente nu se așeza la fel pe Android ca pe web.
 */
export function Cloth({ theme, scale = 1, style, children }: { theme?: ThemeId; scale?: number; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  useTheme();
  const id = theme ?? getThemeId();
  const systemDark = useIsDark();
  const dark = systemDark && id !== 'piata' && id !== 'alexia';
  const w = weave(id, dark, themePreview(id, dark));
  const [box, setBox] = useState({ w: 0, h: 0 });
  return (
    <View style={[{ backgroundColor: w.base, overflow: 'hidden' }, // în browser „clip” nu se poate derula: altfel, la întoarcere, focusul trage masa într-o parte
      Platform.OS === 'web' && ({ overflow: 'clip' } as object), style]}
      onLayout={(e) => { const l = e.nativeEvent.layout; if (Math.abs(l.width - box.w) > 1 || Math.abs(l.height - box.h) > 1) setBox({ w: l.width, h: l.height }); }}>
      {box.w > 0 && <Threads w={w} width={box.w} height={box.h} scale={scale} />}
      {children}
    </View>
  );
}

const Threads = React.memo(function Threads({ w, width, height, scale }: { w: Weave; width: number; height: number; scale: number }) {
  const step = (w.kind === 'dungi' ? 65 : w.kind === 'zabrele' ? 40 : 52) * scale;
  const thick = w.kind === 'zabrele' ? 14 * scale : step / 2;
  const tilted = w.kind === 'zabrele';
  // zăbrelele sunt rotite: le desenez pe un pătrat cât diagonala, centrat
  const W = tilted ? Math.ceil(Math.hypot(width, height)) : width;
  const H = tilted ? W : height;
  // dungile sunt centrate, ca marginea din stânga și cea din dreapta să arate la fel
  const across = Math.ceil(W / step) + 2;
  const start = (W - across * step) / 2;
  const down = Math.ceil(H / step);
  const bar = (key: string, style: ViewStyle) => <View key={key} style={[{ position: 'absolute', backgroundColor: w.color }, style]} />;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (width - W) / 2, top: (height - H) / 2, width: W, height: H, transform: tilted ? [{ rotate: '45deg' }] : [] }}>
      {Array.from({ length: across }, (_, i) => {
        const x = start + i * step;
        return w.kind === 'dungi' ? (
          <React.Fragment key={i}>
            {bar(`a${i}`, { left: x + 30 * scale, top: 0, width: 12 * scale, height: H })}
            {bar(`b${i}`, { left: x + 47 * scale, top: 0, width: 3 * scale, height: H })}
          </React.Fragment>
        ) : bar(`v${i}`, { left: x, top: 0, width: thick, height: H, opacity: w.soft });
      })}
      {w.kind !== 'dungi' && Array.from({ length: down }, (_, i) => bar(`h${i}`, { left: 0, top: i * step, width: W, height: thick, opacity: w.soft }))}
    </View>
  );
});

/** farfuria: mereu rotundă, cu mâncarea până aproape de margine */
export function Dish({ recipe, food, size = 252, dim, children }: { recipe?: Recipe; food?: string; size?: number; dim?: boolean; children?: React.ReactNode }) {
  const rim = Math.max(3, Math.round(size * 0.055));
  const inner = size - rim * 2;
  return (
    <View style={{ width: size, height: size + size * 0.035 }}>
      <View style={{ position: 'absolute', left: 0, top: size * 0.035, width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(20,20,40,0.24)' }} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(20,20,40,0.10)', alignItems: 'center', justifyContent: 'center' }}>
        {recipe || food
          ? <FoodImage recipe={recipe} food={food} width={inner} height={inner} radius={inner / 2} style={dim ? { opacity: 0.45 } : undefined} />
          : children ?? <View style={{ width: size * 0.72, height: size * 0.72, borderRadius: size, borderWidth: 2, borderColor: '#E3E6EB' }} />}
      </View>
    </View>
  );
}

/** temele, ca bucăți de pânză */
export function ClothPicker({ value, onChange }: { value: ThemeId; onChange: (id: ThemeId) => void }) {
  const t = useTheme();
  const cur = THEME_LIST.find((x) => x.id === value) ?? THEME_LIST[0];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {THEME_LIST.map((x) => (
          <Pressable key={x.id} onPress={() => onChange(x.id)} accessibilityRole="radio" accessibilityLabel={tr(x.name)} aria-checked={x.id === value}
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
export function LineRow({ icon, title, sub, value, valueColor, onPress, right, last }: {
  icon?: IconName; title: string; sub?: string; value?: string; valueColor?: string; onPress?: () => void; right?: React.ReactNode; last?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.border, opacity: pressed ? 0.6 : 1 })}>
      {icon && <Icon name={icon} size={22} color={t.muted} />}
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
          <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={tr("Închide")}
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
        <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" aria-selected={o.value === value}
          style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: o.value === value ? t.primary : 'transparent' }}>
          <T style={{ fontSize: 18, fontWeight: '700' }} color={o.value === value ? t.text : t.muted}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}
