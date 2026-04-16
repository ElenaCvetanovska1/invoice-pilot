import { useSyncExternalStore } from 'react';
import { type Locale, type TranslationKey, getLocale, setLocale, subscribe, t } from '@/lib/i18n';

export function useTranslation() {
  const locale = useSyncExternalStore(subscribe, getLocale);

  return {
    t: (key: TranslationKey, params?: Record<string, string | number>) => t(key, params),
    locale,
    setLocale,
  };
}

export type { Locale, TranslationKey };
