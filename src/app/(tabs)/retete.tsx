import { tr } from '../../i18n/tr';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ING } from '../../data/ingredients';
import { RECIPES } from '../../data/recipes';
import { fastAllows, hasEquipment, mergeRestrictions, perServing, proteinKind, recipeFits } from '../../logic/nutrition';
import { costPerPortion } from '../../logic/planner';
import type { Cuisine, Recipe, RecipeMeal } from '../../logic/types';
import { useStore } from '../../store/useStore';
import { Btn, Chip, Field, Row, T, useTheme } from '../../ui/kit';
import { RecipeTile } from '../../ui/shared';
import { CUISINE_LABEL } from '../../ui/visual';

type F = 'toate' | 'acasa' | 'ieftin' | RecipeMeal | 'desert' | 'post' | 'rapid' | 'proteic' | 'fara_carne' | 'favorite' | 'ale_mele';

const FILTERS: [F, string][] = [
  ['toate', 'Toate'], ['rapid', 'Rapide'], ['ieftin', 'Ieftine'], ['acasa', 'Ce am acasă'], ['favorite', 'Favorite'], ['principal', 'Prânz și cină'], ['mic_dejun', 'Mic dejun'], ['gustare', 'Gustări'], ['desert', 'Deserturi'],
  ['proteic', 'Multe proteine'], ['fara_carne', 'Fără carne'], ['post', 'De post'], ['ale_mele', 'Ale mele'],
];

export default function Recipes() {
  const t = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { members, settings, liked, disliked, customRecipes, pantry, prices, storePrices } = useStore();
  const [q, setQ] = useState('');
  const [f, setF] = useState<F>('toate');
  const [cu, setCu] = useState<Cuisine | 'all'>('all');
  const [fitOnly, setFitOnly] = useState(true);
  const [more, setMore] = useState(false);
  const rs = mergeRestrictions(members);
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const store = settings.mainStore;
  // „Ce am acasă”: ai cel puțin jumătate din ingredientele care contează, cele mai complete primele
  const have = useMemo(() => new Set(pantry.filter((p) => p.g > 0).map((p) => p.ingId)), [pantry]);
  const cover = (r: Recipe) => { const real = r.ing.filter(([id]) => !ING[id]?.staple && !ING[id]?.basic); return real.length ? real.filter(([id]) => have.has(id)).length / real.length : 0; };
  const list = useMemo(() => RECIPES.filter((r) => {
    if (r.tags?.includes('garnitura')) return false;
    if (q && !norm(r.name).includes(norm(q)) && !norm(r.en ?? '').includes(norm(q)) && !r.ing.some(([id]) => norm(id).includes(norm(q)) || norm(tr(ING[id]?.name ?? '')).includes(norm(q)))) return false;
    if (fitOnly && (!recipeFits(r, rs) || !hasEquipment(r, settings.equipment))) return false;
    if (cu !== 'all' && r.cuisine !== cu) return false;
    const ps = perServing(r);
    switch (f) {
      case 'mic_dejun': case 'principal': return r.meal.includes(f);
      case 'gustare': return r.meal.includes('gustare') && !r.tags?.includes('desert');
      case 'desert': return !!r.tags?.includes('desert');
      case 'post': return fastAllows('strict', r);
      case 'fara_carne': return ['leguminoase', 'oua_lactate', 'legume'].includes(proteinKind(r)) && r.meal.includes('principal');
      case 'rapid': return r.prep <= 30;
      case 'ieftin': return r.meal.includes('principal') && !r.tags?.includes('side') && costPerPortion(r, prices, store, storePrices) <= 9;
      case 'acasa': return cover(r) >= 0.5;
      case 'proteic': return ps.kcal > 0 && (ps.p * 4) / ps.kcal >= 0.28;
      case 'favorite': return liked.includes(r.id);
      case 'ale_mele': return !!r.custom;
      default: return true;
    }
  }).sort((a, b) => (f === 'acasa' ? cover(b) - cover(a) : 0) || Number(disliked.includes(a.id)) - Number(disliked.includes(b.id)) || Number(!!b.custom) - Number(!!a.custom)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [q, f, cu, fitOnly, members, settings.equipment, liked, disliked, customRecipes, have, store]);

  const colW = (Math.min(width, 700) - 16 * 2 - 12) / 2;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <FlatList
        data={list}
        keyExtractor={(r) => r.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        windowSize={7}
        ListHeaderComponent={(
          <View style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <T v="big">Rețete</T>
              <Btn title="A ta" icon="add" small variant="outline" onPress={() => router.push('/reteta-noua')} />
            </Row>
            <Field value={q} onChangeText={setQ} placeholder={tr("Caută un fel sau un ingredient")} icon="search" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
              {FILTERS.map(([v, l]) => (
                <Pressable key={v} onPress={() => setF(v)} accessibilityRole="button" accessibilityState={{ selected: f === v }} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T style={{ fontSize: 16, fontWeight: '700' }} color={f === v ? t.primary : t.muted}>{l}</T>
                </Pressable>
              ))}
            </ScrollView>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="small">{list.length} {list.length === 1 ? 'rețetă' : list.length % 100 >= 1 && list.length % 100 < 20 ? 'rețete' : 'de rețete'}{fitOnly ? ', potrivite pentru voi' : ''}</T>
              <Pressable onPress={() => setMore(!more)} hitSlop={10} accessibilityRole="button"><T v="small" color={t.primary} style={{ fontWeight: '700' }}>{more ? 'Mai puțin' : 'Mai multe filtre'}</T></Pressable>
            </Row>
            <T v="small">Pozele sunt orientative, generate cu AI.</T>
            <Pressable onPress={() => router.push('/comunitate')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="small" color={t.primary} style={{ fontWeight: '700' }}>Rețete de la alții ›</T>
            </Pressable>
            {more && (
              <Row wrap gap={8}>
                <Chip label="Doar ce ni se potrivește" selected={fitOnly} onPress={() => setFitOnly(!fitOnly)} />
                <Chip label="Orice bucătărie" selected={cu === 'all'} onPress={() => setCu('all')} />
                {(Object.keys(CUISINE_LABEL) as Cuisine[]).map((c) => <Chip key={c} label={CUISINE_LABEL[c]} selected={cu === c} onPress={() => setCu(c)} />)}
              </Row>
            )}
          </View>
        )}
        ListEmptyComponent={<T v="small" style={{ textAlign: 'center', marginTop: 30 }}>{f === 'acasa' && !have.size ? 'Adaugă ce ai în casă la Cumpărături, „Ce am acasă”, și îți arăt ce poți găti.' : 'Nicio rețetă nu se potrivește. Schimbă filtrele.'}</T>}
        renderItem={({ item }) => {
          const ps = perServing(item);
          return (
            <RecipeTile r={item} width={colW} onPress={() => router.push({ pathname: '/reteta/[id]', params: { id: item.id } })}
              sub={`${item.prep} min, ${Math.round(ps.kcal)} kcal${disliked.includes(item.id) ? ', nu-ți place' : ''}`} />
          );
        }}
      />
    </SafeAreaView>
  );
}
