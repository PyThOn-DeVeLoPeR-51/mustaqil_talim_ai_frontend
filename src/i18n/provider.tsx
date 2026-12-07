"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { translate, type Locale } from "./translate";

const STORAGE_KEY = "mustaqil-ui-locale";
const LOCALE_CHANGED_EVENT = "mustaqil-ui-locale-changed";

// Keep the default identical on server and during client hydration.
const getServerLocale = (): Locale => "uz";
let inMemoryLocale: Locale = "uz";

function isLocale(value: string | null): value is Locale {
  return value === "uz" || value === "en" || value === "ru";
}

function getLocaleSnapshot(): Locale {
  if (typeof window === "undefined") return "uz";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(saved) ? saved : inMemoryLocale;
  } catch {
    return inMemoryLocale;
  }
}

// For async notifications only; rendering should continue to use useI18n().t.
export function translateCurrentLocale<T>(value: T, ...args: unknown[]): T {
  return translate(getLocaleSnapshot(), value, ...args);
}

function subscribeLocale(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCALE_CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCALE_CHANGED_EVENT, onChange);
  };
}

function saveLocale(next: Locale): void {
  if (!isLocale(next)) return;
  inMemoryLocale = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Language selection still works for the current page session.
  }
  window.dispatchEvent(new Event(LOCALE_CHANGED_EVENT));
}

type Translator = <T,>(value: T, ...args: unknown[]) => T;
type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Translator;
};

const fallback: LocaleContextValue = {
  locale: "uz",
  setLocale: () => {},
  t: <T,>(value: T, ...args: unknown[]) => translate("uz", value, ...args),
};

const LocaleContext = createContext<LocaleContextValue>(fallback);

export function useI18n() {
  return useContext(LocaleContext);
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, getLocaleSnapshot, getServerLocale);
  const t = useCallback(
    <T,>(value: T, ...args: unknown[]) => translate(locale, value, ...args),
    [locale]
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translate(locale, "Mustaqil ta’lim AI platformasi");
  }, [locale]);

  const context = useMemo<LocaleContextValue>(
    () => ({ locale, setLocale: saveLocale, t }),
    [locale, t]
  );

  return (
    <LocaleContext.Provider value={context}>{children}</LocaleContext.Provider>
  );
}

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className="flex items-center justify-end gap-2 border-b bg-background px-4 py-2 text-sm">
      <label htmlFor="platform-language" className="text-muted-foreground">
        {t("Til")}
      </label>
      <select
        id="platform-language"
        className="rounded-md border bg-background px-2 py-1"
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
      >
        <option value="uz">O‘zbekcha</option>
        <option value="en">English</option>
        <option value="ru">Русский</option>
      </select>
    </div>
  );
}
