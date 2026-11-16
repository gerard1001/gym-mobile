import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { LANGUAGE_NAMES as ALL_NAMES } from '@/shared/languages';

/**
 * App languages: English, French, Kinyarwanda (the backend also has Swahili for messages; the app
 * screens don't yet). Each screen keeps its own strings next to its code:
 *
 *   const S = defineStrings({ en: { title: 'Sign in', left: (n: number) => `${n} left` }, fr: {…}, rw: {…} });
 *   const s = useStrings(S);   // s.title, s.left(3)
 *
 * The type makes every language provide every string with the same shape. API errors are English
 * with a `code`: errorMessage() translates the codes it knows.
 */
export const LANGUAGES = ['en', 'fr', 'rw'] as const;
export type Lang = (typeof LANGUAGES)[number];
/** Each in its own language (from the backend's list). */
export const LANGUAGE_NAMES: Record<Lang, string> = { en: ALL_NAMES.en, fr: ALL_NAMES.fr, rw: ALL_NAMES.rw };
export const isAppLang = (v: unknown): v is Lang => v === 'en' || v === 'fr' || v === 'rw';

const KEY = 'gympin.lang';

/**
 * The phone's language. expo-localization is loaded lazily: an app host without its native module
 * (an older or another project's dev build) must still start, falling back to the JS engine's locale.
 */
function deviceLang(): Lang {
  let code: string | null | undefined;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getLocales } = require('expo-localization') as typeof import('expo-localization');
    code = getLocales()[0]?.languageCode;
  } catch {
    try {
      code = Intl.DateTimeFormat().resolvedOptions().locale.split('-')[0];
    } catch {
      code = undefined;
    }
  }
  return isAppLang(code) ? code : 'en';
}

let current: Lang = deviceLang();
/** For plain helpers (dates, labels) called while rendering, and for requests. */
export const getLang = () => current;

interface LangState {
  lang: Lang;
  /**
   * The person picked it in the app (it then wins over the server and is saved there). false = the
   * phone's language or the one saved on the server. null = still reading the phone.
   */
  chosen: boolean | null;
  /** A choice made in the app (language pickers). */
  setLang(l: Lang): void;
  /** Take the language saved on the server (no choice made in the app). */
  adoptLang(l: Lang): void;
}
const LangContext = createContext<LangState>({ lang: current, chosen: null, setLang: () => undefined, adoptLang: () => undefined });

type Saved = { lang: Lang; chosen: boolean };

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);
  const [chosen, setChosen] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        let saved: Saved | null = null;
        try {
          const v = raw ? JSON.parse(raw) : null;
          // Older builds stored the bare code (always a user choice).
          saved = typeof v === 'string' ? { lang: v as Lang, chosen: true } : (v as Saved | null);
        } catch {
          saved = isAppLang(raw) ? { lang: raw, chosen: true } : null;
        }
        if (saved && isAppLang(saved.lang)) {
          current = saved.lang;
          setLangState(saved.lang);
          setChosen(!!saved.chosen);
        } else setChosen(false);
      })
      .catch(() => setChosen(false));
  }, []);
  const save = useCallback((l: Lang, byUser: boolean) => {
    current = l;
    setLangState(l);
    setChosen(byUser);
    void AsyncStorage.setItem(KEY, JSON.stringify({ lang: l, chosen: byUser } satisfies Saved)).catch(() => undefined);
  }, []);
  const setLang = useCallback((l: Lang) => save(l, true), [save]);
  const adoptLang = useCallback((l: Lang) => save(l, false), [save]);
  const value = useMemo(() => ({ lang, chosen, setLang, adoptLang }), [lang, chosen, setLang, adoptLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLanguage = () => useContext(LangContext);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type StringValue = string | ((...args: any[]) => string);
type Strings = Record<string, StringValue>;

/** Same keys, same function arguments; any text. */
type Shape<T extends Strings> = { [K in keyof T]: T[K] extends (...args: infer A) => string ? (...args: A) => string : string };

export function defineStrings<T extends Strings>(d: { en: T; fr: Shape<T>; rw: Shape<T> }): { en: Shape<T>; fr: Shape<T>; rw: Shape<T> } {
  return d as unknown as { en: Shape<T>; fr: Shape<T>; rw: Shape<T> };
}

/** The strings for the current language (re-renders when it changes). */
export function useStrings<T extends Strings>(d: { en: T; fr: T; rw: T }): T {
  const { lang } = useLanguage();
  return d[lang];
}

/** Outside components (helpers called while rendering). */
export function pick<T extends Strings>(d: { en: T; fr: T; rw: T }): T {
  return d[current];
}
