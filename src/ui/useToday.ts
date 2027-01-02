import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { todayISO } from '../logic/dates';

/** ziua de azi; se schimbă singură la miezul nopții și când revii în aplicație a doua zi */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const look = () => setToday(todayISO());
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const h = setTimeout(look, midnight.getTime() - now.getTime());
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') look(); });
    return () => { clearTimeout(h); sub.remove(); };
  }, [today]);
  return today;
}
