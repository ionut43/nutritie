import { Alert } from '../i18n/Text';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { todayISO } from '../logic/dates';
import type { Member } from '../logic/types';
import { newMember, planForDate, useStore } from '../store/useStore';
import { ActivityForm, BodyForm, GoalForm, HealthForm, TargetPreview } from './forms';
import { success } from './haptics';
import { Btn, Icon, T, useTheme } from './kit';
import { PageTitle } from './table';

/** Prima dată când deschizi caloriile: corpul și obiectivul tău. Până atunci planul îți pune o porție obișnuită. */
export function AboutYou({ me, onLater }: { me: Member; onLater: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const { upsertMember, addWeight, plans, generate } = useStore();
  const [m, setM] = useState<Member>(() => {
    const { portion: _portion, ...rest } = me;
    const blank = newMember(true, me.name);
    return { ...rest, sex: blank.sex, birthYear: blank.birthYear, heightCm: blank.heightCm, weightKg: blank.weightKg };
  });
  const [more, setMore] = useState(false);
  const save = () => {
    upsertMember({ ...m, name: m.name.trim() });
    addWeight(m.weightKg);
    success();
    const plan = planForDate(plans, todayISO())?.plan;
    if (!plan || plan.meals.length === 0) return;
    Alert.alert('Refac planul cu porțiile tale?', 'Planul de acum are porții obișnuite. Dacă îl refac, se schimbă și felurile, și lista.', [
      { text: 'Rămâne așa', style: 'cancel' },
      { text: 'Refă planul', onPress: () => { generate(plan.startISO, plan.household, undefined, plan.store, { wanted: plan.wanted, cuisines: plan.cuisines }); router.replace('/'); } },
    ]);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 14, paddingBottom: 30, gap: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <PageTitle title="Despre tine" sub="Doar tu vezi greutatea și caloriile. Familia nu le vede." onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <BodyForm m={m} onChange={setM} />
          <T v="h2">Ce vrei să obții?</T>
          <GoalForm m={m} onChange={setM} />
          <T v="h2">O zi obișnuită</T>
          <ActivityForm m={m} onChange={setM} />
          <Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityState={{ expanded: more }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T color={t.primary} style={{ fontWeight: '700', flex: 1 }}>Mai precis: % grăsime, proteine, probleme medicale</T>
            <Icon name={more ? 'chevron-up' : 'chevron-down'} color={t.primary} size={18} />
          </Pressable>
          {more && <HealthForm m={m} onChange={setM} />}
          <TargetPreview m={m} />
        </ScrollView>
        <View style={{ paddingHorizontal: 24, paddingVertical: 10, gap: 4 }}>
          <Btn title="Salvează" onPress={save} />
          <Pressable onPress={onLater} accessibilityRole="button" style={{ minHeight: 42, alignItems: 'center', justifyContent: 'center' }}>
            <T color={t.primary} style={{ fontWeight: '700', fontSize: 15 }}>Mai târziu</T>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
