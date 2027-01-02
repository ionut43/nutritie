import { LangPicker } from '../ui/LangPicker';
import { Alert } from '../i18n/Text';
import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { agoDays, daysBetween, todayISO, toISO, addDays, fromISO, weekdayMon } from '../logic/dates';
import { fmtRon } from '../logic/format';
import { STORE } from '../logic/stores';
import { foodSpent } from '../logic/types';
import { useActiveMember, useStore } from '../store/useStore';
import { Btn, Card, Icon, Row, Screen, T, useTheme } from '../ui/kit';
import { Avatar } from '../ui/shared';
import { ClothPicker, LineRow, PageTitle } from '../ui/table';
import { AppVersionRow } from '../ui/UpdateBanner';

/** Setările: se deschid din butonul de sus al primei pagini. Sus cine stă la masă, apoi rânduri pe teme. */
export function ProfileScreen() {
  const t = useTheme();
  const router = useRouter();
  const { members, resetAll, lastBackupISO, spend, settings, updateSettings, family } = useStore();
  const main = useActiveMember();
  if (!main) return null;
  const monday = toISO(addDays(fromISO(todayISO()), -weekdayMon(new Date())));
  const spent = spend.filter((x) => x.dateISO >= monday).reduce((a, x) => a + foodSpent(x), 0);
  const backupDays = lastBackupISO ? Math.max(0, daysBetween(toISO(new Date(lastBackupISO)), todayISO())) : null;

  return (
    <Screen>
      <PageTitle title="Setări" onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />

      <View style={{ gap: 10 }}>
        <T v="h3">Cine stă la masă</T>
        <Row wrap gap={10} style={{ alignItems: 'flex-start' }}>
          {members.map((m) => (
            <Person key={m.id} label={m.name || (m.isMain ? 'Tu' : 'Membru')} onPress={() => router.push({ pathname: '/membru/[id]', params: { id: m.id } })}>
              <Avatar name={m.name} color={m.isMain ? t.primary : t.accent} size={60} />
            </Person>
          ))}
          <Person label="Adaugă" onPress={() => router.push({ pathname: '/membru/[id]', params: { id: 'nou' } })}>
            <View style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderStyle: 'dashed', borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="add" size={26} color={t.muted} />
            </View>
          </Person>
        </Row>
      </View>

      <View>
        <LineRow icon="person-outline" title="Despre tine" value={main.portion ? 'de completat' : undefined} valueColor={main.portion ? t.primary : undefined} onPress={() => router.push('/tu')} />
        <LineRow icon="people-outline" title="Familia pe mai multe telefoane" value={family?.name} onPress={() => router.push('/familie')} last />
      </View>

      <Group title="Planul">
        <LineRow icon="calendar-outline" title="Mese și zile de gătit" value={`${settings.slots.length} mese pe zi`} onPress={() => router.push('/setari')} />
        <LineRow icon="ban-outline" title="Ce mănânc și ce nu" onPress={() => router.push('/preferinte')} />
        <LineRow icon="heart-outline" title="Gusturile tale" onPress={() => router.push('/gusturile')} />
        <LineRow icon="restaurant-outline" title="Unelte de gătit" value={`${settings.equipment.length} pe raft`} onPress={() => router.push('/unelte')} last />
      </Group>

      <Group title="Banii">
        <LineRow icon="wallet-outline" title="Buget pe săptămână" value={fmtRon(settings.budgetRon)} onPress={() => router.push('/setari')} />
        <LineRow icon="bag-outline" title="Magazine și prețuri" value={STORE[settings.mainStore ?? 'lidl'].name} onPress={() => router.push('/magazine')} />
        <LineRow icon="pricetag-outline" title="Prețurile ingredientelor" onPress={() => router.push('/preturi')} />
        <LineRow icon="stats-chart-outline" title="Cheltuieli" value={spent ? fmtRon(spent) : undefined} onPress={() => router.push('/cheltuieli')} last />
      </Group>

      <Group title="Aplicația">
        <LineRow icon="cloud-outline" title="Backup" value={backupDays === null ? 'niciodată' : agoDays(backupDays)} valueColor={backupDays === null ? t.warn : undefined} onPress={() => router.push('/backup')} />
        <LineRow icon="notifications-outline" title={Platform.OS === 'web' ? 'Siguranță' : 'Notificări și siguranță'} onPress={() => router.push('/notificari')} />
        <LineRow icon="add-circle-outline" title="Funcții în plus" onPress={() => router.push('/functii')} />
        <LineRow icon="chatbubble-outline" title="Ajutor și despre" onPress={() => router.push('/ajutor')} last />
      </Group>

      {Platform.OS === 'android' && <Card style={{ gap: 6 }}><AppVersionRow /></Card>}

      <View style={{ gap: 10 }}>
        <T v="h3">Limba</T>
        <LangPicker />
      </View>
      <View style={{ gap: 10 }}>
        <T v="h3">Fața de masă</T>
        <ClothPicker value={settings.theme ?? 'email'} onChange={(theme) => updateSettings({ theme })} />
      </View>

      <Btn title="Șterge toate datele" variant="ghost" small onPress={() => Alert.alert('Ștergi tot?', 'Profilul, planurile, cămara și istoricul se șterg de pe telefon.', [
        { text: 'Nu', style: 'cancel' }, { text: 'Șterge tot', style: 'destructive', onPress: () => { resetAll(); router.replace('/onboarding'); } },
      ])} />
    </Screen>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <T v="h3">{title}</T>
      <View>{children}</View>
    </View>
  );
}

function Person({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={tr(label)} style={({ pressed }) => ({ width: 72, alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1 })}>
      {children}
      <T v="small" numberOfLines={1}>{label}</T>
    </Pressable>
  );
}

export default function Profile() {
  return <ProfileScreen />;
}
