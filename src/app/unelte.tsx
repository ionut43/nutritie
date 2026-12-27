import { Stack } from 'expo-router';
import React from 'react';
import { useStore } from '../store/useStore';
import { EquipmentForm } from '../ui/forms';
import { Screen } from '../ui/kit';

export default function Tools() {
  const { settings, updateSettings } = useStore();
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Ce ai în bucătărie' }} />
      <EquipmentForm value={settings.equipment} onChange={(equipment) => updateSettings({ equipment })} />
    </Screen>
  );
}
