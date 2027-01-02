import { Alert } from '../i18n/Text';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable } from 'react-native';
import { daysBetween, fmtDate, fromISO, todayISO } from '../logic/dates';
import { useStore } from '../store/useStore';
import { autoBackups, exportBackup, pickBackup, readBackup } from '../ui/backup';
import { Btn, Card, Row, Screen, T, useTheme } from '../ui/kit';

/** Backup: salvezi și restaurezi datele (deschis din Setări). */
export default function Backup() {
  const t = useTheme();
  const router = useRouter();
  const { importData, lastBackupISO } = useStore();
  const copies = autoBackups();
  return (
    <Screen edges={['bottom']}>
        <Card style={{ gap: 10 }}>
          <T v="h3">Backup</T>
          <T v="small">{lastBackupISO ? `Ultimul backup: acum ${Math.max(0, daysBetween(lastBackupISO.slice(0, 10), todayISO()))} zile` : 'Nu ai făcut încă niciun backup.'} Salvează-l în iCloud Drive, Google Drive sau pe e-mail.</T>
          {copies.length > 0 && (
            <Pressable onPress={() => Alert.alert('Restaurezi copia automată?', `Datele de acum se înlocuiesc cu cele din ${fmtDate(fromISO(copies[0].dateISO))}.`, [
              { text: 'Nu', style: 'cancel' },
              { text: 'Restaurează', style: 'destructive', onPress: async () => { const d = await readBackup(copies[0].uri); if (d && importData(d)) router.replace('/'); } },
            ])}>
              <T v="small">Copie automată pe telefon: {fmtDate(fromISO(copies[0].dateISO))}. <T v="small" color={t.primary} style={{ fontWeight: '700' }}>Restaureaz-o</T></T>
            </Pressable>
          )}
          <Row>
            <Btn title="Fă backup" icon="cloud-upload" small onPress={() => exportBackup().catch(() => Alert.alert('Nu am putut salva backup-ul'))} style={{ flex: 1 }} />
            <Btn title="Restaurează" icon="cloud-download" small variant="secondary" style={{ flex: 1 }} onPress={async () => {
              const d = await pickBackup();
              if (!d) { Alert.alert('Fișier invalid', 'Alege un fișier de backup făcut din aplicație.'); return; }
              Alert.alert('Restaurezi backup-ul?', 'Datele de acum de pe telefon se înlocuiesc cu cele din backup.', [
                { text: 'Nu', style: 'cancel' }, { text: 'Restaurează', style: 'destructive', onPress: () => { if (importData(d)) router.replace('/'); } },
              ]);
            }} />
          </Row>
        </Card>
    </Screen>
  );
}
