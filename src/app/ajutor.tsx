import { tr } from '../i18n/tr';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, Share, TextInput, View } from 'react-native';
import { currentVersion } from '../ui/appUpdate';
import { Btn, Card, Icon, Screen, Section, T, useTheme } from '../ui/kit';
import { lastScreen } from '../ui/lastScreen';

/** versiunea și pagina de dinainte de Setări, ca să știm unde s-a întâmplat */
const where = () => `${tr('Pagina')}: ${lastScreen()}\n${tr('Versiunea')}: ${currentVersion() || 'web'}, ${Platform.OS} ${Platform.Version ?? ''}`.trim();

/** Ajutor și despre aplicație (deschis din Setări). */
export default function Help() {
  const t = useTheme();
  const router = useRouter();
  const [fb, setFb] = useState(false);
  const [fbText, setFbText] = useState('');
  return (
    <Screen edges={['bottom']}>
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
      </Section>
    </Screen>
  );
}
