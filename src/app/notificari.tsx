import { Alert } from '../i18n/Text';
import React from 'react';
import { Platform } from 'react-native';
import { useStore } from '../store/useStore';
import { ToggleRow } from '../ui/forms';
import { Screen } from '../ui/kit';
import { biometricsAvailable, confirmIdentity } from '../ui/LockGate';
import { ensurePermission } from '../ui/notify';

/** Notificările și blocarea aplicației (deschis din Setări). */
export default function Notifications() {
  const { lockEnabled, setLock, notifyExpiry, setNotifyExpiry } = useStore();
  return (
    <Screen edges={['bottom']}>
        {Platform.OS !== 'web' && <ToggleRow title="Când expiră alimentele" desc="Cu o zi înainte la 18:00 și în ziua expirării la 9:00."
          value={notifyExpiry} onChange={async (v) => {
            if (v && !(await ensurePermission())) { Alert.alert('Notificările sunt oprite', 'Pornește-le din Setările telefonului → Nam-nam → Notificări.'); return; }
            setNotifyExpiry(v);
          }} />}
        <ToggleRow title="Blocare cu Face ID / amprentă" desc="Greutatea, caloriile și jurnalul nu pleacă de pe telefon."
          value={lockEnabled} onChange={async (v) => {
            if (v && !(await biometricsAvailable())) { Alert.alert('Nu e disponibil', 'Activează Face ID, amprenta sau un cod în setările telefonului.'); return; }
            if (await confirmIdentity()) setLock(v);
          }} />
    </Screen>
  );
}
