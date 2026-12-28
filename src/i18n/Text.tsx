import React, { useSyncExternalStore } from 'react';
import { Alert as RNAlert, Text as RNText, type AlertButton, type AlertOptions, type TextProps } from 'react-native';
import { getLang, subscribeLang, tr } from './tr';

export const useLang = () => useSyncExternalStore(subscribeLang, getLang, getLang);

/** bucățile alăturate („În medie ”, 1850, „ kcal”) devin o singură propoziție, ca să se traducă întreagă */
function translate(children: React.ReactNode): React.ReactNode {
  if (typeof children === 'string') return tr(children);
  if (!Array.isArray(children)) return children;
  const out: React.ReactNode[] = [];
  let buf = '';
  const flush = () => { if (buf) out.push(tr(buf)); buf = ''; };
  const walk = (xs: React.ReactNode[]) => {
    for (const c of xs) {
      if (c === null || c === undefined || typeof c === 'boolean') continue;
      if (typeof c === 'string' || typeof c === 'number') buf += String(c);
      else if (Array.isArray(c) && c.every((x) => typeof x === 'string' || typeof x === 'number' || !x)) walk(c);
      else { flush(); out.push(c); }
    }
  };
  walk(children);
  flush();
  return out.length === 1 ? out[0] : out.map((c, i) => (React.isValidElement(c) ? <React.Fragment key={c.key ?? i}>{c}</React.Fragment> : c));
}

/** Text ca în React Native, dar în limba aleasă */
export function Text({ children, ...p }: TextProps) {
  const l = useLang();
  return <RNText {...p}>{l === 'ro' ? children : translate(children)}</RNText>;
}

export const Alert = {
  alert: (title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions) =>
    RNAlert.alert(tr(title), tr(message), buttons?.map((b) => ({ ...b, text: tr(b.text) })), options),
};
