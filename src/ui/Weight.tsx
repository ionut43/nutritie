import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path, Line as SvgLine } from 'react-native-svg';
import { fmtDate, fromISO, todayISO } from '../logic/dates';
import { adaptiveSuggestion, weeksToTarget, weightTrend } from '../logic/energy';
import { nf } from '../logic/format';
import type { Member, WeightEntry } from '../logic/types';
import { ownedBy, useStore } from '../store/useStore';
import { success } from './haptics';
import { Btn, Card, NumberField, Pill, Row, T, useTheme } from './kit';

/** greutatea: graficul, cântărirea de azi și ce spune ea despre ținta de calorii. Rămâne pe telefonul ăsta. */
export function WeightSection({ main }: { main: Member }) {
  const { weightLog: all, members, addWeight, removeWeight, adjustKcal } = useStore();
  const owner = members.find((m) => m.isMain)?.id;
  const log = all.filter((e) => ownedBy(main.id, owner, e.memberId));
  const [w, setW] = useState(main.weightKg);
  // greutatea s-a schimbat din altă parte (profil, cântărire ștearsă): câmpul pornește de la cea nouă
  const [base, setBase] = useState(main.weightKg);
  if (base !== main.weightKg) { setBase(main.weightKg); setW(main.weightKg); }
  const trend = weightTrend(log);
  const sug = adaptiveSuggestion(main, log);
  const eta = weeksToTarget(main);
  return (
    <View style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T v="h2">Greutate</T>
        {main.targetKg ? <T v="small">ținta {nf(main.targetKg)} kg{eta ? `, cam ${eta} săptămâni` : ''}</T> : null}
      </Row>
      <WeightChart log={log} target={main.targetKg} />
      {trend && <T v="small">Ultimele {trend.spanDays} zile: {trend.slope > 0 ? '+' : ''}{trend.slope.toFixed(2).replace('.', ',')} kg pe săptămână</T>}
      <NumberField value={w} onChange={setW} step={0.1} decimals={1} min={20} max={350} suffix="kg" />
      <Btn title="Salvează greutatea de azi" onPress={() => { addWeight(w); success(); }} />
      {log.length > 1 && (
        <Row wrap gap={6}>
          {[...log].reverse().slice(0, 5).map((e) => (
            <Pressable key={e.dateISO} onLongPress={() => removeWeight(e.dateISO)}>
              <Pill text={`${e.dateISO === todayISO() ? 'azi' : fmtDate(fromISO(e.dateISO))}: ${nf(e.kg)} kg`} />
            </Pressable>
          ))}
        </Row>
      )}
      {main.kcalAdjust !== 0 && (
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="small" style={{ flex: 1 }}>Ajustare din evoluția greutății: {main.kcalAdjust > 0 ? '+' : ''}{main.kcalAdjust} kcal</T>
          <Btn title="Anulează" small variant="ghost" onPress={() => adjustKcal(-main.kcalAdjust)} />
        </Row>
      )}
      {sug && (
        <Card style={{ gap: 8 }}>
          <T v="small">{sug.text}</T>
          {sug.delta !== 0 && <Btn title={`Aplică ${sug.delta > 0 ? '+' : ''}${sug.delta} kcal pe zi`} small onPress={() => adjustKcal(sug.delta)} />}
        </Card>
      )}
      <T v="small">Cântărește-te dimineața, de 2–3 ori pe săptămână. După 2 săptămâni îți spun dacă ținta trebuie ajustată.</T>
    </View>
  );
}

function WeightChart({ log, target }: { log: WeightEntry[]; target?: number }) {
  const t = useTheme();
  const [w, setW] = useState(300);
  const pts = log.slice(-30);
  if (pts.length < 2) return <T v="small">Graficul apare după a doua cântărire.</T>;
  const vals = pts.map((p) => p.kg).concat(target ? [target] : []);
  const min = Math.min(...vals) - 0.5;
  const max = Math.max(...vals) + 0.5;
  const H = 120;
  const x0 = new Date(pts[0].dateISO).getTime();
  const span = Math.max(1, new Date(pts[pts.length - 1].dateISO).getTime() - x0);
  const X = (iso: string) => 6 + ((new Date(iso).getTime() - x0) / span) * (w - 12);
  const Y = (kg: number) => 8 + (1 - (kg - min) / (max - min)) * (H - 16);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.dateISO).toFixed(1)},${Y(p.kg).toFixed(1)}`).join(' ');
  // tendința: media netezită, ca apa și sarea din ziua de ieri să nu păcălească cifra de azi
  let ema = pts[0].kg;
  const smooth = pts.map((p, i) => { ema = i ? ema + 0.3 * (p.kg - ema) : p.kg; return { iso: p.dateISO, kg: ema }; });
  const ds = smooth.map((p, i) => `${i ? 'L' : 'M'}${X(p.iso).toFixed(1)},${Y(p.kg).toFixed(1)}`).join(' ');
  return (
    <View style={{ gap: 6 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="h2">{nf(Math.round(smooth[smooth.length - 1].kg * 10) / 10)} kg <T v="small">tendința</T></T>
        <T v="small">{fmtDate(fromISO(pts[0].dateISO))} → {fmtDate(fromISO(pts[pts.length - 1].dateISO))}</T>
      </Row>
      <Svg width={w} height={H}>
        {target ? <SvgLine x1={0} x2={w} y1={Y(target)} y2={Y(target)} stroke={t.accent} strokeDasharray="5 5" strokeWidth={1.5} /> : null}
        <Path d={d} stroke={t.border} strokeWidth={1.5} fill="none" strokeLinejoin="round" />
        {pts.map((p) => <Circle key={p.dateISO} cx={X(p.dateISO)} cy={Y(p.kg)} r={3} fill={t.card} stroke={t.muted} strokeWidth={1.5} />)}
        <Path d={ds} stroke={t.primary} strokeWidth={3.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
      <T v="small">Linia albastră e tendința; punctele gri sunt cântăririle.{target ? ` Linia verde: greutatea dorită (${nf(target)} kg).` : ''}</T>
    </View>
  );
}
