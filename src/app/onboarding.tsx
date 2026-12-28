import { LangPicker } from '../ui/LangPicker';
import { Alert } from '../i18n/Text';
import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { uid } from '../logic/pantry';
import type { Member, Settings } from '../logic/types';
import { DEFAULT_SETTINGS, newMember, useStore } from '../store/useStore';
import { sharedMember } from '../sync/docs';
import { pickBackup } from '../ui/backup';
import { ActivityForm, AvoidForm, BodyForm, BreakfastForm, DietStyleForm, GoalForm, HealthForm, MealsPerDay, MealStyleForm, TargetPreview } from '../ui/forms';
import { tick } from '../ui/haptics';
import { Btn, DISPLAY, DISPLAY_X, Icon, Row, T, useTheme } from '../ui/kit';
import { ClothPicker } from '../ui/table';
import { setThemeId } from '../ui/themeState';

/** cât costă de obicei mâncarea de acasă, cu carne, la 1000 kcal */
const RON_PER_KCAL = 0.018;

/** Prima pornire: câți mâncați și cât cheltuiți, despre tine, ce nu mâncați. */
export default function Onboarding() {
  const t = useTheme();
  const router = useRouter();
  const complete = useStore((s) => s.completeOnboarding);
  const importData = useStore((s) => s.importData);
  const [step, setStep] = useState(0);
  const [me, setMe] = useState<Member>(() => ({ ...newMember(true, ''), id: 'me' }));
  const [people, setPeople] = useState(2);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ownBudget, setOwnBudget] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const [tastes, setTastes] = useState(false);
  const patch = (p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p }));
  const restore = async () => {
    const d = await pickBackup();
    if (!d) { Alert.alert('Fișier invalid', 'Alege un fișier de backup făcut din aplicație.'); return; }
    if (importData(d)) router.replace('/');
  };

  // până îl schimbi tu, bugetul arată cât costă de obicei un plan pentru atâtea persoane
  const suggested = useMemo(() => Math.round(((2100 * people) * 7 * RON_PER_KCAL) / 25) * 25, [people]);
  const budget = ownBudget ?? suggested;
  const tight = Math.round((suggested * 0.75) / 10) * 10;

  const steps: { title: string; sub?: string; body: React.ReactNode }[] = [
    {
      title: 'Câți mâncați și cât cheltuiți?',
      body: (
        <View style={{ gap: 26 }}>
          <Stepper label="Persoane" value={String(people)} onLess={() => setPeople(Math.max(1, people - 1))} onMore={() => setPeople(Math.min(12, people + 1))} />
          <Stepper label="Buget pe săptămână" value={`${budget} lei`} onLess={() => setOwnBudget(Math.max(50, budget - 25))} onMore={() => setOwnBudget(budget + 25)}
            hint={budget < tight ? `E strâns: ca să ajungă de toate mesele, de obicei e nevoie de cel puțin ${tight} lei.` : 'Pentru toată mâncarea de acasă. Planul și lista se țin de suma asta.'} />
          <Pressable onPress={restore} hitSlop={10} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
            <T color={t.primary} style={{ fontWeight: '700' }}>Am deja un backup</T>
          </Pressable>
        </View>
      ),
    },
    {
      title: 'Despre tine', sub: 'Doar tu vezi greutatea și caloriile. Familia nu le vede.',
      body: (
        <View style={{ gap: 20 }}>
          <BodyForm m={me} onChange={setMe} />
          <T v="h2">Ce vrei să obții?</T>
          <GoalForm m={me} onChange={setMe} />
          <T v="h2">O zi obișnuită</T>
          <ActivityForm m={me} onChange={setMe} />
          <More open={more} onPress={() => setMore(!more)} label="Mai precis: % grăsime, proteine, probleme medicale" />
          {more && <HealthForm m={me} onChange={setMe} />}
          <TargetPreview m={me} />
        </View>
      ),
    },
    {
      title: 'Ce nu mâncați?', sub: 'Atinge ce să nu pun niciodată în plan. Poți lăsa gol.',
      body: (
        <View style={{ gap: 20 }}>
          <AvoidForm m={me} onChange={setMe} />
          <T v="h2">Câte mese pe zi?</T>
          <MealsPerDay value={settings.slots} onChange={(slots) => patch({ slots, slotsAsked: true })} />
          {settings.slots.includes('mic_dejun') && (
            <>
              <T v="h2">Micul dejun</T>
              <BreakfastForm value={settings.breakfast} onChange={(breakfast) => patch({ breakfast })} />
            </>
          )}
          <T v="h2">Fața de masă</T>
          <ClothPicker value={settings.theme ?? 'email'} onChange={(theme) => { patch({ theme }); setThemeId(theme); }} />
          <More open={tastes} onPress={() => setTastes(!tastes)} label="Cum gătiți: ca acasă, variat, dietă" />
          {tastes && (
            <View style={{ gap: 14 }}>
              <MealStyleForm s={settings} onSettings={patch} />
              <DietStyleForm m={me} s={settings} onMember={setMe} onSettings={patch} />
            </View>
          )}
        </View>
      ),
    },
  ];

  const last = step === steps.length - 1;
  const cur = steps[step];
  const finish = () => {
    // ceilalți au o porție medie până intră cu telefonul lor (sau până le scrii tu numele)
    const others = Array.from({ length: people - 1 }, (_, i) => ({ ...sharedMember({ ...newMember(false, `Persoana ${i + 2}`), portion: 'medie' }), id: uid('m') }));
    complete([me, ...others], { ...settings, budgetRon: budget, slotsAsked: true }, {});
    // primul lucru după profil: testul de gust (un minut), ca primul plan să fie deja pe gustul tău
    router.replace('/');
    setTimeout(() => router.push({ pathname: '/gusturi', params: { first: '1' } }), 50);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView key={step} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 28, gap: 22, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ gap: 6 }}>
            {step === 0 && <View style={{ marginBottom: 12 }}><LangPicker /></View>}
            <T v="small" style={{ fontSize: 15 }}>Pasul {step + 1} din {steps.length}</T>
            <T v="big">{cur.title}</T>
            {cur.sub ? <T color={t.muted}>{cur.sub}</T> : null}
          </View>
          {cur.body}
        </ScrollView>
        <Row style={{ paddingHorizontal: 24, paddingVertical: 14 }} gap={10}>
          {step > 0 && <Btn title="Înapoi" variant="outline" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
          <Btn title={last ? 'Alege ce vă place' : 'Continuă'} onPress={() => (last ? finish() : setStep(step + 1))} style={{ flex: 2 }} />
        </Row>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Stepper({ label, value, hint, onLess, onMore }: { label: string; value: string; hint?: string; onLess: () => void; onMore: () => void }) {
  const t = useTheme();
  const btn = (sign: 'remove' | 'add', go: () => void, name: string) => (
    <Pressable onPress={() => { tick(); go(); }} accessibilityRole="button" accessibilityLabel={tr(`${label}: ${name}`)}
      style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
      <Icon name={sign} size={24} />
    </Pressable>
  );
  return (
    <View style={{ gap: 10, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: t.border }}>
      <T style={{ fontFamily: DISPLAY, fontSize: 17 }}>{label}</T>
      <Row style={{ justifyContent: 'space-between' }}>
        {btn('remove', onLess, 'mai puțin')}
        <T style={{ fontFamily: DISPLAY_X, fontSize: 42, lineHeight: 50 }}>{value}</T>
        {btn('add', onMore, 'mai mult')}
      </Row>
      {hint ? <T v="small" style={{ fontSize: 15, lineHeight: 21 }}>{hint}</T> : null}
    </View>
  );
}

function More({ open, label, onPress }: { open: boolean; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <T color={t.primary} style={{ fontWeight: '700', flex: 1 }}>{label}</T>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} color={t.primary} size={18} />
    </Pressable>
  );
}
