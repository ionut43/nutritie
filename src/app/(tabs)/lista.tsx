import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Screen } from '../../ui/kit';
import { PantryView } from '../../ui/PantryView';
import { ShoppingView } from '../../ui/ShoppingView';
import { LineTabs } from '../../ui/table';

/** Cumpărăturile: lista săptămânii și ce ai deja acasă */
export default function ListTab() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'lista' | 'camara'>(params.tab === 'camara' ? 'camara' : 'lista');
  // consum alegerea: altfel a doua oară, cu aceeași alegere, pagina rămânea pe cealaltă listă
  useEffect(() => {
    if (params.tab !== 'camara' && params.tab !== 'lista') return;
    setTab(params.tab);
    router.setParams({ tab: undefined });
  }, [params.tab, router]);
  const tabs = <LineTabs options={[{ label: 'Lista', value: 'lista' }, { label: 'Ce am acasă', value: 'camara' }]} value={tab} onChange={setTab} />;
  return tab === 'lista' ? <ShoppingView header={tabs} /> : <Screen>{tabs}<PantryView /></Screen>;
}
