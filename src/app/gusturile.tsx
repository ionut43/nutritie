import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable } from 'react-native';
import { ING } from '../data/ingredients';
import { RECIPE } from '../data/recipes';
import { buildTaste, topIngredients } from '../logic/taste';
import { useStore } from '../store/useStore';
import { Btn, Card, FoodImage, Icon, Row, Screen, Section, T, useTheme } from '../ui/kit';

/** Ce a învățat aplicația despre gusturi, și testul de gust (deschis din Setări). */
export default function Tastes() {
  const router = useRouter();
  const ratings = useStore((s) => s.ratings);
  return (
    <Screen edges={['bottom']}>
      <TasteCard ratings={ratings} />
      <Btn title="Testul de gust" onPress={() => router.push('/gusturi')} />
    </Screen>
  );
}

function TasteCard({ ratings }: { ratings: Record<string, { up: number; down: number; skip: number }> }) {
  const t = useTheme();
  const router = useRouter();
  const taste = buildTaste(ratings, RECIPE);
  const { likes, dislikes } = topIngredients(taste);
  const fav = Object.entries(ratings).filter(([id, r]) => RECIPE[id] && r.up > r.down).sort((a, b) => b[1].up - a[1].up).slice(0, 4);
  return (
    <Section title="Gusturile tale">
      <Card style={{ gap: 10 }}>
        {taste.signals === 0 ? (
          <T v="small" color={t.text}>Bifează în ecranul Azi ce ai mâncat și apasă pe degetul sus sau jos. După câteva mese, planurile se potrivesc stilului tău.</T>
        ) : (
          <>
            <T v="small">Am învățat din {taste.signals} {taste.signals === 1 ? 'reacție' : 'reacții'} (note și schimbări din plan).</T>
            {fav.length > 0 && (
              <Row gap={10}>
                {fav.map(([id]) => (
                  <Pressable accessibilityRole="button" key={id} onPress={() => router.push({ pathname: '/reteta/[id]', params: { id } })} style={{ width: 70, gap: 4 }}>
                    <FoodImage recipe={RECIPE[id]} size={70} radius={35} />
                    <T v="small" numberOfLines={2} style={{ fontSize: 11 }}>{RECIPE[id].name}</T>
                  </Pressable>
                ))}
              </Row>
            )}
            {likes.length > 0 && <Row gap={6}><Icon name="thumbs-up" size={14} color={t.accent} /><T v="small" color={t.text} style={{ flex: 1 }}>{likes.map((id) => ING[id].name.toLowerCase()).join(', ')}</T></Row>}
            {dislikes.length > 0 && <Row gap={6}><Icon name="thumbs-down" size={14} color={t.danger} /><T v="small" color={t.text} style={{ flex: 1 }}>{dislikes.map((id) => ING[id].name.toLowerCase()).join(', ')}</T></Row>}
          </>
        )}
      </Card>
    </Section>
  );
}
