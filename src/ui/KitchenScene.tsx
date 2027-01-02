import React from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { tr } from '../i18n/tr';
import type { Equipment } from '../logic/types';
import { tick } from './haptics';
import { DISPLAY } from './kit';
import { ArtNode, DEFS, LABEL_AT, LAYERS } from './kitchen-art';

const TAGS: Record<string, React.ElementType> = {
  circle: Circle, defs: Defs, ellipse: Ellipse, g: G, linearGradient: LinearGradient,
  path: Path, pattern: Pattern, radialGradient: RadialGradient, rect: Rect, stop: Stop, text: SvgText,
};

/** ce n-ai rămâne doar trasat pe perete */
const TRACED = { fill: 'none', stroke: '#8A7F99', strokeWidth: 1.4, strokeDasharray: '4 4', opacity: 1 };

function draw([tag, props, kids]: ArtNode, key: number, traced: boolean): React.ReactNode {
  if (traced && tag === 'text') return null;
  const Tag = TAGS[tag];
  return (
    <Tag key={key} {...props} {...(traced && tag !== 'g' ? TRACED : null)}>
      {typeof kids === 'string' ? kids : kids?.map((k, i) => draw(k, i, traced))}
    </Tag>
  );
}

const NAME: Record<Equipment, string> = {
  plita: 'Plită', cuptor: 'Cuptor', microunde: 'Microunde', airfryer: 'Air fryer', blender: 'Blender',
  mixer: 'Mixer', robot: 'Robot', multicooker: 'Multicooker', grill: 'Grătar', toaster: 'Prăjitor',
};

/** zona de atins a fiecărui aparat: x, y, lățime, înălțime, în coordonatele desenului */
const HIT: Record<Equipment, [number, number, number, number]> = {
  blender: [30, 58, 70, 144], mixer: [108, 60, 116, 142], robot: [230, 52, 74, 150], toaster: [304, 60, 92, 142],
  microunde: [14, 230, 142, 122], airfryer: [162, 222, 92, 130], multicooker: [256, 222, 124, 130],
  plita: [18, 398, 196, 74], grill: [238, 390, 142, 82], cuptor: [20, 480, 192, 178],
};

const TOP = -60, W = 400, H = 720;
const pct = (v: number, of: number) => `${(v / of) * 100}%` as const;

/** bucătăria întreagă: atingi un aparat și îl ai */
export function KitchenScene({ value, onToggle }: { value: Equipment[]; onToggle: (e: Equipment) => void }) {
  return (
    <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', aspectRatio: W / H }}>
      <Svg width="100%" height="100%" viewBox={`0 ${TOP} ${W} ${H}`}>
        {draw(DEFS, 0, false)}
        {LAYERS.map((layer, i) => {
          const eq = layer.eq;
          const on = !eq || value.includes(eq);
          return (
            <G key={i}>
              {layer.nodes.map((n, j) => draw(n, j, !on))}
              {eq && (
                <SvgText x={LABEL_AT[eq][0]} y={LABEL_AT[eq][1]} textAnchor="middle" fontSize={14} fontFamily={DISPLAY} fill={on ? '#F6F0F6' : '#8A7F99'}>
                  {tr(NAME[eq])}
                </SvgText>
              )}
            </G>
          );
        })}
      </Svg>
      {(Object.keys(HIT) as Equipment[]).map((e) => {
        const [x, y, w, h] = HIT[e];
        return (
          <Pressable key={e} onPress={() => { tick(); onToggle(e); }}
            accessibilityRole="checkbox" accessibilityLabel={tr(NAME[e])} accessibilityState={{ checked: value.includes(e) }}
            style={({ pressed }) => ({ position: 'absolute', left: pct(x, W), top: pct(y - TOP, H), width: pct(w, W), height: pct(h, H), borderRadius: 14, backgroundColor: pressed ? 'rgba(255,255,255,0.08)' : 'transparent' })} />
        );
      })}
    </View>
  );
}
