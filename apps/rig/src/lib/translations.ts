import { createContext, useContext } from 'react';
export type Locale = 'ko' | 'en';
export function getLocale(): Locale {
  try {
    const saved = JSON.parse(
      localStorage.getItem('rig:preferences:v1') ?? '{}',
    );
    if (saved?.language === 'ko' || saved?.language === 'en')
      return saved.language;
  } catch {}
  return navigator.language.startsWith('ko') ? 'ko' : 'en';
}
export const Language = createContext<Locale>('ko');
const ko = (k: string) => k;
const en = (_k: string, e: string) => e;
export const useText = () => (useContext(Language) === 'ko' ? ko : en);
