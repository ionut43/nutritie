import { Alert } from '../i18n/Text';
import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ING } from '../data/ingredients';
import { RECIPE, RECIPES } from '../data/recipes';
import { todayISO } from '../logic/dates';
import { ALLERGEN_LABEL, AVOID_LABEL } from '../logic/nutrition';
import { cardsOf } from '../logic/tasteTest';
import { uid } from '../logic/pantry';
import { STORE, type StoreId } from '../logic/stores';
import type { Allergen, AvoidKind, Diet, Member } from '../logic/types';
import { DEFAULT_SETTINGS, newMember, useStore } from '../store/useStore';
import { sharedMember } from '../sync/docs';
import { pickBackup, restoreBackup } from '../ui/backup';
import { IngredientPicker } from '../ui/forms';
import { success, tick } from '../ui/haptics';
import { Btn, Chip, DISPLAY, DISPLAY_X, Icon, Row, T, useTheme } from '../ui/kit';
import { Cloth, Dish } from '../ui/table';

/** cât costă de obicei mâncarea de acasă, cu carne, la 1000 kcal */
const RON_PER_KCAL = 0.018;
const SHOPS: StoreId[] = ['lidl', 'kaufland', 'penny', 'auchan', 'carrefour', 'mega', 'profi'];
const AVOID: AvoidKind[] = ['peste', 'fructe_mare', 'porc', 'vita', 'miel', 'pui', 'curcan', 'organe', 'oua', 'lactate', 'ciuperci', 'leguminoase', 'picant'];
const COMMON: Allergen[] = ['gluten', 'lapte', 'oua', 'nuci', 'arahide', 'peste'];

/** primul plan vine înainte de gusturi: nu începe cu feluri pe care mulți nu le suportă (organe, miel) */
const DIVISIVE = () => RECIPES.filter((r) => cardsOf(r).some((c) => c.kind === 'organe' || c.kind === 'miel')).map((r) => r.id);

/** exemplul de pe primul ecran: prețuri rotunjite, suma iese la leu */
const SAMPLE: [string, number][] = [['Cartofi', 11], ['Pulpe de pui', 28], ['Carne tocată', 21], ['Roșii', 13], ['Ouă', 12], ['Lapte', 12]];
const SAMPLE_MORE = 27, SAMPLE_REST = 391;
const SAMPLE_TOTAL = SAMPLE.reduce((a, [, p]) => a + p, SAMPLE_REST);

/**
 * Prima pornire: ce primești, cine stă la masă, ce nu mâncați, apoi direct planul.
 * Greutatea le cere pagina de calorii, când o deschizi; gusturile vin după ce ai văzut planul.
 */
export default function Onboarding() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { completeOnboarding, generate, lang, setLanguage } = useStore();
  const [step, setStep] = useState<'start' | 'cine' | 'ce' | 'fac'>('start');
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [ownBudget, setOwnBudget] = useState<number | null>(null);
  const [store, setStore] = useState<StoreId>('lidl');
  const [me, setMe] = useState<Member>(() => ({ ...newMember(true, ''), id: 'me', portion: 'medie' }));
  const [allAllergens, setAllAllergens] = useState(false);
  const [picker, setPicker] = useState(false);

  const restore = async () => {
    const d = await pickBackup();
    if (d === undefined) return; // ai renunțat la alegere
    if (!d) { Alert.alert('Fișier invalid', 'Alege un fișier de backup făcut din aplicație.'); return; }
    if (await restoreBackup(d)) router.replace('/');
    else Alert.alert('Nu am putut restaura', 'Fișierul e stricat sau incomplet.');
  };

  // până îl schimbi tu, bugetul arată cât costă de obicei un plan pentru atâtea persoane
  const suggested = useMemo(() => Math.round(((2100 * adults + 1300 * kids) * 7 * RON_PER_KCAL) / 25) * 25, [adults, kids]);
  const budget = ownBudget ?? suggested;
  const tight = Math.round((suggested * 0.75) / 10) * 10;

  // planul durează o clipă pe telefoanele mai vechi: întâi se vede masa, apoi se calculează
  useEffect(() => {
    if (step !== 'fac') return;
    const h = setTimeout(() => {
      const extra = (n: number, name: string, portion: 'medie' | 'copil') => Array.from({ length: n }, (_, i) =>
        ({ ...sharedMember({ ...newMember(false, `${name} ${portion === 'copil' ? i + 1 : i + 2}`), portion }), id: uid('m') }));
      const members = [me, ...extra(adults - 1, 'Persoana', 'medie'), ...extra(kids, 'Copil', 'copil')];
      completeOnboarding(members, { ...DEFAULT_SETTINGS, theme: useStore.getState().settings.theme, budgetRon: budget, stores: [store], mainStore: store }, {});
      try {
        generate(todayISO(), { memberIds: members.map((m) => m.id), guests: 0, applyFasting: true }, undefined, store, { cuisines: ['ro', 'it', 'med'], skipped: DIVISIVE() });
        success();
      } catch { /* fără plan, prima pagină are butonul „Fă planul” */ }
      router.replace('/');
    }, 450);
    return () => clearTimeout(h);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (step === 'start') {
    return <Start top={insets.top} bottom={insets.bottom} lang={lang} onLang={() => setLanguage(lang === 'en' ? 'ro' : 'en')} onGo={() => setStep('cine')} onRestore={restore} />;
  }
  if (step === 'fac') {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Cloth style={{ flex: 1, justifyContent: 'center' }}><Plates adults={adults} kids={kids} /></Cloth>
        <View style={{ padding: 24, paddingBottom: Math.max(40, insets.bottom + 24), gap: 8 }} accessibilityLiveRegion="polite">
          <T v="big">Îți fac planul</T>
          <T color={t.muted}>Șapte zile, în {budget} lei, și lista pentru {STORE[store].name}.</T>
        </View>
      </View>
    );
  }

  const flip = <K,>(xs: K[], x: K) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const avoid = me.avoid ?? [];
  const setDiet = (d: Diet) => setMe({ ...me, diet: me.diet === d ? 'omnivor' : d });
  const noMeat: AvoidKind[] = ['peste', 'fructe_mare', 'porc', 'vita', 'miel', 'pui', 'curcan', 'organe'];
  const kinds = AVOID.filter((k) => !(me.diet !== 'omnivor' && noMeat.includes(k)) && !(me.diet === 'vegan' && (k === 'oua' || k === 'lactate')));
  const allergens = allAllergens ? (Object.keys(ALLERGEN_LABEL) as Allergen[]) : [...COMMON, ...me.allergies.filter((a) => !COMMON.includes(a))];
  const nothing = !avoid.length && !me.allergies.length && !me.dislikes.length && me.diet === 'omnivor';

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Cloth style={{ height: insets.top + (step === 'cine' ? 206 : 84), paddingTop: insets.top, justifyContent: 'center' }}>
        {step === 'cine' && <Plates adults={adults} kids={kids} />}
        <Pressable onPress={() => { tick(); setStep(step === 'ce' ? 'cine' : 'start'); }} accessibilityRole="button" accessibilityLabel={tr('Înapoi')}
          style={{ position: 'absolute', left: 16, top: insets.top + 16, width: 46, height: 46, borderRadius: 23, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevron-back" size={22} />
        </Pressable>
      </Cloth>
      <ScrollView key={step} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        {step === 'cine' ? (
          <>
            <T v="h1" style={{ fontFamily: DISPLAY_X, fontSize: 30, lineHeight: 34 }}>Cine stă la masă?</T>
            <Stepper label="Adulți" value={String(adults)} onLess={() => setAdults(Math.max(1, adults - 1))} onMore={() => setAdults(Math.min(8, adults + 1))} />
            <Stepper label="Copii" sub="sub 14 ani" value={String(kids)} onLess={() => setKids(Math.max(0, kids - 1))} onMore={() => setKids(Math.min(6, kids + 1))} />
            <Stepper label="Buget" sub="pe săptămână" wide value={`${budget} lei`} onLess={() => setOwnBudget(Math.max(50, budget - 25))} onMore={() => setOwnBudget(budget + 25)} />
            {budget < tight && <T v="small" style={{ fontSize: 15, lineHeight: 21, marginTop: 10 }}>{`E strâns: ca să ajungă de toate mesele, de obicei e nevoie de cel puțin ${tight} lei.`}</T>}
            <T v="h3" style={{ marginTop: 22, marginBottom: 12 }}>De unde cumpărați?</T>
            <Row wrap gap={9}>
              {SHOPS.map((id) => <Chip key={id} label={STORE[id].name} selected={store === id} color={store === id ? t.primary : undefined} onPress={() => setStore(id)} />)}
            </Row>
          </>
        ) : (
          <>
            <T v="h1" style={{ fontFamily: DISPLAY_X, fontSize: 30, lineHeight: 34 }}>Ce nu mâncați?</T>
            <T color={t.muted} style={{ marginTop: 6, marginBottom: 14 }}>Atinge ce să nu apară niciodată în plan.</T>
            <Row wrap gap={9}>
              {kinds.map((k) => (
                <Chip key={k} label={AVOID_LABEL[k]} selected={avoid.includes(k)} icon={avoid.includes(k) ? 'close' : undefined} onPress={() => setMe({ ...me, avoid: flip(avoid, k) })} />
              ))}
              {me.dislikes.map((id) => <Chip key={id} label={ING[id]?.name ?? id} selected icon="close" onPress={() => setMe({ ...me, dislikes: me.dislikes.filter((x) => x !== id) })} />)}
              <Link label="Alt ingredient" onPress={() => setPicker(true)} />
            </Row>
            <T v="h3" style={{ marginTop: 24, marginBottom: 12 }}>Mâncați fără carne?</T>
            <Row wrap gap={9}>
              <Chip label="Vegetarian" selected={me.diet === 'vegetarian'} onPress={() => setDiet('vegetarian')} />
              <Chip label="Vegan" selected={me.diet === 'vegan'} onPress={() => setDiet('vegan')} />
            </Row>
            <T v="h3" style={{ marginTop: 24, marginBottom: 12 }}>Are cineva alergii?</T>
            <Row wrap gap={9}>
              {allergens.map((a) => (
                <Chip key={a} label={ALLERGEN_LABEL[a]} selected={me.allergies.includes(a)} icon={me.allergies.includes(a) ? 'close' : undefined} onPress={() => setMe({ ...me, allergies: flip(me.allergies, a) })} />
              ))}
              {!allAllergens && <Link label={`Vezi toate ${Object.keys(ALLERGEN_LABEL).length}`} onPress={() => setAllAllergens(true)} />}
            </Row>
          </>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: Math.max(20, insets.bottom + 10), gap: 10 }}>
        <Btn title={step === 'cine' ? 'Continuă' : 'Fă-mi planul'} onPress={() => setStep(step === 'cine' ? 'ce' : 'fac')} />
        {step === 'ce' && nothing && <T v="small" style={{ textAlign: 'center' }}>Dacă mâncați de toate, mergi mai departe.</T>}
      </View>
      <IngredientPicker visible={picker} onClose={() => setPicker(false)} exclude={me.dislikes} includeStaples={false}
        onPick={(id) => { setMe({ ...me, dislikes: [...me.dislikes, id] }); setPicker(false); }} />
    </View>
  );
}

/** ce primești: două farfurii și lista cu suma ei, lângă buget */
function Start({ top, bottom, lang, onLang, onGo, onRestore }: { top: number; bottom: number; lang: string; onLang: () => void; onGo: () => void; onRestore: () => void }) {
  const t = useTheme();
  const { width: w0, height } = useWindowDimensions();
  const w = Math.min(w0, 520);
  // pe ecrane mici, masa se strânge ca textul și butonul să încapă fără derulare
  const area = Math.max(290, Math.min(height * 0.6, 560) - (height < 720 ? 72 : 0));
  const k = Math.min(w / 412, (area - top - 40) / 480);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Cloth style={{ height: area }}>
        <View style={{ position: 'absolute', top: top + Math.max(58, 60 * k), right: Math.max(12, 18 * k), width: 224 * k, backgroundColor: '#FFFFFF', paddingHorizontal: 18 * k, paddingVertical: 18 * k, transform: [{ rotate: '2.5deg' }],
          shadowColor: '#142033', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 6 }}>
          <T color="#142033" style={{ fontFamily: DISPLAY, fontSize: 18 * k, lineHeight: 24 * k, marginBottom: 6 * k }}>De cumpărat</T>
          {SAMPLE.map(([n, p]) => <Line key={n} k={k} a={n} b={`${p} lei`} />)}
          <Line k={k} muted a={`și încă ${SAMPLE_MORE}`} b={`${SAMPLE_REST} lei`} />
          <View style={{ height: 2, backgroundColor: '#142033', marginVertical: 9 * k }} />
          <T color="#142033" style={{ fontFamily: DISPLAY_X, fontSize: 26 * k, lineHeight: 31 * k }}>{SAMPLE_TOTAL} lei</T>
          <T color="#5A667A" style={{ fontSize: 14 * k, lineHeight: 19 * k }}>din 500, exemplu pentru doi</T>
        </View>
        <View style={{ position: 'absolute', left: 18 * k, top: top + 10 * k }}><Dish recipe={RECIPE.omleta_legume} size={Math.round(150 * k)} /></View>
        <View style={{ position: 'absolute', left: -78 * k, top: top + 178 * k }}><Dish recipe={RECIPE.sarmale} size={Math.round(262 * k)} /></View>
        <Pressable onPress={() => { tick(); onLang(); }} hitSlop={8} accessibilityRole="button" accessibilityLabel={lang === 'en' ? 'Română' : 'English'}
          style={{ position: 'absolute', top: top + 12, right: 16, minHeight: 40, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 20, backgroundColor: t.bg }}>
          <T style={{ fontFamily: DISPLAY, fontSize: 15 }}>{lang === 'en' ? 'Română' : 'English'}</T>
        </Pressable>
      </Cloth>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 22, paddingBottom: Math.max(16, bottom + 8), gap: 18 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 8 }}>
          <T v="big" style={{ maxWidth: 300 }}>Mâncarea pe o săptămână, în bugetul tău</T>
          <T color={t.muted}>Tu spui suma. Primești mesele și lista.</T>
        </View>
        <View style={{ gap: 4 }}>
          <Btn title="Fă-mi planul" onPress={onGo} />
          <Link label="Am deja un backup" center onPress={onRestore} />
        </View>
      </ScrollView>
    </View>
  );
}

function Line({ a, b, k, muted }: { a: string; b: string; k: number; muted?: boolean }) {
  const c = muted ? '#5A667A' : '#142033';
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
      <T color={c} numberOfLines={1} style={{ flex: 1, fontSize: 15 * k, lineHeight: 26 * k }}>{a}</T>
      <T color={c} style={{ fontSize: 15 * k, lineHeight: 26 * k }}>{b}</T>
    </View>
  );
}

/** câte o farfurie goală pentru fiecare om, mai mică pentru copii */
function Plates({ adults, kids }: { adults: number; kids: number }) {
  const { width } = useWindowDimensions();
  const n = adults + kids;
  const d = Math.min(128, (Math.min(width, 520) - 40) / Math.max(1, (adults + kids * 0.64) * (n > 3 ? 0.78 : 1.06)));
  const lap = n > 3 ? -d * 0.2 : 8;
  return (
    <View accessible accessibilityLabel={tr(`${n} la masă`)} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
      {Array.from({ length: n }, (_, i) => (
        <Pop key={i < adults ? `a${i}` : `c${i - adults}`}><View style={{ marginLeft: i ? lap : 0 }}><Dish size={Math.round(i < adults ? d : d * 0.64)} /></View></Pop>
      ))}
    </View>
  );
}

function Pop({ children }: { children: React.ReactNode }) {
  const s = useRef(new Animated.Value(0.6)).current;
  useEffect(() => { Animated.timing(s, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start(); }, [s]);
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}

function Link({ label, onPress, center }: { label: string; onPress: () => void; center?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: 42, justifyContent: 'center', alignItems: center ? 'center' : 'flex-start', paddingHorizontal: 8 }}>
      <T color={t.primary} style={{ fontWeight: '700', fontSize: 15 }}>{label}</T>
    </Pressable>
  );
}

function Stepper({ label, sub, value, wide, onLess, onMore }: { label: string; sub?: string; value: string; wide?: boolean; onLess: () => void; onMore: () => void }) {
  const t = useTheme();
  const btn = (sign: 'remove' | 'add', go: () => void, name: string) => (
    <Pressable onPress={() => { tick(); go(); }} accessibilityRole="button" accessibilityLabel={tr(`${label}: ${name}`)}
      style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
      <Icon name={sign} size={22} />
    </Pressable>
  );
  return (
    <Row style={{ justifyContent: 'space-between', minHeight: 70, borderBottomWidth: 1, borderBottomColor: t.border }}>
      <View style={{ flex: 1 }}>
        <T v="h3">{label}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </View>
      {btn('remove', onLess, 'mai puțin')}
      <T style={{ fontFamily: DISPLAY_X, fontSize: 25, lineHeight: 32, width: wide ? 112 : 56, textAlign: 'center' }}>{value}</T>
      {btn('add', onMore, 'mai mult')}
    </Row>
  );
}
