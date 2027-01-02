import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import { useSafeKeepAwake as useKeepAwake } from './keepAwake';
import React, { useEffect, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Animated, Modal, PanResponder, Pressable, ScrollView, Share, View } from 'react-native';
import { AISLE_LABEL, AISLE_ORDER, ING } from '../data/ingredients';
import { addDays, fmtDate, fromISO, toISO, weekdayMon } from '../logic/dates';
import { fmtPackage, fmtQty, fmtRon } from '../logic/format';
import BUNDLED0 from '../data/prices_live.json';
import { compareStores, priceAt, priceSource, splitCost, STORE, type StoreId, type StorePrices } from '../logic/stores';
import { foodSpent, type ShoppingItem } from '../logic/types';
import { useStore } from '../store/useStore';
import { Btn, Card, Chip, DISPLAY, Empty, Icon, NumberField, Pill, Row, Screen, Section, T, useTheme } from './kit';
import { success, tick } from './haptics';
import { LivePricesCard } from './LivePricesCard';
import { LineRow } from './table';
import { useToday } from './useToday';

/** zona prețurilor venite cu aplicația */
const BUNDLED = BUNDLED0 as { area?: { name: string } };

export function ShoppingView({ header }: { header: React.ReactNode }) {
  const t = useTheme();
  const router = useRouter();
  const { plans, toggleShopItem, buyItems, addPantry, settings, prices, storePrices, setPlanStore, spend, toggleBasic, livePrices } = useStore();
  const [detail, setDetail] = useState<ShoppingItem | null>(null);
  const today = useToday();
  const active = Object.values(plans)
    .filter((p) => toISO(addDays(fromISO(p.startISO), 6)) >= today)
    .sort((a, b) => a.startISO.localeCompare(b.startISO));
  const [sel, setSel] = useState<string | undefined>();
  const [storePick, setStorePick] = useState(false);
  const [paying, setPaying] = useState<{ ids: string[]; est: number } | null>(null);
  const [done, setDone] = useState<number | null | undefined>(undefined);
  const [big, setBig] = useState(false);
  const [menu, setMenu] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const plan = active.find((p) => p.id === sel) ?? active.find((p) => p.shopping.some((s) => s.packages > 0)) ?? active[0];

  const monday = toISO(addDays(fromISO(today), -weekdayMon(new Date())));
  const spentWeek = spend.filter((s) => s.dateISO >= monday).reduce((a, s) => a + foodSpent(s), 0);

  if (!plan) {
    return (
      <Screen>
        {header}
        <Card><Empty icon="basket" title="Nicio listă încă" text="Lista se face automat din planul săptămânii, la magazinul tău."
          action={<Btn title="Fă planul" icon="sparkles" onPress={() => router.push('/bucatarii')} />} /></Card>
      </Screen>
    );
  }

  const store: StoreId = plan.store ?? settings.mainStore ?? 'lidl';
  const myStores = (settings.stores?.length ? settings.stores : [store]).includes(store) ? (settings.stores ?? [store]) : [...(settings.stores ?? []), store];
  const items = plan.shopping.filter((s) => s.packages > 0);
  const fromPantryOnly = plan.shopping.filter((s) => s.packages === 0 && s.fromPantryG > 0);
  const priceOf = (s: ShoppingItem) => s.packages * priceAt(s.ingId, store, prices, storePrices);
  const checked = items.filter((s) => s.checked);
  const todo = items.filter((s) => !s.checked);
  const total = items.reduce((a, s) => a + priceOf(s), 0);
  const inCart = checked.reduce((a, s) => a + priceOf(s), 0);
  const byAisle = AISLE_ORDER.map((a) => ({ a, list: todo.filter((s) => ING[s.ingId]?.aisle === a) })).filter((x) => x.list.length);
  // compar magazinele tale; dacă ai ales doar unul, și pe cele mari de lângă
  const rivals: StoreId[] = myStores.length > 1 ? myStores : [...new Set<StoreId>([...myStores, 'lidl', 'penny', 'kaufland', 'auchan', 'carrefour', 'mega'])];
  const cmp = compareStores(items, rivals, prices, storePrices);
  const cheapest = cmp[0];
  const { real, est } = splitCost(items, store, prices, storePrices);
  const guess = (s: ShoppingItem) => priceSource(s.ingId, store, storePrices) === 'estimat';
  const city = (livePrices?.area ?? BUNDLED.area)?.name?.split(',')[0];
  const pay = () => setPaying(checked.length ? { ids: checked.map((s) => s.ingId), est: inCart } : { ids: items.map((s) => s.ingId), est: total });

  const shareList = () => {
    const all = AISLE_ORDER.map((a) => ({ a, list: items.filter((s) => ING[s.ingId]?.aisle === a) })).filter((x) => x.list.length);
    const lines = all.map(({ a, list }) => `${tr(AISLE_LABEL[a])}:\n${list.map((s) => `${s.checked ? '✓' : '☐'} ${tr(ING[s.ingId].name)} – ${tr(fmtPackage(s.ingId, s.packages))}`).join('\n')}`);
    Share.share({ message: `${tr(`Cumpărături la ${STORE[store].name} (${fmtDate(fromISO(plan.startISO))}):`)}\n\n${lines.join('\n\n')}\n\n${tr(`Total estimat: ${fmtRon(total)}`)}` });
  };
  const toggle = (id: string) => { tick(); toggleShopItem(plan.id, id); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: 28, gap: 16 }} showsVerticalScrollIndicator={false}>
      {/* ești în magazin: ecranul nu se stinge cât mai ai ceva de luat */}
      {checked.length > 0 && todo.length > 0 && <KeepAwake />}
      {header}
      {done !== undefined && (
        <Card tone="accent" onPress={() => setDone(undefined)} style={{ gap: 6, padding: 18 }}>
          <Row gap={10}><Icon name="checkmark-done-circle" color={t.accent} size={30} /><T v="h2">Cumpărături gata</T></Row>
          <T color={t.text}>
            {done == null ? 'Ce ai luat a intrat în cămară.'
              : spentWeek <= settings.budgetRon
                ? `Ai plătit ${fmtRon(done)} și totul a intrat în cămară. Săptămâna asta ești cu ${fmtRon(settings.budgetRon - spentWeek)} sub buget.`
                : `Ai plătit ${fmtRon(done)} și totul a intrat în cămară. Săptămâna asta ai trecut de buget cu ${fmtRon(spentWeek - settings.budgetRon)}.`}
          </T>
        </Card>
      )}
      {active.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {active.map((p) => <Chip key={p.id} label={`Săpt. ${fmtDate(fromISO(p.startISO))}`} selected={p.id === plan.id} onPress={() => setSel(p.id)} />)}
        </ScrollView>
      )}

      <View style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable onPress={() => setStorePick(true)} accessibilityRole="button" accessibilityLabel={tr('Compară magazinele')} style={({ pressed }) => ({ flex: 1, minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
            <T v="h1" style={{ fontSize: 28, lineHeight: 34 }}>{STORE[store].name}, {fmtRon(total)}</T>
          </Pressable>
          <Pressable onPress={() => { tick(); setMenu(true); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={tr('Bon, comparație, trimite lista')} style={{ width: 46, height: 46, alignItems: 'flex-end', justifyContent: 'center' }}>
            <Icon name="ellipsis-horizontal" size={26} color={t.muted} />
          </Pressable>
        </Row>
        {items.length > 0 && (
          <>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: t.arcGhost, overflow: 'hidden' }}>
              <View style={{ width: `${total ? Math.round((real / total) * 100) : 0}%`, height: 10, backgroundColor: t.primary }} />
            </View>
            <T v="small" style={{ fontSize: 15, lineHeight: 20 }}>
              {real < 1 ? 'Toate prețurile sunt estimate (~)'
                : est < 1 ? `Toate prețurile sunt din ${city ?? 'magazin'}`
                  : city ? `${fmtRon(real)} prețuri din ${city}, ~${fmtRon(est)} estimați` : `${fmtRon(real)} prețuri reale, ~${fmtRon(est)} estimați`}
            </T>
          </>
        )}
        {cheapest && cheapest.store !== store && cheapest.cost < total - 5 && checked.length === 0 && (
          <Pressable onPress={() => setPlanStore(plan.id, cheapest.store)} hitSlop={6}>
            <T v="small" color={t.text} style={{ fontSize: 15, lineHeight: 20 }}>La {STORE[cheapest.store].name} ar ieși {fmtRon(cheapest.cost)}. <T v="small" color={t.primary} style={{ fontSize: 15, fontWeight: '700' }}>Mută lista acolo</T></T>
          </Pressable>
        )}
      </View>

      {items.length === 0 ? (
        <Card tone="accent">
          <Empty icon="checkmark-done" title="Ai tot ce îți trebuie" text="Toate ingredientele pentru plan sunt în cămară." />
        </Card>
      ) : byAisle.map(({ a, list }) => (
        <View key={a}>
          <T v="h3" style={big ? { fontSize: 22 } : undefined}>{AISLE_LABEL[a]}</T>
          {list.map((s) => (
            <SwipeRow key={s.ingId} s={s} big={big} price={priceOf(s)} guess={guess(s)} onToggle={() => toggle(s.ingId)} onDetail={() => setDetail(s)} />
          ))}
        </View>
      ))}

      {todo.length > 0 && <T v="small">Atinge cercul ca să pui produsul în coș, sau numele ca să vezi prețul la fiecare magazin.</T>}

      {checked.length > 0 && (
        <View style={{ gap: 6 }}>
          <Pressable onPress={() => setShowCart(!showCart)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="checkmark" color={t.primary} size={22} />
            <T style={{ flex: 1, fontFamily: DISPLAY }}>{checked.length} {checked.length === 1 ? 'produs' : 'produse'} în coș</T>
            <Icon name={showCart ? 'chevron-up' : 'chevron-down'} color={t.muted} size={18} />
          </Pressable>
          {showCart && checked.map((s) => (
            <SwipeRow key={s.ingId} s={s} big={big} price={priceOf(s)} guess={guess(s)} onToggle={() => toggle(s.ingId)} onDetail={() => setDetail(s)} />
          ))}
        </View>
      )}

      {items.length > 0 && checked.length === 0 && <Btn title="Am luat tot" icon="checkmark" variant="secondary" onPress={pay} />}

      {((plan.basics?.length ?? 0) > 0 || (plan.addBasics?.length ?? 0) > 0) && (
        <Section title="De obicei le ai acasă" sub="Nu sunt pe listă și nici în cost. Atinge ce-ți lipsește și îl adaug.">
          <Row wrap>
            {[...(plan.basics ?? []).map((b) => b.ingId), ...(plan.addBasics ?? [])].map((id) => (
              <Chip key={id} label={ING[id]?.name ?? id} selected={plan.addBasics?.includes(id)} icon={plan.addBasics?.includes(id) ? 'checkmark' : 'add'}
                onPress={() => toggleBasic(plan.id, id)} />
            ))}
          </Row>
        </Section>
      )}

      {plan.staples.length > 0 && (
        <Section title="Condimente" sub="Atinge ce ai deja, ca să nu mai apară.">
          <Row wrap>
            {plan.staples.map((s) => (
              <Chip key={s.ingId} label={ING[s.ingId].name} icon="add" onPress={() => addPantry(s.ingId, ING[s.ingId].pkg, 365)} />
            ))}
          </Row>
        </Section>
      )}

      {fromPantryOnly.length > 0 && (
        <Section title="Folosești din cămară">
          <T v="small" color={t.text}>{fromPantryOnly.map((s) => `${ING[s.ingId].name} (${fmtQty(s.ingId, s.fromPantryG)})`).join(', ')}</T>
        </Section>
      )}

    </ScrollView>

      {/* suma din coș rămâne la vedere cât umbli prin magazin */}
      {checked.length > 0 && (
        <View style={{ backgroundColor: t.ink, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingVertical: 10 }}>
          <View style={{ flex: 1 }}>
            <T color={t.bg} style={{ fontSize: 16, lineHeight: 28 }}><T color={t.bg} style={{ fontFamily: DISPLAY, fontSize: 24, lineHeight: 28 }}>{fmtRon(inCart)}</T> în coș</T>
            <T color={t.bg} style={{ fontSize: 14, lineHeight: 19, opacity: 0.8 }}>
              {todo.length ? `${checked.length} din ${items.length}, rămân ${todo.some(guess) ? '~' : ''}${fmtRon(total - inCart)}` : 'Ai luat tot de pe listă'}
            </T>
          </View>
          <Pressable onPress={() => { tick(); pay(); }} accessibilityRole="button"
            style={({ pressed }) => ({ minHeight: 46, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 23, backgroundColor: t.bg, opacity: pressed ? 0.8 : 1 })}>
            <T color={t.text} style={{ fontFamily: DISPLAY, fontSize: 16 }}>Am plătit</T>
          </Pressable>
        </View>
      )}

      <Sheet visible={menu} onClose={() => setMenu(false)}>
        <T v="h1">Lista de la {STORE[store].name}</T>
        <View>
          <LineRow title="Fă o poză bonului" sub="prețurile și suma se completează singure" onPress={() => { setMenu(false); router.push({ pathname: '/scanare', params: { mode: 'bon' } }); }} />
          <LineRow title="Compară magazinele" sub="cât costă lista ta la fiecare" onPress={() => { setMenu(false); setTimeout(() => setStorePick(true), 250); }} />
          <LineRow title="Trimite lista" sub="pe WhatsApp, pe mail sau unde vrei" onPress={() => { setMenu(false); setTimeout(shareList, 250); }} />
          <LineRow title={big ? 'Scris normal' : 'Scris mare'} sub="se citește mai ușor în magazin" onPress={() => { setBig(!big); setMenu(false); }} last />
        </View>
      </Sheet>
      <StorePicker visible={storePick} onClose={() => setStorePick(false)} options={cmp} current={store}
        onPick={(st) => { setPlanStore(plan.id, st); tick(); }} onManage={() => { setStorePick(false); router.push('/magazine'); }} />
      <PriceDetail item={detail} stores={cmp.map((x) => x.store)} store={store} prices={prices} storePrices={storePrices} onClose={() => setDetail(null)} />
      <PaidModal value={paying} onClose={() => setPaying(null)} store={store}
        onConfirm={(amount) => {
          if (paying) buyItems(plan.id, paying.ids, amount);
          success();
          setDone(amount ?? null);
          setPaying(null);
        }} />
    </SafeAreaView>
  );
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

/** de unde știu prețul unui produs la magazinul ăsta */
const FROM = { bon: 'de pe bonul tău', magazin: 'Monitorul Prețurilor', estimat: 'preț estimat' } as const;
const priceFrom = (id: string, store: StoreId, sp: StorePrices) => FROM[priceSource(id, store, sp)];

/** un produs: numele arată prețul la fiecare magazin; prețul și cercul din dreapta (la degetul mare) îl pun în coș, la fel și trasul spre dreapta */
function SwipeRow({ s, price, guess, big, onToggle, onDetail }: { s: ShoppingItem; price: number; guess: boolean; big: boolean; onToggle: () => void; onDetail: () => void }) {
  const t = useTheme();
  const i = ING[s.ingId];
  const x = useState(() => new Animated.Value(0))[0];
  const onToggleRef = useRef(onToggle);
  useEffect(() => { onToggleRef.current = onToggle; });
  const pan = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => x.setValue(Math.max(0, g.dx)),
    onPanResponderRelease: (_, g) => {
      if (g.dx > 90) {
        Animated.timing(x, { toValue: 400, duration: 160, useNativeDriver: true }).start(() => { x.setValue(0); onToggleRef.current(); });
      } else Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 7 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
  }))[0];
  const dot = big ? 40 : 34;
  return (
    <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }], flexDirection: 'row', alignItems: 'stretch', minHeight: big ? 78 : 66, borderBottomWidth: 1, borderBottomColor: t.border }}>
      <Pressable onPress={onDetail} accessibilityRole="button" style={{ flex: 1, justifyContent: 'center', paddingVertical: 8 }}>
        <T numberOfLines={2} color={s.checked ? t.muted : t.text} style={{ fontSize: big ? 23 : 19, lineHeight: big ? 28 : 24, fontWeight: '600', textDecorationLine: s.checked ? 'line-through' : 'none' }}>{i.name}</T>
        <T color={t.muted} numberOfLines={2} style={{ fontSize: big ? 19 : 16, lineHeight: big ? 24 : 21 }}>{fmtPackage(s.ingId, s.packages)}{s.fromPantryG > 0 ? `, ai deja ${fmtQty(s.ingId, s.fromPantryG)}` : ''}</T>
      </Pressable>
      <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityLabel={tr(i.name)} accessibilityState={{ checked: s.checked }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 14 }}>
        <T style={{ fontFamily: DISPLAY, fontSize: big ? 20 : 18, fontVariant: ['tabular-nums'] }}>{guess ? '~' : ''}{fmtRon(price)}</T>
        <View style={{ width: dot, height: dot, borderRadius: dot / 2, borderWidth: 2.5, borderColor: s.checked ? t.primary : t.muted, backgroundColor: s.checked ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {s.checked && <Icon name="checkmark" color={t.onPrimary} size={20} />}
        </View>
      </Pressable>
    </Animated.View>
  );
}

function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
        <Pressable style={{ backgroundColor: t.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '88%' }}>
          <ScrollView contentContainerStyle={{ padding: 24, gap: 12, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** același produs, la fiecare magazin */
function PriceDetail({ item, stores, store, prices, storePrices, onClose }: { item: ShoppingItem | null; stores: StoreId[]; store: StoreId; prices: Record<string, number>; storePrices: StorePrices; onClose: () => void }) {
  const t = useTheme();
  const [last, setLast] = useState<ShoppingItem | null>(null);
  useEffect(() => { if (item) setLast(item); }, [item]);
  const s = item ?? last;
  if (!s) return null;
  const rows = stores.map((id) => ({ id, cost: s.packages * priceAt(s.ingId, id, prices, storePrices) })).sort((a, b) => a.cost - b.cost);
  return (
    <Sheet visible={!!item} onClose={onClose}>
      <T v="h1">{ING[s.ingId].name}</T>
      <T v="small" style={{ fontSize: 15 }}>{fmtPackage(s.ingId, s.packages)}</T>
      <View>
        {rows.map((r, k) => (
          <LineRow key={r.id} title={STORE[r.id].name} sub={priceFrom(r.id === store ? s.ingId : s.ingId, r.id, storePrices)} last={k === rows.length - 1}
            right={<T style={{ fontFamily: DISPLAY, fontSize: 18 }} color={k === 0 ? t.primary : t.text}>{fmtRon(r.cost)}</T>} />
        ))}
      </View>
    </Sheet>
  );
}

function StorePicker({ visible, onClose, options, current, onPick, onManage }: {
  visible: boolean; onClose: () => void; options: { store: StoreId; cost: number; known: number }[]; current: StoreId;
  onPick: (s: StoreId) => void; onManage: () => void;
}) {
  const t = useTheme();
  const min = Math.min(...options.map((o) => o.cost));
  return (
    <Sheet visible={visible} onClose={onClose}>
      <T v="h1">Unde cumperi?</T>
      <T v="small" style={{ fontSize: 15 }}>Cât costă lista ta la fiecare magazin</T>
      <View>
        {options.map((o) => {
          const on = o.store === current;
          return (
            <Pressable key={o.store} onPress={() => onPick(o.store)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.border }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 7 : 2, borderColor: on ? t.primary : t.muted }} />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: DISPLAY, fontSize: 18 }}>{STORE[o.store].name}</T>
                {o.known > 0 && <T v="small" style={{ fontSize: 13, lineHeight: 17 }}>{o.known} {o.known === 1 ? 'preț' : 'prețuri'} de pe bonurile tale</T>}
              </View>
              <T v="small">{o.cost <= min + 0.5 ? 'cel mai ieftin' : `+${fmtRon(o.cost - min)}`}</T>
              <T style={{ fontFamily: DISPLAY, fontSize: 18 }}>{fmtRon(o.cost)}</T>
            </Pressable>
          );
        })}
      </View>
      <T v="h3" style={{ marginTop: 6 }}>De unde vin prețurile</T>
      <LivePricesCard />
      <Btn title="Alege magazinele tale" variant="ghost" small icon="storefront-outline" onPress={onManage} />
    </Sheet>
  );
}

function PaidModal({ value, onClose, onConfirm, store }: { value: { ids: string[]; est: number } | null; onClose: () => void; onConfirm: (amount?: number) => void; store: StoreId }) {
  const t = useTheme();
  const [amount, setAmount] = useState(0);
  const est = value?.est ?? 0;
  useEffect(() => { setAmount(Math.round(est)); }, [est]);
  return (
    <Modal visible={!!value} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
        <Pressable style={{ backgroundColor: t.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 14, paddingBottom: 34 }}>
          <T v="h2">Cât ai plătit?</T>
          <T v="small">Produsele intră în cămară. Suma intră la cheltuielile săptămânii, la {STORE[store].name}. Estimarea era {fmtRon(est)}.</T>
          <NumberField value={amount} onChange={setAmount} step={5} min={0} max={100000} suffix="lei" decimals={2} />
          <Row>
            <Btn title="Nu știu" variant="secondary" onPress={() => onConfirm(undefined)} style={{ flex: 1 }} />
            <Btn title="Salvează" icon="checkmark" onPress={() => onConfirm(amount)} style={{ flex: 2 }} />
          </Row>
          <Row gap={6}><Pill text="Sfat" icon="bulb" color={t.warn} bg={t.warnSoft} /><T v="small" style={{ flex: 1 }}>Scanează bonul: suma și prețurile se completează singure.</T></Row>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
