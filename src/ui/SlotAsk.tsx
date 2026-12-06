import React, { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { RECIPE } from '../data/recipes';
import { mealLabel } from '../logic/planner';
import type { Slot } from '../logic/types';
import { eatenKey, planForDate, useActiveMember, useStore } from '../store/useStore';
import { tick } from './haptics';
import { Btn, DISPLAY, Icon, Segmented, T, useTheme, type IconName } from './kit';

/** ce masă a fost: unde pun mâncarea în ziua ta și dacă ține locul mesei din plan */
export type SlotChoice = { slot?: Slot; desert?: boolean; extra?: boolean };
type Opt = 'mic_dejun' | 'gustare' | 'pranz' | 'cina' | 'desert';

const OPTS: { id: Opt; label: string; icon: IconName; color: (t: ReturnType<typeof useTheme>) => string }[] = [
  { id: 'mic_dejun', label: 'Mic dejun', icon: 'cafe-outline', color: (t) => t.warn },
  { id: 'gustare', label: 'Gustare', icon: 'nutrition-outline', color: (t) => t.accent },
  { id: 'pranz', label: 'Prânz', icon: 'restaurant-outline', color: (t) => t.heat },
  { id: 'cina', label: 'Cină', icon: 'moon-outline', color: (t) => t.arcMid },
  { id: 'desert', label: 'Desert', icon: 'ice-cream-outline', color: (t) => t.primary },
];

/** gustarea merge la gustarea de dimineață sau de după-amiază, după oră și după mesele tale */
function snackSlot(slots: Slot[], hour: number): Slot {
  if (slots.includes('gustare1') && (hour < 12 || !slots.includes('gustare2'))) return 'gustare1';
  return 'gustare2';
}

/**
 * Întrebarea „Ce masă a fost?”, de fiecare dată când adaugi ceva (poză, scris, cod de bare).
 * Nimic nu e ales dinainte. Dacă la masa aleasă e ceva în plan, te mai întreabă: în locul ei sau pe lângă ea.
 *   const [askSlot, slotSheet] = useSlotAsk(dateISO);  …  askSlot((c) => addFood({ …, ...c }));  …  {slotSheet}
 */
export function useSlotAsk(dateISO: string): [(then: (c: SlotChoice) => void, preset?: Opt) => void, React.ReactNode] {
  const [pending, setPending] = useState<{ then: (c: SlotChoice) => void; preset?: Opt } | null>(null);
  const ask = useCallback((then: (c: SlotChoice) => void, preset?: Opt) => setPending({ then, preset }), []);
  const node = pending ? (
    <SlotSheet key="slot-ask" dateISO={dateISO} preset={pending.preset} onClose={() => setPending(null)}
      onDone={(c) => { const f = pending.then; setPending(null); f(c); }} />
  ) : null;
  return [ask, node];
}

function SlotSheet({ dateISO, preset, onClose, onDone }: { dateISO: string; preset?: Opt; onClose: () => void; onDone: (c: SlotChoice) => void }) {
  const t = useTheme();
  const { settings, plans } = useStore();
  const main = useActiveMember();
  const [opt, setOpt] = useState<Opt | null>(preset ?? null);
  const [mode, setMode] = useState<'locul' | 'langa'>('locul');
  const slot: Slot | undefined = opt === 'gustare' ? snackSlot(settings.slots, new Date().getHours()) : opt && opt !== 'desert' ? opt : undefined;
  // ce era în plan la masa aleasă (și n-ai bifat-o încă)
  const found = main ? planForDate(plans, dateISO) : undefined;
  const planned = found && slot && main ? found.plan.meals.find((m) => m.day === found.day && m.slot === slot && m.shares.some((x) => x.memberId === main.id)) : undefined;
  const plannedOpen = planned && main && found && !found.plan.eaten.includes(eatenKey(main.id, planned.day, planned.slot)) ? planned : undefined;
  const pName = plannedOpen ? RECIPE[plannedOpen.recipeId]?.name : undefined;
  const label = opt === 'desert' ? 'desert' : slot ? mealLabel(slot).toLowerCase() : '';
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
        <Pressable style={{ backgroundColor: t.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 34, gap: 14 }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.border, alignSelf: 'center' }} />
          <View style={{ gap: 4 }}>
            <T v="h2">Ce masă a fost?</T>
            <T v="small">Alege una ca s-o pun la locul ei în ziua ta.</T>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {OPTS.map((o) => {
              const on = opt === o.id;
              const c = o.color(t);
              return (
                <Pressable key={o.id} onPress={() => { tick(); setOpt(o.id); }} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={({ pressed }) => [st.tile, { width: o.id === 'desert' ? '100%' : '48%', backgroundColor: on ? t.primarySoft : t.chip,
                    borderColor: on ? t.primary : 'transparent', transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
                  <View style={[st.ic, { backgroundColor: on ? c : t.bg }]}>
                    <Icon name={o.icon} size={20} color={on ? t.onPrimary : c} />
                  </View>
                  <T style={{ fontFamily: DISPLAY, fontSize: 16 }}>{o.label}</T>
                </Pressable>
              );
            })}
          </View>
          {opt === 'desert' && <T v="small">Desertul se adaugă pe lângă mese, nu înlocuiește nimic din plan.</T>}
          {pName && (
            <View style={{ backgroundColor: t.bg, borderRadius: 16, padding: 12, gap: 8 }}>
              <T v="small" color={t.text}>La {label} aveai în plan <T v="small" color={t.text} style={{ fontWeight: '700' }}>{pName.toLowerCase()}</T>.</T>
              <Segmented options={[{ label: 'În locul ei', value: 'locul' }, { label: 'Pe lângă ea', value: 'langa' }]} value={mode} onChange={setMode} />
            </View>
          )}
          <Btn title={opt ? `Adaugă la ${label}` : 'Alege masa'} disabled={!opt}
            onPress={() => opt && onDone(opt === 'desert' ? { desert: true } : { slot, extra: !!pName && mode === 'langa' })} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const st = StyleSheet.create({
  tile: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, borderWidth: 2 },
  ic: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
