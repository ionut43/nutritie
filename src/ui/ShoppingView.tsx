import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import { useSafeKeepAwake as useKeepAwake } from './keepAwake';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, PanResponder, Pressable, ScrollView, Share, View } from 'react-native';
import { AISLE_LABEL, AISLE_ORDER, ING } from '../data/ingredients';
import { addDays, fmtDate, fromISO, todayISO, toISO, weekdayMon } from '../logic/dates';
import { fmtPackage, fmtQty, fmtRon } from '../logic/format';
import { compareStores, livePrice, priceAt, STORE, type StoreId, type StorePrices } from '../logic/stores';
import { foodSpent, type ShoppingItem } from '../logic/types';
import { useStore } from '../store/useStore';
import { Btn, Card, Chip, DISPLAY, Empty, Icon, IconBtn, NumberField, Pill, Row, Section, T, useTheme } from './kit';
import { success, tick } from './haptics';
import { liveDate, LivePricesCard } from './LivePricesCard';
import { LineRow } from './table';

export function ShoppingView() {
  const t = useTheme();
  const router = useRouter();
  const { plans, toggleShopItem, buyItems, addPantry, settings, prices, storePrices, setPlanStore, spend, toggleBasic, livePrices } = useStore();
  const [detail, setDetail] = useState<ShoppingItem | null>(null);
  const today = todayISO();
  const active = Object.values(plans)
    .filter((p) => toISO(addDays(fromISO(p.startISO), 6)) >= today)
    .sort((a, b) => a.startISO.localeCompare(b.startISO));
  const [sel, setSel] = useState<string | undefined>();
  const [storePick, setStorePick] = useState(false);
  const [paying, setPaying] = useState<{ ids: string[]; est: number } | null>(null);
  const [done, setDone] = useState<number | null | undefined>(undefined);
  const [shopMode, setShopMode] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const plan = active.find((p) => p.id === sel) ?? active.find((p) => p.shopping.some((s) => s.packages > 0)) ?? active[0];

  const monday = toISO(addDays(fromISO(today), -weekdayMon(new Date())));
  const spentWeek = spend.filter((s) => s.dateISO >= monday).reduce((a, s) => a + foodSpent(s), 0);

  if (!plan) {
    return (
      <Card>
        <Empty icon="basket" title="Nicio listă încă" text="Lista se face automat din planul săptămânii, la magazinul tău."
          action={<Btn title="Fă planul" icon="sparkles" onPress={() => router.push('/saptamana')} />} />
      </Card>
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

  const shareList = () => {
    const all = AISLE_ORDER.map((a) => ({ a, list: items.filter((s) => ING[s.ingId]?.aisle === a) })).filter((x) => x.list.length);
    const lines = all.map(({ a, list }) => `${tr(AISLE_LABEL[a])}:\n${list.map((s) => `${s.checked ? '✓' : '☐'} ${tr(ING[s.ingId].name)} – ${tr(fmtPackage(s.ingId, s.packages))}`).join('\n')}`);
    Share.share({ message: `${tr(`Cumpărături la ${STORE[store].name} (${fmtDate(fromISO(plan.startISO))}):`)}\n\n${lines.join('\n\n')}\n\n${tr(`Total estimat: ${fmtRon(total)}`)}` });
  };
  const toggle = (id: string) => { tick(); toggleShopItem(plan.id, id); };

  return (
    <View style={{ gap: 16 }}>
      {shopMode && <KeepAwake />}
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

      {/* unde cumperi, cât costă, cât e deja în coș; de aici compari magazinele și actualizezi prețurile */}
      <Pressable onPress={() => setStorePick(true)} accessibilityRole="button" style={({ pressed }) => ({ gap: 10, opacity: pressed ? 0.7 : 1 })}>
        <Row gap={10}>
          <View style={{ flex: 1, gap: 1 }}>
            <T v="h1" style={{ fontSize: 24 }}>{STORE[store].name}, {fmtRon(total)}</T>
            <T v="small">{checked.length ? `${fmtRon(inCart)} în coș, ${checked.length} din ${items.length} produse` : `${items.length} ${items.length === 1 ? 'produs' : 'produse'}`}. {priceDay(livePrices?.fetchedAt)}</T>
          </View>
          <T color={t.primary} style={{ fontFamily: DISPLAY }}>Compară</T>
          <Icon name="chevron-forward" size={16} color={t.primary} />
        </Row>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: t.arcTrack, overflow: 'hidden' }}>
          <View style={{ width: `${items.length ? (checked.length / items.length) * 100 : 0}%`, height: 6, borderRadius: 3, backgroundColor: t.primary }} />
        </View>
      </Pressable>

      {cheapest && cheapest.store !== store && cheapest.cost < total - 5 && !shopMode && (
        <Pressable onPress={() => setPlanStore(plan.id, cheapest.store)} hitSlop={6}>
          <T v="small" color={t.text}>La {STORE[cheapest.store].name} ar ieși {fmtRon(cheapest.cost)}. <T v="small" color={t.primary} style={{ fontWeight: '700' }}>Mută lista acolo</T></T>
        </Pressable>
      )}

      <Row>
        <Btn title="Poză bon" icon="camera-outline" small variant="outline" onPress={() => router.push({ pathname: '/scanare', params: { mode: 'bon' } })} style={{ flex: 1 }} />
        <Btn title={shopMode ? 'Ieși' : 'În magazin'} icon="cart-outline" small variant={shopMode ? 'primary' : 'outline'} onPress={() => setShopMode(!shopMode)} style={{ flex: 1 }} />
        <IconBtn icon="share-outline" onPress={shareList} tone="clear" />
      </Row>

      {items.length === 0 ? (
        <Card tone="accent">
          <Empty icon="checkmark-done" title="Ai tot ce îți trebuie" text="Toate ingredientele pentru plan sunt în cămară." />
        </Card>
      ) : byAisle.map(({ a, list }) => (
        <View key={a}>
          <T v="h3" style={shopMode ? { fontSize: 22 } : undefined}>{AISLE_LABEL[a]}</T>
          {list.map((s) => (
            <SwipeRow key={s.ingId} s={s} big={shopMode} price={priceOf(s)} from={priceFrom(s.ingId, store, storePrices)} onToggle={() => toggle(s.ingId)} onDetail={() => setDetail(s)} />
          ))}
        </View>
      ))}

      {todo.length > 0 && <T v="small">Atinge cercul ca să-l pui în coș. Atinge produsul ca să vezi prețul la fiecare magazin.</T>}

      {checked.length > 0 && (
        <View style={{ gap: 6 }}>
          <Pressable onPress={() => setShowCart(!showCart)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="checkmark" color={t.primary} size={22} />
            <T style={{ flex: 1, fontFamily: DISPLAY }}>{checked.length} {checked.length === 1 ? 'produs' : 'produse'} în coș</T>
            <Icon name={showCart ? 'chevron-up' : 'chevron-down'} color={t.muted} size={18} />
          </Pressable>
          {showCart && checked.map((s) => (
            <SwipeRow key={s.ingId} s={s} big={shopMode} price={priceOf(s)} from={priceFrom(s.ingId, store, storePrices)} onToggle={() => toggle(s.ingId)} onDetail={() => setDetail(s)} />
          ))}
        </View>
      )}

      {items.length > 0 && (
        <Row>
          <Btn title={checked.length === items.length ? 'Am terminat cumpărăturile' : checked.length ? `Am plătit ce e în coș (${checked.length})` : 'Am luat tot'} icon="checkmark"
            variant={checked.length ? 'primary' : 'secondary'}
            onPress={() => setPaying(checked.length ? { ids: checked.map((s) => s.ingId), est: inCart } : { ids: items.map((s) => s.ingId), est: total })} style={{ flex: 1 }} />
        </Row>
      )}

      {!shopMode && ((plan.basics?.length ?? 0) > 0 || (plan.addBasics?.length ?? 0) > 0) && (
        <Section title="De obicei le ai acasă" sub="Nu sunt pe listă și nici în cost. Atinge ce-ți lipsește și îl adaug.">
          <Row wrap>
            {[...(plan.basics ?? []).map((b) => b.ingId), ...(plan.addBasics ?? [])].map((id) => (
              <Chip key={id} label={ING[id]?.name ?? id} selected={plan.addBasics?.includes(id)} icon={plan.addBasics?.includes(id) ? 'checkmark' : 'add'}
                onPress={() => toggleBasic(plan.id, id)} />
            ))}
          </Row>
        </Section>
      )}

      {!shopMode && plan.staples.length > 0 && (
        <Section title="Condimente" sub="Atinge ce ai deja, ca să nu mai apară.">
          <Row wrap>
            {plan.staples.map((s) => (
              <Chip key={s.ingId} label={ING[s.ingId].name} icon="add" onPress={() => addPantry(s.ingId, ING[s.ingId].pkg, 365)} />
            ))}
          </Row>
        </Section>
      )}

      {!shopMode && fromPantryOnly.length > 0 && (
        <Section title="Folosești din cămară">
          <T v="small" color={t.text}>{fromPantryOnly.map((s) => `${ING[s.ingId].name} (${fmtQty(s.ingId, s.fromPantryG)})`).join(', ')}</T>
        </Section>
      )}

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
    </View>
  );
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
/** din ce zi sunt prețurile */
const priceDay = (iso?: string) => {
  const own = iso ?? liveDate();
  if (!own) return 'Prețuri estimate';
  const d = new Date(own);
  return own.slice(0, 10) === todayISO() ? 'Prețuri de azi' : `Prețuri din ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
/** de unde știu prețul unui produs la magazinul ăsta */
const priceFrom = (id: string, store: StoreId, sp: StorePrices) => (sp[store]?.[id] !== undefined ? 'de pe bonul tău' : livePrice(id, store) !== undefined ? 'Monitorul Prețurilor' : 'preț estimat');

/** un produs: cercul îl pune în coș (sau îl tragi spre dreapta), restul rândului arată prețul la fiecare magazin */
function SwipeRow({ s, price, from, big, onToggle, onDetail }: { s: ShoppingItem; price: number; from: string; big: boolean; onToggle: () => void; onDetail: () => void }) {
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
  const dot = big ? 32 : 28;
  return (
    <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }], flexDirection: 'row', alignItems: 'center', minHeight: big ? 70 : 58, borderBottomWidth: 1, borderBottomColor: t.border }}>
      <Pressable onPress={onToggle} hitSlop={6} accessibilityRole="checkbox" accessibilityLabel={tr(i.name)} accessibilityState={{ checked: s.checked }} style={{ paddingRight: 14, minHeight: 44, justifyContent: 'center' }}>
        <View style={{ width: dot, height: dot, borderRadius: dot / 2, borderWidth: 2, borderColor: s.checked ? t.primary : t.muted, backgroundColor: s.checked ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {s.checked && <Icon name="checkmark" color={t.onPrimary} size={17} />}
        </View>
      </Pressable>
      <Pressable onPress={big ? onToggle : onDetail} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
        <View style={{ flex: 1 }}>
          <T numberOfLines={big ? 2 : 1} color={s.checked ? t.muted : t.text} style={{ fontSize: big ? 21 : 17, lineHeight: big ? 26 : 21, textDecorationLine: s.checked ? 'line-through' : 'none' }}>
            {i.name}<T color={t.muted} style={{ fontSize: big ? 18 : 16 }}>, {fmtPackage(s.ingId, s.packages)}</T>
          </T>
          {!big && <T v="small" numberOfLines={1} style={{ fontSize: 13, lineHeight: 17 }}>{from}{s.fromPantryG > 0 ? `, ai deja ${fmtQty(s.ingId, s.fromPantryG)}` : ''}</T>}
        </View>
        <T style={{ fontFamily: DISPLAY, fontSize: big ? 18 : 16, fontVariant: ['tabular-nums'] }}>{fmtRon(price)}</T>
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
