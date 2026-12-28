import { Alert } from '../../i18n/Text';
import { tr } from '../../i18n/tr';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';

import { PORTION, portionOf } from '../../logic/energy';
import type { Member } from '../../logic/types';
import { newMember, useStore } from '../../store/useStore';
import { hasOwnPhone } from '../../sync/docs';
import { AvoidForm, DietForm } from '../../ui/forms';
import { Btn, Card, Field, Screen, Section, Segmented, T } from '../../ui/kit';
import { MemberFields } from '../../ui/MemberEditor';

export default function MemberScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { members, upsertMember, removeMember } = useStore();
  const existing = members.find((m) => m.id === id);
  const [m, setM] = useState<Member>(() => existing ?? newMember(false, ''));
  const save = () => {
    if (!m.name.trim()) { Alert.alert('Scrie un nume'); return; }
    upsertMember({ ...m, name: m.name.trim() });
    router.back();
  };
  // are telefonul lui: profilul și-l schimbă singur, iar datele lui de corp nu ajung aici
  const own = !!existing && !existing.isMain && hasOwnPhone(existing.id);
  if (existing?.isMain && existing.portion) return <Redirect href="/tu" />;
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: tr(existing ? (existing.isMain ? 'Profilul meu' : existing.name) : 'Membru nou'), headerRight: own ? undefined : () => <Btn title="Salvează" small variant="ghost" onPress={save} /> }} />
      {own || m.portion ? (
        <Card style={{ gap: 4 }}>
          <T v="h3">{m.name}, {PORTION[portionOf(m)].label}</T>
          <T v="small">{own ? 'Își schimbă profilul de pe telefonul propriu. Greutatea și caloriile le vede doar acolo.' : 'Când intră în familie cu telefonul propriu, își completează singur datele.'}</T>
        </Card>
      ) : <MemberFields m={m} onChange={setM} />}
      {!own && m.portion && (
        <>
          <Field label="Nume" value={m.name} onChangeText={(name) => setM({ ...m, name })} />
          <Section title="Cât mănâncă">
            <Segmented options={(['copil', 'mica', 'medie', 'mare', 'foarte_mare'] as const).map((v) => ({ value: v, label: { copil: 'Copil', mica: 'Puțin', medie: 'Mediu', mare: 'Mult', foarte_mare: 'F. mult' }[v] }))}
              value={m.portion} onChange={(portion) => setM({ ...m, portion })} />
          </Section>
          <Section title="Cum mănâncă"><DietForm m={m} onChange={setM} /></Section>
          <Section title="Ce nu mănâncă"><AvoidForm m={m} onChange={setM} /></Section>
        </>
      )}
      {!own && <Btn title="Salvează" onPress={save} style={{ marginTop: 16 }} />}
      {existing && !existing.isMain && (
        <Btn title="Șterge membrul" variant="danger" icon="trash-outline" onPress={() => Alert.alert(`Ștergi pe ${existing.name}?`, '', [
          { text: 'Nu', style: 'cancel' }, { text: 'Șterge', style: 'destructive', onPress: () => { removeMember(existing.id); router.back(); } },
        ])} />
      )}
    </Screen>
  );
}
