import { Redirect, Tabs } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../store/useStore';
import { tick } from '../../ui/haptics';
import { DISPLAY, useTheme } from '../../ui/kit';

const TABS = [['index', 'Săptămâna'], ['lista', 'Cumpărături'], ['retete', 'Rețete']] as const;

type BarProps = { state: { index: number; routes: { key: string; name: string }[] }; navigation: { navigate: (name: string) => void } };

/** trei locuri, scrise în cuvinte; „Toată săptămâna” ține tot de primul */
function Bar({ state, navigation }: BarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const now = state.routes[state.index]?.name;
  const active = now === 'lista' || now === 'retete' ? now : 'index';
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.bg, paddingHorizontal: 14, paddingTop: 8, paddingBottom: Math.max(12, insets.bottom) }}>
      {TABS.map(([name, label]) => {
        const on = name === active;
        return (
          <Pressable key={name} onPress={() => { tick(); navigation.navigate(name); }} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={{ flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : 'transparent' }}>
            <Text numberOfLines={1} style={{ fontFamily: DISPLAY, fontSize: 16, color: on ? t.onPrimary : t.text }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useStore((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <Bar {...(p as unknown as BarProps)} />}>
      <Tabs.Screen name="index" options={{ title: 'Săptămâna' }} />
      <Tabs.Screen name="lista" options={{ title: 'Cumpărături' }} />
      <Tabs.Screen name="retete" options={{ title: 'Rețete' }} />
      <Tabs.Screen name="plan" options={{ href: null }} />
      <Tabs.Screen name="calorii" options={{ href: null }} />
      <Tabs.Screen name="eu" options={{ href: null }} />
    </Tabs>
  );
}
