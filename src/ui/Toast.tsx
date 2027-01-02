import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable } from 'react-native';
import { DISPLAY, T, useTheme } from './kit';

/** mesaj scurt jos, cu „Anulează” */
export function Toast({ text, onUndo }: { text: string; onUndo?: () => void }) {
  const t = useTheme();
  const y = useState(() => new Animated.Value(20))[0];
  const o = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    y.setValue(20); o.setValue(0);
    Animated.parallel([
      Animated.timing(y, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(o, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [text]);
  return (
    <Animated.View style={{ opacity: o, transform: [{ translateY: y }], marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: t.text, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16 }}>
      <T color={t.bg} style={{ flex: 1 }} numberOfLines={2}>{text}</T>
      {onUndo && <Pressable accessibilityRole="button" onPress={onUndo} hitSlop={10}><T color={t.bg} style={{ fontFamily: DISPLAY, textDecorationLine: 'underline' }}>Anulează</T></Pressable>}
    </Animated.View>
  );
}
