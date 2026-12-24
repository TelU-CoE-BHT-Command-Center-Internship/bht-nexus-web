import { INTL_LOCALE, type Locale } from "@/i18n/locales";

/**
 * The amounts the server reads: `1500000`, `1.500.000` or `1,500,000`, with or without `Rp` or
 * `IDR` before it. A grouped amount may end in `,00`, `,-` or `.00`. The server keeps at most 15
 * digits.
 */
export function isRupiahAmount(value: string) {
  return /^(?:rp\.?|idr)?(?:\d{1,15}|\d{1,3}(?:\.\d{3}){1,4}(?:,(?:00|-))?|\d{1,3}(?:,\d{3}){1,4}(?:\.00)?)$/i.test(
    value.replace(/\s/g, ""),
  );
}

export function formatRupiah(
  locale: Locale,
  amount: number | null | undefined,
) {
  if (amount === null || amount === undefined) return undefined;
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    currency: "IDR",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(amount);
}
