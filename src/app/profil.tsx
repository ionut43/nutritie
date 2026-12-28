import { LangPicker } from '../ui/LangPicker';
import { Alert } from '../i18n/Text';
import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, Share, TextInput, View } from 'react-native';
import { ING } from '../data/ingredients';
import { RECIPE } from '../data/recipes';
import { addDays, daysBetween, fmtDate, fromISO, todayISO, toISO, weekdayMon } from '../logic/dates';
import { computeTargets, PORTION, portionOf } from '../logic/energy';
import { fmtRon } from '../logic/format';
import { mealLabel } from '../logic/planner';
import { buildTaste, topIngredients } from '../logic/taste';
import { foodSpent } from '../logic/types';
import { FEATURES, featureOn } from '../logic/features';
import { useActiveMember, useStore } from '../store/useStore';
import { autoBackups, exportBackup, pickBackup, readBackup } from '../ui/backup';
import { ToggleRow } from '../ui/forms';
import { Btn, Card, DISPLAY, Divider, FoodImage, Icon, Row, Screen, Section, T, useTheme } from '../ui/kit';
import { biometricsAvailable, confirmIdentity } from '../ui/LockGate';
import { AppVersionRow } from '../ui/UpdateBanner';
import { currentVersion } from '../ui/appUpdate';
import { lastScreen } from '../ui/lastScreen';
import { ensurePermission } from '../ui/notify';
import { Avatar } from '../ui/shared';
import { STORE } from '../logic/stores';
import { ClothPicker, LineRow, PageTitle } from '../ui/table';

/** versiunea și pagina de dinainte de Setări, ca să știm unde s-a întâmplat */
const where = () => `${tr('Pagina')}: ${lastScreen()}\n${tr('Versiunea')}: ${currentVersion() || 'web'}, ${Platform.OS} ${Platform.Version ?? ''}`.trim();

const GOAL_SHORT = { slabire: 'Slăbesc', mentinere: 'Mă mențin', masa: 'Iau în greutate' } as const;

/** Setările: se deschid din butonul de sus al primei pagini. Greutatea și caloriile sunt în „Doar pentru tine”. */
export function ProfileScreen() {
  const t = useTheme();
  const router = useRouter();
  const { members, resetAll, lockEnabled, setLock, notifyExpiry, setNotifyExpiry, ratings, importData, lastBackupISO, spend, settings, setFeature, updateSettings, family } = useStore();
  const st = useStore();
  const on = (f: Parameters<typeof featureOn>[1]) => featureOn(st, f);
  const main = useActiveMember();
  const [fb, setFb] = useState(false);
  const [fbText, setFbText] = useState('');
  if (!main) return null;
  const tg = computeTargets(main);
  const others = members.filter((m) => !m.isMain);
  const copies = autoBackups();

  // cheltuieli pe ultimele 6 săptămâni
  const monday = addDays(fromISO(todayISO()), -weekdayMon(new Date()));
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const s = toISO(addDays(monday, -7 * (5 - i)));
    const e = toISO(addDays(monday, -7 * (5 - i) + 6));
    return { s, sum: spend.filter((x) => x.dateISO >= s && x.dateISO <= e).reduce((a, x) => a + foodSpent(x), 0) };
  });
  const maxW = Math.max(settings.budgetRon, ...weeks.map((x) => x.sum)) || 1;

  return (
    <Screen>
      <PageTitle title="Setări" onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={{ gap: 10, marginTop: 4 }}>
        <T v="h3">Limba</T>
        <LangPicker />
      </View>
      <View style={{ gap: 10, marginTop: 4 }}>
        <T v="h3">Fața de masă</T>
        <ClothPicker value={settings.theme ?? 'email'} onChange={(theme) => updateSettings({ theme })} />
      </View>
      {Platform.OS === 'android' && <Card style={{ gap: 6 }}><AppVersionRow /></Card>}
      <View style={{ borderTopWidth: 1, borderTopColor: t.border }}>
        <LineRow title="Greutate și calorii" value="doar tu le vezi" onPress={() => router.push('/tu')} />
        <LineRow title="Date personale și obiectiv" value={main.portion ? 'necompletate' : GOAL_SHORT[tg.goal].toLowerCase()} onPress={() => (main.portion ? router.push('/tu') : router.push({ pathname: '/membru/[id]', params: { id: main.id } }))} />
        <LineRow title="Familia" value={family ? family.name : members.length > 1 ? `${members.length} persoane` : 'doar tu'} onPress={() => router.push('/familie')} />
        <LineRow title="Buget pe săptămână" value={fmtRon(settings.budgetRon)} onPress={() => router.push('/setari')} />
        <LineRow title="Magazine și prețuri" value={STORE[settings.mainStore ?? 'lidl'].name} onPress={() => router.push('/magazine')} />
        <LineRow title="Mese, mic dejun și zile de gătit" value={`${settings.slots.length} mese pe zi`} onPress={() => router.push('/setari')} />
        <LineRow title="Unelte de gătit" value={`${settings.equipment.length} pe raft`} onPress={() => router.push('/unelte')} />
        <LineRow title="Ce mănânc și ce nu" onPress={() => router.push('/preferinte')} />
        <LineRow title="Testul de gust" onPress={() => router.push('/gusturi')} />
        <LineRow title="Prețurile ingredientelor" onPress={() => router.push('/preturi')} />
        <LineRow title="Rețete de la alții" onPress={() => router.push('/comunitate')} last />
      </View>

      <Section title="Cheltuieli" right={<Btn title="Toate" small variant="ghost" onPress={() => router.push('/cheltuieli')} />}>
        {spend.length === 0 ? (
          <Card onPress={() => router.push('/cheltuieli')} style={{ gap: 6 }}>
            <T style={{ fontFamily: DISPLAY }}>Încă nimic aici</T>
            <T v="small">După ce termini cumpărăturile din listă sau faci o poză bonului, aici vezi cât ai cheltuit în fiecare săptămână față de buget.</T>
          </Card>
        ) : (<>
        <Card onPress={() => router.push('/cheltuieli')} style={{ gap: 10 }}>
          <View style={{ height: 110, flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            {weeks.map((x, i) => (
              <View key={x.s} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <T v="small" style={{ fontSize: 11 }}>{x.sum ? Math.round(x.sum) : ''}</T>
                <View style={{ width: '100%', height: Math.max(4, (x.sum / maxW) * 80), borderRadius: 8,
                  backgroundColor: i === weeks.length - 1 ? t.primary : t.muted, opacity: i === weeks.length - 1 ? 1 : 0.45 }} />
              </View>
            ))}
          </View>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="small">ultimele 6 săptămâni</T>
            <T v="small">buget {fmtRon(settings.budgetRon)}/săpt.</T>
          </Row>
        </Card>
        <Btn title="Rezumatul săptămânii trecute" variant="secondary" icon="sparkles" small onPress={() => router.push('/recap')} />
        </>)}
      </Section>

      <TasteCard ratings={ratings} />

      <Section title="Funcții în plus">
        {FEATURES.filter((f) => f.id !== 'cantar' && f.id !== 'camara' && f.id !== 'familie' && f.id !== 'preturi').map((f) => (
          <ToggleRow key={f.id} title={f.title} desc={f.desc} value={on(f.id)} onChange={(v) => setFeature(f.id, v)} />
        ))}
      </Section>

      {<Section title="Cine mănâncă acasă" right={<Btn title="Adaugă" icon="add" small variant="ghost" onPress={() => router.push({ pathname: '/membru/[id]', params: { id: 'nou' } })} />}>
        {others.length === 0 ? <T v="small">Gătești doar pentru tine. Adaugă partenerul sau copiii și alege săptămânal cine mănâncă acasă. Fiecare are porția lui.</T> : (
          <Card style={{ gap: 0, paddingVertical: 4 }}>
            {others.map((m, i) => {
              return (
                <View key={m.id}>
                  {i > 0 && <Divider />}
                  <Pressable onPress={() => router.push({ pathname: '/membru/[id]', params: { id: m.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                    <Avatar name={m.name} color={t.accent} size={38} />
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: '700' }}>{m.name}</T>
                      <T v="small">{PORTION[portionOf(m)].label}{m.away?.filter((x) => settings.slots.includes(x)).length ? `, nu e acasă la ${m.away.filter((x) => settings.slots.includes(x)).map((x) => mealLabel(x).toLowerCase()).join(' și ')}` : ', mănâncă acasă la toate mesele'}</T>
                    </View>
                    <Icon name="chevron-forward" color={t.muted} size={18} />
                  </Pressable>
                </View>
              );
            })}
          </Card>
        )}
        {others.length > 0 && <T v="small">Mâncați aceleași feluri, fiecare în porția lui; lista și cămara sunt comune. Atinge o masă ca să vezi porțiile fiecăruia.</T>}
      </Section>}

      <Section title={Platform.OS === 'web' ? 'Siguranță' : 'Notificări și siguranță'}>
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
        <Card style={{ gap: 10 }}>
          <T v="h3">Backup</T>
          <T v="small">{lastBackupISO ? `Ultimul backup: acum ${Math.max(0, daysBetween(lastBackupISO.slice(0, 10), todayISO()))} zile` : 'Nu ai făcut încă niciun backup.'} Salvează-l în iCloud Drive, Google Drive sau pe e-mail.</T>
          {copies.length > 0 && (
            <Pressable onPress={() => Alert.alert('Restaurezi copia automată?', `Datele de acum se înlocuiesc cu cele din ${fmtDate(fromISO(copies[0].dateISO))}.`, [
              { text: 'Nu', style: 'cancel' },
              { text: 'Restaurează', style: 'destructive', onPress: async () => { const d = await readBackup(copies[0].uri); if (d && importData(d)) router.replace('/'); } },
            ])}>
              <T v="small">Copie automată pe telefon: {fmtDate(fromISO(copies[0].dateISO))}. <T v="small" color={t.primary} style={{ fontWeight: '700' }}>Restaureaz-o</T></T>
            </Pressable>
          )}
          <Row>
            <Btn title="Fă backup" icon="cloud-upload" small onPress={() => exportBackup().catch(() => Alert.alert('Nu am putut salva backup-ul'))} style={{ flex: 1 }} />
            <Btn title="Restaurează" icon="cloud-download" small variant="secondary" style={{ flex: 1 }} onPress={async () => {
              const d = await pickBackup();
              if (!d) { Alert.alert('Fișier invalid', 'Alege un fișier de backup făcut din aplicație.'); return; }
              Alert.alert('Restaurezi backup-ul?', 'Datele de acum de pe telefon se înlocuiesc cu cele din backup.', [
                { text: 'Nu', style: 'cancel' }, { text: 'Restaurează', style: 'destructive', onPress: () => { if (importData(d)) router.replace('/'); } },
              ]);
            }} />
          </Row>
        </Card>
      </Section>

      <Card onPress={() => setFb(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="chatbubble-ellipses-outline" color={t.primary} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '600' }}>Spune-ne ce nu merge</T>
          <T v="small">Scrii cum îți vine și trimiți pe WhatsApp sau pe mail. Pun în mesaj doar versiunea și pagina pe care erai.</T>
        </View>
        <Icon name="chevron-forward" color={t.muted} size={18} />
      </Card>
      <Modal visible={fb} transparent animationType="slide" onRequestClose={() => setFb(false)}>
        <Pressable onPress={() => setFb(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <Pressable style={{ backgroundColor: t.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 12, paddingBottom: 34 }}>
            <T v="h2">Ce nu merge?</T>
            <TextInput value={fbText} onChangeText={setFbText} multiline placeholder={tr("ex. mi-e greu să găsesc unde adaug o masă")} placeholderTextColor={t.muted}
              style={{ minHeight: 120, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 12, fontSize: 16, color: t.text, backgroundColor: t.card, textAlignVertical: 'top' }} />
            <Btn title="Trimite" icon="send" disabled={!fbText.trim()} onPress={() => {
              Share.share({ message: `${tr('Părere despre Nam-nam:')}\n\n${fbText.trim()}\n\n${where()}` }).then(() => { setFb(false); setFbText(''); }).catch(() => {});
            }} />
          </Pressable>
        </Pressable>
      </Modal>

      <Card onPress={() => router.push('/problema')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="bug-outline" color={t.primary} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '600' }}>Raportează o problemă</T>
          <T v="small">Dacă aplicația s-a închis, aici vezi de ce și îmi poți trimite.</T>
        </View>
        <Icon name="chevron-forward" color={t.muted} />
      </Card>

      <Section title="Despre">
        <T v="small">
          Necesarul caloric: ecuațiile EER 2023 ale Academiilor Naționale din SUA, făcute pe consumul măsurat la circa 8.000 de oameni. E o estimare: ținta se corectează după cântăririle tale.
          Valori nutriționale: USDA FoodData Central. Rețetele sunt scrise de noi, iar imaginile lor sunt generate cu AI. Aplicația nu înlocuiește sfatul unui medic sau nutriționist.
        </T>
        <Btn title="Șterge toate datele" variant="danger" icon="trash" small onPress={() => Alert.alert('Ștergi tot?', 'Profilul, planurile, cămara și istoricul se șterg de pe telefon.', [
          { text: 'Nu', style: 'cancel' }, { text: 'Șterge tot', style: 'destructive', onPress: () => { resetAll(); router.replace('/onboarding'); } },
        ])} />
      </Section>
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
                  <Pressable key={id} onPress={() => router.push({ pathname: '/reteta/[id]', params: { id } })} style={{ width: 70, gap: 4 }}>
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

export default function Profile() {
  return <ProfileScreen />;
}
