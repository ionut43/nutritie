import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { Alert } from '../i18n/Text';
import { startOver, useStore } from '../store/useStore';
import { exportRawSave } from './backup';
import { Btn, T, useTheme } from './kit';
import { biometricsAvailable, confirmIdentity } from './LockGate';

/** Apare în locul aplicației când datele salvate nu se pot încărca. Nimic nu se scrie peste ele până nu alegi. */
export function Recovery() {
  const t = useTheme();
  const error = useStore((s) => s.loadError);
  const [msg, setMsg] = useState('');

  const save = async () => {
    setMsg('');
    try {
      // blocarea aplicației nu se poate citi acum, așa că cer oricum Face ID / amprenta înainte să dau datele afară
      if ((await biometricsAvailable()) && !(await confirmIdentity())) return;
      if (!(await exportRawSave())) setMsg('Nu am putut salva copia.');
    } catch {
      setMsg('Nu am putut salva copia.');
    }
  };

  const restart = () => Alert.alert('Pornești de la zero?', 'Datele de acum se șterg din aplicație. Salvează întâi o copie.', [
    { text: 'Anulează', style: 'cancel' },
    { text: 'Șterge și pornește', style: 'destructive', onPress: () => { void startOver(); } },
  ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 16, padding: 32 }}>
      <T v="h2">Nu pot încărca datele tale</T>
      <T>Nu am șters și nu am schimbat nimic. Încearcă din nou. Dacă tot nu merge, salvează o copie a datelor înainte de orice.</T>
      <Btn title="Încearcă din nou" icon="refresh" onPress={() => { setMsg(''); void useStore.persist.rehydrate(); }} />
      <Btn title="Salvează o copie a datelor" icon="download" variant="secondary" onPress={save} />
      <Btn title="Pornește de la zero" variant="ghost" onPress={restart} />
      {!!msg && <T v="small" color={t.danger}>{msg}</T>}
      {!!error && <T v="small" color={t.muted}>{error}</T>}
    </ScrollView>
  );
}
