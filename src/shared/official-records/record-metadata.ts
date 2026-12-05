import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { nexusKmIndicators } from "@/shared/content/nexus-km-indicators";

/** Non-empty text value of server record metadata, or `undefined`. */
export function metadataText(metadata: Record<string, unknown>, key: string) {
  const value = metadata[key];
  return typeof value === "string" && value.trim() !== ""
    ? value.trim()
    : undefined;
}

/** KM indicator links from the codes recorded on a server record. */
export function kmLinksFromCodes(codes: readonly string[] | undefined) {
  return (codes ?? []).flatMap((code) => {
    const indicator = nexusKmIndicators.find((item) => item.id === code);
    return indicator ? [{ indicator, note: "" }] : [];
  });
}

/**
 * A server record labelled with another data home's domain appears in its own home. The server
 * activity list also holds type "other", used by IPR records, so records with that label must be
 * filtered out of Activities & Community Service.
 */
const otherHouseDomains = new Set([
  "academic",
  "contract",
  "contract_proposal",
  "intellectual_property",
  "proposal",
]);

export function belongsToActivityHouse(metadata: Record<string, unknown>) {
  const domain = metadataText(metadata, "domain");
  return domain !== undefined && otherHouseDomains.has(domain);
}

export function recordYear(periodStart: string) {
  const year = Number(periodStart.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : undefined;
}

export function formatRecordDate(value: string, locale: Locale) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
}
