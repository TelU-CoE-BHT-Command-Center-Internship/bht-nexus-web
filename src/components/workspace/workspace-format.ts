import { workspaceText } from "@/components/workspace/workspace-text";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";

const WIB_TIME_ZONE = "Asia/Jakarta";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Record ID for compact display: a UUID is shortened to its first eight characters, while an
 * already short code is shown as is.
 */
export function displayRecordId(id: string) {
  return uuidPattern.test(id) ? id.slice(0, 8) : id;
}

/**
 * Old timestamps without an offset come from local WIB data. This offset keeps old fixtures
 * compatible; new events always store ISO UTC.
 */
function normalizedTimestamp(value: string) {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}+07:00`;
}

/** Shows an ISO instant in the CoE BHT operating zone (WIB). */
export function formatTimestamp(value: string): string {
  const date = new Date(normalizedTimestamp(value));
  if (Number.isNaN(date.getTime())) return value;

  const parts = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    timeZone: WIB_TIME_ZONE,
    year: "2-digit",
  }).formatToParts(date);
  const partValue = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${partValue("hour")}:${partValue("minute")} ${partValue("day")}-${partValue("month")}-${partValue("year")}`;
}

/**
 * Formats user actions in the product's Indonesian audit vocabulary. The
 * server can later replace the source timestamp without changing the UI.
 */
export function formatAuditTimestamp(
  value: Date | string = new Date(),
  locale: Locale = "id",
) {
  const date =
    typeof value === "string" ? new Date(normalizedTimestamp(value)) : value;

  if (Number.isNaN(date.getTime())) {
    return typeof value === "string"
      ? value
      : workspaceText(locale).timeUnavailable;
  }

  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "short",
    timeZone: WIB_TIME_ZONE,
    timeZoneName: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Time note in the list page header, e.g. "Updated 17 August 2026 · 09.30 WIB". For data read from
 * the server, the time is when the list was last loaded.
 */
export function formatPageUpdatedLabel(value: Date, locale: Locale = "id") {
  const date = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: WIB_TIME_ZONE,
    year: "numeric",
  }).format(value);
  const time = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    timeZone: WIB_TIME_ZONE,
  }).format(value);

  return fill(workspaceText(locale).updatedOn, { date, time });
}

/**
 * Compares instants, not ISO text. Legacy values without offset are still treated as WIB; invalid
 * values always sort last.
 */
export function compareTimestamps(
  first: string,
  second: string,
  direction: "ascending" | "descending" = "ascending",
) {
  const firstEpoch = new Date(normalizedTimestamp(first)).getTime();
  const secondEpoch = new Date(normalizedTimestamp(second)).getTime();
  const firstIsValid = !Number.isNaN(firstEpoch);
  const secondIsValid = !Number.isNaN(secondEpoch);

  if (!firstIsValid && !secondIsValid) {
    const fallback = first.localeCompare(second);
    return direction === "ascending" ? fallback : -fallback;
  }
  if (!firstIsValid) return 1;
  if (!secondIsValid) return -1;

  return direction === "ascending"
    ? firstEpoch - secondEpoch
    : secondEpoch - firstEpoch;
}

/**
 * Normalises workspace search text: no diacritics, lower case and trimmed, so search behaves the
 * same in every official data home.
 */
export function normalizeWorkspaceSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("id-ID")
    .trim();
}

/**
 * Takes initials from a person's name without letting academic titles supply the first letters.
 * Credentials after a comma are not counted either.
 */
export function personInitials(name: string) {
  const nameWithoutCredentials = name.split(",", 1)[0]?.trim() ?? "";
  const actualName = nameWithoutCredentials.replace(
    /^(?:(?:Prof|Dr|Eng|Ir)\.?\s*)+/giu,
    "",
  );
  const rawTokens = actualName
    .split(/\s+/)
    .filter(
      (token) =>
        token.length > 0 && !/_/.test(token) && !/^[A-Z0-9-]{3,}$/.test(token),
    );
  const words =
    (rawTokens.length > 0 ? rawTokens.join(" ") : actualName).match(
      /[\p{L}\p{N}]+/gu,
    ) ?? [];

  if (words.length === 0) return "—";

  return words
    .filter((_, index) => index === 0 || index === words.length - 1)
    .map((word) => word[0]?.toLocaleUpperCase("id-ID"))
    .join("");
}
