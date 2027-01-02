import React from 'react';
import { FEATURES, featureOn } from '../logic/features';
import { useStore } from '../store/useStore';
import { ToggleRow } from '../ui/forms';
import { Screen } from '../ui/kit';

/** Funcțiile în plus, pornite sau oprite (deschis din Setări). */
export default function Features() {
  const { setFeature } = useStore();
  const st = useStore();
  const on = (f: Parameters<typeof featureOn>[1]) => featureOn(st, f);
  return (
    <Screen edges={['bottom']}>
        {FEATURES.filter((f) => f.id !== 'cantar' && f.id !== 'camara' && f.id !== 'familie' && f.id !== 'preturi').map((f) => (
          <ToggleRow key={f.id} title={f.title} desc={f.desc} value={on(f.id)} onChange={(v) => setFeature(f.id, v)} />
        ))}
    </Screen>
  );
}
