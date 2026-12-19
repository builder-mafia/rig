import { createContext, useContext } from 'react';
export type Locale = 'ko' | 'en';
const key = 'rig:preferences:v1';
const change = 'rig:language';

function preferences() {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
}

export function getLocale(): Locale {
  const saved = preferences();
  if (saved?.language === 'ko' || saved?.language === 'en')
    return saved.language;
  return navigator.language.startsWith('ko') ? 'ko' : 'en';
}
export function setLocale(language: Locale) {
  localStorage.setItem(key, JSON.stringify({ ...preferences(), language }));
  window.dispatchEvent(new Event(change));
}
export function subscribeLocale(listener: () => void) {
  window.addEventListener(change, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(change, listener);
    window.removeEventListener('storage', listener);
  };
}
export const Language = createContext<Locale>('ko');
const ko = (k: string) => k;
const en = (_k: string, e: string) => e;
export const useText = () => (useContext(Language) === 'ko' ? ko : en);
