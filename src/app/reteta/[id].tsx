import { tr } from '../../i18n/tr';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ING } from '../../data/ingredients';
import { RECIPE } from '../../data/recipes';
import { fmtQty, fmtRon } from '../../logic/format';
import {
  ALLERGEN_LABEL, EQUIPMENT_LABEL, fastAllows, mergeRestrictions, perServing, recipeAllergens, recipeDiet, recipeFits,
} from '../../logic/nutrition';
import { pantryTotals } from '../../logic/pantry';
import { costPerPortion } from '../../logic/planner';
import { MOMENT_LABEL, shareLink, shareText } from '../../logic/recipeShare';
import type { Recipe } from '../../logic/types';
import { friendly } from '../../sync/family';
import { publishRecipe, unpublishRecipe } from '../../sync/publicRecipes';
import { useStore } from '../../store/useStore';
import { Btn, DISPLAY, Icon, IconBtn, Notice, NumberField, Row, Section, Segmented, T, useTheme } from '../../ui/kit';
import { Cloth, Dish, LineRow } from '../../ui/table';
import { CUISINE_LABEL } from '../../ui/visual';

export default function RecipeDetail() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const dish = Math.round(Math.max(170, Math.min(240, win.width * 0.6, win.height * 0.28)));
  const { id, portions: p0 } = useLocalSearchParams<{ id: string; portions?: string }>();
  const r = RECIPE[id];
  const { liked, disliked, toggleLike, toggleDislike, members, pantry, prices, storePrices, settings } = useStore();
  const [portions, setPortions] = useState(() => {
    const v = parseFloat(p0 ?? '');
    return Number.isFinite(v) && v > 0 ? Math.max(1, Math.ceil(v - 0.2)) : r?.servings ?? 1;
  });
  const [tab, setTab] = useState<'ing' | 'pasi'>('ing');
  if (!r) return <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: 16 }}><T>Rețeta nu există.</T></SafeAreaView>;
  const ps = perServing(r);
  const k = portions / r.servings;
  const allergens = recipeAllergens(r);
  const rs = mergeRestrictions(members);
  const conflict = !recipeFits(r, rs);
  const pan = pantryTotals(pantry);
  const diet = recipeDiet(r);
  const store = settings.mainStore;
  const isLiked = liked.includes(r.id);
  // timpul, prețul și caloriile stau mari; restul pe un rând mic
  const key: [string, string][] = [[`${r.prep} min`, 'de gătit'], [fmtRon(costPerPortion(r, prices, store, storePrices)), 'porția'], [`${Math.round(ps.kcal)}`, 'kcal']];
  const extra = [
    r.keepsDays > 0 ? `ține ${r.keepsDays} ${r.keepsDays === 1 ? 'zi' : 'zile'}` : '', r.freezable ? 'se congelează' : '',
    fastAllows('strict', r) ? 'de post' : fastAllows('fish_ok', r) ? 'post cu pește' : diet === 'vegetarian' ? 'vegetariană' : '',
    r.cuisine ? CUISINE_LABEL[r.cuisine].toLowerCase() : '',
  ].filter(Boolean);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 50 }} showsVerticalScrollIndicator={false}>
        <View style={{ zIndex: 1 }}>
          <Cloth style={{ paddingTop: Math.max(insets.top, 14) + 6, paddingBottom: 30 }}>
            <Row style={{ justifyContent: 'space-between', paddingHorizontal: 16 }}>
              <IconBtn icon="chevron-back" label="Înapoi" tone="card" onPress={() => router.back()} />
              <Row>
                {r.custom && <IconBtn icon="create" label="Schimbă rețeta" tone="card" onPress={() => router.push({ pathname: '/reteta-noua', params: { id: r.id } })} />}
                <IconBtn icon={isLiked ? 'heart' : 'heart-outline'} label={isLiked ? 'Nu mai e preferată' : 'Îmi place'} tone="card" color={isLiked ? t.primary : undefined} onPress={() => toggleLike(r.id)} />
              </Row>
            </Row>
            <View style={{ alignSelf: 'center' }}><Dish recipe={r} size={dish} /></View>
          </Cloth>
          {!r.photo && !r.custom && (
            <View style={{ position: 'absolute', right: 12, bottom: 8, backgroundColor: t.bg, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 }}>
              <T v="small" style={{ fontSize: 12 }}>poză generată cu AI</T>
            </View>
          )}
        </View>
        <View style={{ paddingHorizontal: 24, paddingTop: 20, gap: 22 }}>
          <View style={{ gap: 12 }}>
            <T v="big">{r.name}</T>
            <View style={{ flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.border, paddingVertical: 12 }}>
              {key.map(([v, label]) => (
                <View key={label} style={{ flex: 1, alignItems: 'center' }}>
                  <T v="h2">{v}</T>
                  <T v="small">{label}</T>
                </View>
              ))}
            </View>
            {extra.length > 0 && <T v="small">{extra.join(', ')}</T>}
            {r.custom && (r.author || r.moments?.length) ? (
              <T v="small">{[r.author ? `Făcută de ${r.author}` : '', (r.moments ?? []).map((m) => MOMENT_LABEL[m].toLowerCase()).join(', ')].filter(Boolean).join(', ')}</T>
            ) : null}
          </View>

          {r.custom && (
            <Btn title="Trimite rețeta" icon="share-social-outline" variant="outline"
              onPress={() => Share.share({ message: tr(shareText(r, shareLink(r, useStore.getState().customIngredients))) }).catch(() => {})} />
          )}
          {r.custom && <PublishBlock r={r} />}

          {conflict && <Notice tone="danger" icon="warning" text="Rețeta nu respectă dieta, alergiile sau ce nu mănâncă cineva din casă. Nu apare în planuri." />}

          <Segmented options={[{ label: 'Ingrediente', value: 'ing' }, { label: r.steps.length === 1 ? 'Cum se face (1 pas)' : `Cum se face (${r.steps.length} pași)`, value: 'pasi' }]} value={tab} onChange={setTab} />

          {tab === 'ing' && (
          <View style={{ gap: 10 }}>
            <NumberField label={p0 ? 'Porții (din planul tău)' : 'Porții'} value={portions} step={1} min={1} max={40} onChange={setPortions} />
            <View>
              {r.ing.map(([iid, g], i) => {
                const staple = ING[iid]?.staple;
                const have = (pan[iid] ?? 0) >= g * k;
                return (
                  <View key={iid} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: t.border }}>
                    <T style={{ flex: 1, fontSize: 17 }}>{ING[iid]?.name}</T>
                    <T v="small" color={have ? t.accent : t.muted} style={have ? { fontWeight: '700' } : undefined}>{have ? 'ai' : staple ? 'de bază' : 'lipsește'}</T>
                    <T style={{ fontWeight: '700', minWidth: 64, textAlign: 'right' }}>{fmtQty(iid, g * k)}</T>
                  </View>
                );
              })}
            </View>
          </View>
          )}

          {tab === 'pasi' && (
          <View style={{ gap: 14 }}>
            {r.steps.map((s, i) => (
              <Row key={i} style={{ alignItems: 'flex-start' }} gap={12}>
                <T color={t.primary} style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 26, width: 26 }}>{i + 1}</T>
                <T style={{ flex: 1, fontSize: 17, lineHeight: 25 }}>{s}</T>
              </Row>
            ))}
            {portions / r.servings > 1.6 && <T v="small">Cantitatea e mai mare decât rețeta de bază: folosește o oală sau tavă mai mare și adaugă câteva minute la gătit.</T>}
          </View>
          )}

          <Section title="Ai nevoie de">
            <T>{r.equipment.length === 0 ? 'Nimic special.' : r.equipment.map((g) => g.map((e) => EQUIPMENT_LABEL[e].toLowerCase()).join(' sau ')).join(', ')}</T>
          </Section>

          {allergens.length > 0 && (
            <Section title="Alergeni"><T>{allergens.map((a) => ALLERGEN_LABEL[a].toLowerCase()).join(', ')}</T></Section>
          )}

          <Section title="Valori pe porție">
            <Row style={{ justifyContent: 'space-between' }}>
              <Stat label="kcal" v={Math.round(ps.kcal)} />
              <Stat label="proteine" v={`${Math.round(ps.p)} g`} />
              <Stat label="carbo" v={`${Math.round(ps.c)} g`} />
              <Stat label="grăsimi" v={`${Math.round(ps.f)} g`} />
            </Row>
            <T v="small">Fibre {ps.fib.toFixed(1).replace('.', ',')} g, zaharuri {ps.sug.toFixed(1).replace('.', ',')} g, sare {ps.salt.toFixed(1).replace('.', ',')} g. Din USDA FoodData Central.</T>
          </Section>

          <Pressable accessibilityRole="button" onPress={() => toggleDislike(r.id)}>
            <Row gap={8} style={{ justifyContent: 'center', padding: 10 }}>
              <Icon name="thumbs-down" size={16} color={disliked.includes(r.id) ? t.danger : t.muted} />
              <T v="small" color={disliked.includes(r.id) ? t.danger : t.muted} style={{ fontWeight: '700' }}>
                {disliked.includes(r.id) ? 'Nu apare în planuri (atinge ca s-o readuci)' : 'Nu-mi place, nu mi-o mai propune'}
              </T>
            </Row>
          </Pressable>
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 14), borderTopWidth: 1, borderTopColor: t.border }}>
        <Btn title="Gătește" onPress={() => router.push({ pathname: '/gatit/[id]', params: { id: r.id, portions: String(portions) } })} />
      </View>
    </View>
  );
}

function Stat({ label, v }: { label: string; v: string | number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <T v="h2">{v}</T>
      <T v="small">{label}</T>
    </View>
  );
}

/** rețeta ta la „Rețete de la alții”: o publici, o actualizezi sau o retragi */
function PublishBlock({ r }: { r: Recipe }) {
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const author = r.author?.trim() || useStore.getState().members.find((m) => m.isMain)?.name.trim() || '';
  const run = async (f: () => Promise<string>) => {
    setBusy(true); setMsg(null);
    try { setMsg({ ok: true, text: await f() }); } catch (e) { setMsg({ ok: false, text: friendly(e) }); } finally { setBusy(false); }
  };
  const publish = () => run(async () => {
    const id = await publishRecipe(r, useStore.getState().customIngredients, author, r.publicId);
    useStore.getState().saveRecipe({ ...r, publicId: id });
    return r.publicId ? 'Am actualizat rețeta publicată.' : `Rețeta e la „Rețete de la alții”, cu „făcută de ${author || 'Anonim'}”.`;
  });
  const unpublish = () => run(async () => {
    if (r.publicId) await unpublishRecipe(r.publicId);
    const { publicId: _p, ...rest } = r;
    useStore.getState().saveRecipe(rest);
    return 'Am retras-o. Rămâne la rețetele tale.';
  });
  return (
    <View style={{ gap: 6 }}>
      <Row>
        <Btn title={r.publicId ? 'Actualizează rețeta publicată' : 'Publică pentru toți'} icon="globe-outline" variant="secondary" small style={{ flex: 1 }} disabled={busy} onPress={publish} />
        {r.publicId && <Btn title="Retrage" icon="eye-off-outline" variant="ghost" small disabled={busy} onPress={unpublish} />}
      </Row>
      {!r.publicId && <T v="small">O vede oricine are aplicația, cu numele „{author || 'Anonim'}”. Poza nu se trimite.</T>}
      {msg && <T v="small" color={msg.ok ? t.primary : t.danger}>{msg.text}</T>}
    </View>
  );
}
