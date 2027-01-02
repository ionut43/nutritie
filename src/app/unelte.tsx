import { tr } from '../i18n/tr';
import { Stack } from 'expo-router';
import React from 'react';
import { useStore } from '../store/useStore';
import { KitchenScene } from '../ui/KitchenScene';
import { Screen, T } from '../ui/kit';

export default function Tools() {
  const { settings, updateSettings } = useStore();
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: tr('Ce ai în bucătărie') }} />
      <T>Atinge ce ai. Ce lipsește rămâne trasat pe perete. Planul alege doar rețete pe care le poți găti.</T>
      <KitchenScene value={settings.equipment} onToggle={(e) => updateSettings({
        equipment: settings.equipment.includes(e) ? settings.equipment.filter((x) => x !== e) : [...settings.equipment, e],
      })} />
    </Screen>
  );
}
