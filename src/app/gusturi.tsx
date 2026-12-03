import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NO_THUMB } from '../data/curation';
import { RECIPES } from '../data/recipes';
import { todayISO } from '../logic/dates';
import { cardsOf, TASTE_CARDS, type TasteAnswer, type TasteCard } from '../logic/tasteTest';
import type { Recipe } from '../logic/types';
import { planForDate, useStore } from '../store/useStore';
import { Btn, Chip, DISPLAY, DISPLAY_X, FoodImage, Icon, Row, T, useTheme } from '../ui/kit';
import { success, tick } from '../ui/haptics';

/** poza cărții: întâi o rețetă de acasă cu poză reală, apoi una cu imagine din video */
function photoOf(c: TasteCard): Recipe | undefined {
  const m = RECIPES.filter((r) => cardsOf(r).some((x) => x.id === c.id) && (c.meal ? true : r.meal.includes('principal') || c.id === 'avocado'));
  const score = (r: Recipe) => (r.img ? 4 : r.video && !NO_THUMB.has(r.id) ? 2 : 0) + (r.tags?.includes('casa') ? 1 : 0) + (cardsOf(r).length === 1 ? 1 : 0);
  return [...m].sort((a, b) => score(b) - score(a))[0];
}

const ANSWER_LABEL: Record<TasteAnswer, string> = { da: 'Da', rar: 'Rar', nu: 'Nu' };

/**
 * Testul de gust: o carte pe rând, „Nu / Rar / Da”. Durează un minut și spune planului ce să nu-ți pună
 * niciodată, ce doar din când în când și ce să-ți pună mai des. Fiecare persoană din casă își face testul ei.
 */
export default function TasteTest() {
  const t = useTheme();
  const router = useRouter();
  const { first } = useLocalSearchParams<{ first?: string }>();
  const { members, upsertMember, plans, generate, settings } = useStore();
  const main = members.find((m) => m.isMain) ?? members[0];
  const [who, setWho] = useState(main?.id);
  const person = members.find((m) => m.id === who) ?? main;
  const cards = useMemo(() => TASTE_CARDS.map((c) => ({ c, r: photoOf(c) })), []);
  const answered = person?.taste ?? {};
  const firstOpen = cards.findIndex(({ c }) => !answered[c.id]);
  const [i, setI] = useState(firstOpen < 0 ? cards.length : firstOpen);
  const fade = useRef(new Animated.Value(1)).current;
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => { const k = cards.findIndex(({ c }) => !(person?.taste ?? {})[c.id]); setI(k < 0 ? cards.length : k); }, [who]);
  if (!person) return null;

  const answer = (a: TasteAnswer) => {
    const card = cards[i].c;
    a === 'da' ? success() : tick();
    upsertMember({ ...person, taste: { ...(person.taste ?? {}), [card.id]: a } });
    const dir = a === 'nu' ? -1 : a === 'da' ? 1 : 0;
    Animated.parallel([
      Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }),
      Animated.timing(slide, { toValue: dir * 60, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => {
      setI((x) => x + 1);
      slide.setValue(-dir * 20);
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(slide, { toValue: 0, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    });
  };
  const done = i >= cards.length;
  const first1 = (n: string) => n.trim().split(' ')[0] || 'Membru';
  const plan = planForDate(plans, todayISO());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Ce-ți place' }} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
        {members.length > 1 && (
          <Row wrap gap={8}>
            <T v="small" style={{ fontWeight: '700' }}>Răspunde</T>
            {members.map((m) => <Chip key={m.id} label={first1(m.name)} icon="person" selected={m.id === person.id} onPress={() => { tick(); setWho(m.id); }} />)}
          </Row>
        )}
        {!done ? (
          <>
            <View style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="small">{i + 1} din {cards.length}</T>
                {i > 0 && <Pressable onPress={() => { tick(); setI(i - 1); }} hitSlop={10}><T v="small" color={t.primary}>Înapoi</T></Pressable>}
              </Row>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: t.arcTrack, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round((i / cards.length) * 100)}%`, height: 6, backgroundColor: t.primary, borderRadius: 3 }} />
              </View>
            </View>
            <T color={t.muted}>{i === 0 ? `Îți arăt câteva feluri de mâncare. Spune${members.length > 1 ? `, pentru ${first1(person.name)},` : ''} cât de des le vrei în plan.` : 'Cât de des vrei asta în plan?'}</T>
            <Animated.View style={{ opacity: fade, transform: [{ translateX: slide }], gap: 12 }}>
              <FoodImage recipe={cards[i].r} width="100%" height={280} radius={24} />
              <T v="h1" style={{ fontFamily: DISPLAY_X }}>{cards[i].c.label}</T>
              {answered[cards[i].c.id] ? <T v="small">Ai răspuns „{ANSWER_LABEL[answered[cards[i].c.id]]}”. Poți schimba.</T> : null}
            </Animated.View>
            <Row gap={10}>
              <Choice label="Nu" hint="niciodată" icon="close" color={t.danger} bg={t.dangerSoft} onPress={() => answer('nu')} />
              <Choice label="Rar" hint="din când în când" icon="time-outline" color={t.text} bg={t.chip} onPress={() => answer('rar')} />
              <Choice label="Da" hint="îmi place" icon="heart" color={t.onPrimary} bg={t.primary} onPress={() => answer('da')} />
            </Row>
            <Pressable onPress={() => router.replace(first ? '/alege' : '/')} hitSlop={10} style={{ alignSelf: 'center', padding: 8 }}>
              <T v="small" color={t.muted}>{first ? 'Sar peste, fac testul mai târziu' : 'Termin mai târziu'}</T>
            </Pressable>
          </>
        ) : (
          <Summary person={person} cards={cards.map((x) => x.c)} onRedo={() => setI(0)}
            onPlan={plan ? () => { generate(plan.plan.startISO, plan.plan.household, undefined, plan.plan.store, { wanted: plan.plan.wanted, cuisines: plan.plan.cuisines }); success(); router.replace('/'); } : undefined}
            onDone={() => router.replace(first && !plan ? '/alege' : '/')} firstRun={!!first} hasCuisines={!!settings.lastWeekCuisines} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Choice({ label, hint, icon, color, bg, onPress }: { label: string; hint: string; icon: React.ComponentProps<typeof Icon>['name']; color: string; bg: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${hint}`}
      style={({ pressed }) => ({ flex: 1, height: 76, borderRadius: 20, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', gap: 2, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <Icon name={icon} size={22} color={color} />
      <T color={color} style={{ fontFamily: DISPLAY, fontSize: 17 }}>{label}</T>
      <T color={color} style={{ fontSize: 11, opacity: 0.8 }}>{hint}</T>
    </Pressable>
  );
}

function Summary({ person, cards, onRedo, onPlan, onDone, firstRun }: {
  person: { name: string; taste?: Record<string, TasteAnswer> }; cards: TasteCard[]; onRedo: () => void; onPlan?: () => void; onDone: () => void; firstRun: boolean; hasCuisines: boolean;
}) {
  const t = useTheme();
  const by = (a: TasteAnswer) => cards.filter((c) => person.taste?.[c.id] === a).map((c) => c.label.toLowerCase());
  const nu = by('nu'), rar = by('rar'), da = by('da');
  return (
    <View style={{ gap: 16 }}>
      <T v="h1" style={{ fontFamily: DISPLAY_X }}>Gata, am înțeles ce-ți place</T>
      {nu.length > 0 && <Group title="Nu pun niciodată" items={nu} color={t.danger} />}
      {rar.length > 0 && <Group title="Doar din când în când" items={rar} color={t.warn} />}
      {da.length > 0 && <Group title="Îți pun mai des" items={da} color={t.accent} />}
      <T v="small">Poți schimba oricând din Profil, la „Ce-ți place”. Iar la orice masă din plan ai „Nu-mi place”.</T>
      {onPlan && <Btn title="Refă planul săptămânii cu gusturile mele" icon="refresh" onPress={onPlan} />}
      <Btn title={firstRun && !onPlan ? 'Mai departe: felurile săptămânii' : 'Gata'} variant={onPlan ? 'secondary' : 'primary'} onPress={onDone} />
      <Btn title="Iau testul de la capăt" variant="ghost" small onPress={onRedo} />
    </View>
  );
}

function Group({ title, items, color }: { title: string; items: string[]; color: string }) {
  return (
    <View style={{ gap: 4 }}>
      <T style={{ fontFamily: DISPLAY }} color={color}>{title}</T>
      <T>{items.join(', ')}</T>
    </View>
  );
}
