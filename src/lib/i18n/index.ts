import sv from './sv.json';

// Swedish only for now, but the structure is i18n-ready: all UI strings live in the
// dictionary, never hard-coded in components. Add a locale by adding its JSON here.
const translations = { sv } as const;

export type Locale = 'sv';

export const locales: { code: Locale; label: string; flag: string }[] = [
  { code: 'sv', label: 'Svenska', flag: '🇸🇪' },
];

export const defaultLocale: Locale = 'sv';

export function getTranslations(locale: Locale = defaultLocale): typeof sv {
  return translations[locale] ?? translations.sv;
}

export type Translations = typeof sv;
