import { Text } from '../../i18n/Text';
import { tr } from '../../i18n/tr';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../store/useStore';
import { tick } from '../../ui/haptics';
import { DISPLAY, useTheme } from '../../ui/kit';

const TABS = [['index', 'Săptămâna'], ['lista', 'Cumpărături'], ['retete', 'Rețete']] as const;

// tipul vine direct din expo-router, ca o schimbare de versiune să fie prinsă la compilare
type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/** trei locuri, scrise în cuvinte; „Toată săptămâna” ține tot de primul */
function Bar({ state, navigateToTab, emitter }: BarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const now = state.routes[state.index]?.name;
  const active = now === 'lista' || now === 'retete' ? now : 'index';
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.bg, paddingHorizontal: 14, paddingTop: 8, paddingBottom: Math.max(12, insets.bottom) }}>
      {TABS.map(([name, label]) => {
        const on = name === active;
        const route = state.routes.find((r) => r.name === name);
        const go = () => {
          if (!route) return;
          tick();
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (state.routes[state.index]?.key !== route.key && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable key={name} onPress={go} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={{ flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : 'transparent' }}>
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15} style={{ fontFamily: DISPLAY, fontSize: 16, color: on ? t.onPrimary : t.text }}>{label}</Text>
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
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <Bar {...p} />}>
      <Tabs.Screen name="index" options={{ title: tr('Săptămâna') }} />
      <Tabs.Screen name="lista" options={{ title: tr('Cumpărături') }} />
      <Tabs.Screen name="retete" options={{ title: tr('Rețete') }} />
      <Tabs.Screen name="plan" options={{ href: null }} />
      <Tabs.Screen name="calorii" options={{ href: null }} />
      <Tabs.Screen name="eu" options={{ href: null }} />
    </Tabs>
  );
}
