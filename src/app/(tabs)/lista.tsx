import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Screen } from '../../ui/kit';
import { PantryView } from '../../ui/PantryView';
import { ShoppingView } from '../../ui/ShoppingView';
import { LineTabs } from '../../ui/table';

/** Cumpărăturile: lista săptămânii și ce ai deja acasă */
export default function ListTab() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'lista' | 'camara'>(params.tab === 'camara' ? 'camara' : 'lista');
  useEffect(() => { if (params.tab === 'camara' || params.tab === 'lista') setTab(params.tab); }, [params.tab]);
  const tabs = <LineTabs options={[{ label: 'Lista', value: 'lista' }, { label: 'Ce am acasă', value: 'camara' }]} value={tab} onChange={setTab} />;
  return tab === 'lista' ? <ShoppingView header={tabs} /> : <Screen>{tabs}<PantryView /></Screen>;
}
