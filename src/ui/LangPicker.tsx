import React from 'react';
import { useStore } from '../store/useStore';
import { Segmented } from './kit';

/** limba aplicației (doar pe telefonul ăsta, nu pentru toată familia) */
export function LangPicker() {
  const lang = useStore((s) => s.lang);
  const setLanguage = useStore((s) => s.setLanguage);
  return <Segmented options={[{ label: 'Română', value: 'ro' }, { label: 'English', value: 'en' }]} value={lang} onChange={(l) => setLanguage(l as 'ro' | 'en')} />;
}
