import { useLang } from '../i18n/Text';
import { tr } from '../i18n/tr';
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { Fraunces_800ExtraBold } from '@expo-google-fonts/fraunces/800ExtraBold';
import * as ImagePicker from 'expo-image-picker';
import { Stack, usePathname, useRouter } from 'expo-router';
import { seeScreen } from '../ui/lastScreen';
import { VisionHost } from '../ui/VisionHost';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useStore } from '../store/useStore';
import { DISPLAY, useTheme } from '../ui/kit';
import { crumb, installErrorLog } from '../ui/diag';
import { LockGate } from '../ui/LockGate';
import { Recovery } from '../ui/Recovery';
import { autoBackup } from '../ui/backup';
import { installWebShims } from '../ui/webShims';
import { rescheduleExpiry, setupNotifications } from '../ui/notify';
import { useEffect } from 'react';
import { startSync, stopSync, syncNow } from '../sync/family';

installWebShims();

// o pagină deschisă direct (reîncărcare pe iPhone, notificare, rețetă primită) are dedesubt paginile principale,
// altfel „Închide” și „Înapoi” nu aveau unde să ducă
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const hydrated = useStore((s) => s.hydrated);
  const loadError = useStore((s) => s.loadError);
  const [fontsOk, fontErr] = useFonts({
    'Bricolage-700': BricolageGrotesque_700Bold, 'Bricolage-800': BricolageGrotesque_800ExtraBold,
    'Fraunces-700': Fraunces_700Bold, 'Fraunces-800': Fraunces_800ExtraBold,
  });
  const themeId = useStore((s) => s.settings.theme ?? 'email');
  const pantry = useStore((s) => s.pantry);
  const notifyExpiry = useStore((s) => s.notifyExpiry);
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { seeScreen(path); }, [path]);
  useEffect(() => { setupNotifications(); installErrorLog(); crumb('aplicația pornește'); }, []);
  // pe Android, sistemul poate închide aplicația cât e deschisă galeria; poza aleasă o primim aici
  useEffect(() => {
    if (!hydrated || Platform.OS !== 'android') return;
    ImagePicker.getPendingResultAsync().then((r) => {
      if (r && 'assets' in r && r.assets?.[0]?.uri) {
        crumb('poză recuperată după ce Android a închis aplicația');
        setTimeout(() => router.push({ pathname: '/scanare', params: { mode: 'farfurie', pending: r.assets![0].uri } }), 400);
      }
    }).catch(() => {});
  }, [hydrated]);
  // o copie automată pe telefon, o dată pe săptămână
  // familia pe mai multe telefoane: pornește sincronizarea și o reia când revii în aplicație
  const familyId = useStore((s) => s.family?.id);
  useEffect(() => {
    if (!hydrated || !familyId) return;
    void startSync();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') syncNow().catch(() => {}); });
    return () => { sub.remove(); stopSync(); };
  }, [hydrated, familyId]);
  useEffect(() => {
    if (!hydrated) return;
    const h = setTimeout(() => { autoBackup(); }, 4000);
    return () => clearTimeout(h);
  }, [hydrated]);
  useEffect(() => {
    if (!hydrated) return;
    const h = setTimeout(() => { rescheduleExpiry(pantry, notifyExpiry); }, 1500);
    return () => clearTimeout(h);
  }, [hydrated, pantry, notifyExpiry]);
  const t = useTheme();
  const lang = useLang();
  // pe iPhone, ce rămâne în afara aplicației (sus, jos, la tragere) ia culoarea temei, nu alb
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.documentElement.style.backgroundColor = t.bg;
    document.body.style.backgroundColor = t.bg;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
  }, [t.bg]);
  if (loadError && (fontsOk || fontErr)) return <Recovery />;
  if (!hydrated || (!fontsOk && !fontErr)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }
  return (
    <SafeAreaProvider>
      <StatusBar style={themeId === 'piata' || themeId === 'alexia' ? 'light' : 'auto'} />
      <LockGate key={`${themeId}-${lang}`}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.bg },
          headerTintColor: t.text,
          headerTitleStyle: { color: t.text, fontFamily: DISPLAY },
          headerShadowVisible: false,
          headerBackTitle: tr('Înapoi'),
          contentStyle: { backgroundColor: t.bg },
          headerTransparent: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="reteta/[id]" options={{ title: tr('Rețetă') }} />
        <Stack.Screen name="membru/[id]" options={{ title: tr('Membru') }} />
        <Stack.Screen name="schimba" options={{ title: tr('Schimbă rețeta'), presentation: 'modal' }} />
        <Stack.Screen name="setari" options={{ title: tr('Mese și zile de gătit') }} />
        <Stack.Screen name="preturi" options={{ title: tr('Prețuri ingrediente') }} />
        <Stack.Screen name="reteta-noua" options={{ title: tr('Rețetă nouă') }} />
        <Stack.Screen name="import" options={{ title: tr('Rețetă primită') }} />
        <Stack.Screen name="familie" options={{ title: tr('Familia pe mai multe telefoane') }} />
        <Stack.Screen name="comunitate" options={{ title: tr('Rețete de la alții') }} />
        <Stack.Screen name="gatit/[id]" options={{ title: tr('Mod de gătit'), presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="scanare" options={{ title: tr('Scanează'), headerShown: false }} />
        <Stack.Screen name="adauga" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="recap" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="cheltuieli" options={{ title: tr('Cheltuieli') }} />
        <Stack.Screen name="magazine" options={{ title: tr('Magazinele tale') }} />
        <Stack.Screen name="preferinte" options={{ title: tr('Ce mănânc') }} />
        <Stack.Screen name="gusturi" options={{ title: tr('Ce-ți place') }} />
        <Stack.Screen name="profil" options={{ headerShown: false }} />
        <Stack.Screen name="backup" options={{ title: tr('Backup') }} />
        <Stack.Screen name="notificari" options={{ title: tr('Notificări și siguranță') }} />
        <Stack.Screen name="functii" options={{ title: tr('Funcții în plus') }} />
        <Stack.Screen name="ajutor" options={{ title: tr('Ajutor și despre') }} />
        <Stack.Screen name="gusturile" options={{ title: tr('Gusturile tale') }} />
        <Stack.Screen name="tu" options={{ headerShown: false }} />
        <Stack.Screen name="saptamana" options={{ headerShown: false }} />
        <Stack.Screen name="unelte" options={{ title: tr('Ce ai în bucătărie') }} />
        <Stack.Screen name="problema" options={{ title: tr('Raportează o problemă') }} />
        <Stack.Screen name="bucatarii" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="alege" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
      </Stack>
      </LockGate>
      <VisionHost />
    </SafeAreaProvider>
  );
}
