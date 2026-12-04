export const LOCALES = ["id", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const isLocale = (value: string): value is Locale =>
  (LOCALES as readonly string[]).includes(value);

/** Locale tag for `Intl` formatting of a page language. */
export const INTL_LOCALE: Record<Locale, string> = { id: "id-ID", en: "en-GB" };
