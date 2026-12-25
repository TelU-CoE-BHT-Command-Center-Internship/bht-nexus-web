import type { Locale } from "@/i18n/locales";

/**
 * A number as people type it in the language of the page: `1.500` is one thousand five hundred on
 * an Indonesian page and `1,500` on an English one. Any other single point or comma is the decimal
 * sign. Not a number gives `NaN`.
 */
export function parseTypedNumber(value: string, locale: Locale) {
  const text = value.trim();
  const [group, decimal] = locale === "id" ? [".", ","] : [",", "."];
  const grouped = new RegExp(
    `^[1-9]\\d{0,2}(?:\\${group}\\d{3})+(?:\\${decimal}\\d+)?$`,
  );
  if (grouped.test(text)) {
    return Number(text.replaceAll(group, "").replace(decimal, "."));
  }
  return /^\d+(?:[.,]\d+)?$/.test(text)
    ? Number(text.replace(",", "."))
    : Number.NaN;
}
