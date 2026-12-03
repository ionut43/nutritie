import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useId } from 'react';

/**
 * Ecranul rămâne aprins cât e deschis ecranul (gătit, cumpărături). Ca useKeepAwake, dar fără eroarea
 * din browser când ieși înainte să apuce să pornească („wake lock … has not activated yet”).
 */
export function useSafeKeepAwake() {
  const tag = useId();
  useEffect(() => {
    let on = false;
    activateKeepAwakeAsync(tag).then(() => { on = true; }).catch(() => {});
    return () => { if (on) { try { void Promise.resolve(deactivateKeepAwake(tag)).catch(() => {}); } catch { /* nimic */ } } };
  }, [tag]);
}
