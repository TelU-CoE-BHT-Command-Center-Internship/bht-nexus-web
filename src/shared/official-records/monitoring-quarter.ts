import { INTL_LOCALE, LOCALES, type Locale } from "@/i18n/locales";
import { MONITORING_MONTH_NAMES } from "@/shared/content/monitoring-workbook";
import { monitoringCoreText } from "@/shared/official-records/monitoring-core-text";

/**
 * KM evaluation quarters: TW1 January-March, TW2 April-June, TW3 July-September, TW4
 * October-December. TW is time, not the journal quartile Q1-Q4, so the two must not replace each
 * other in labels, tooltips or text summaries.
 */
export type NexusEvaluationQuarter = 1 | 2 | 3 | 4;

export const nexusQuarterLabels: Record<NexusEvaluationQuarter, string> = {
  1: "TW1",
  2: "TW2",
  3: "TW3",
  4: "TW4",
};

export function nexusQuarterRangeLabel(
  quarter: NexusEvaluationQuarter,
  locale: Locale,
): string {
  return monitoringCoreText(locale).quarterRanges[
    String(quarter) as `${NexusEvaluationQuarter}`
  ];
}

export const nexusQuarters: readonly NexusEvaluationQuarter[] = [1, 2, 3, 4];

/**
 * How precisely the source records the date of an event. Some sources only record the month (the
 * column is formatted month-year), so the day is never known. This is kept so labels never state a
 * date the source did not record, while the quarter can still be determined because TW only needs
 * the month.
 */
export type NexusBusinessDatePrecision = "bulan" | "tanggal";

export type NexusParsedBusinessDate = {
  iso: string;
  label: string;
  month: number;
  precision: NexusBusinessDatePrecision;
  quarter: NexusEvaluationQuarter;
  year: number;
};

function quarterOfMonth(month: number): NexusEvaluationQuarter {
  if (month <= 3) return 1;
  if (month <= 6) return 2;
  if (month <= 9) return 3;
  return 4;
}

function formatDate(year: number, month: number, day: number, locale: Locale) {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatMonth(year: number, month: number, locale: Locale) {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function isRealDate(year: number, month: number, day: number) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Reads the business date of an official record: full ISO for records from the form, long
 * Indonesian or English dates for sources that record text, `YYYY-MM` for sources that only record
 * the month. A value that cannot be read with certainty returns `undefined` so the quarter is never
 * guessed.
 */
export function parseBusinessDate(
  value: string | undefined,
  locale?: Locale,
): NexusParsedBusinessDate | undefined {
  const resolvedLocale: Locale = locale ?? LOCALES[0];
  const trimmed = value?.trim();
  if (!trimmed) return undefined;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isRealDate(year, month, day)) return undefined;

    return {
      iso: trimmed,
      label: formatDate(year, month, day, resolvedLocale),
      month,
      precision: "tanggal",
      quarter: quarterOfMonth(month),
      year,
    };
  }

  const monthMatch = /^(\d{4})-(\d{2})$/.exec(trimmed);
  if (monthMatch) {
    const year = Number(monthMatch[1]);
    const month = Number(monthMatch[2]);
    if (month < 1 || month > 12) return undefined;

    return {
      iso: trimmed,
      label: formatMonth(year, month, resolvedLocale),
      month,
      precision: "bulan",
      quarter: quarterOfMonth(month),
      year,
    };
  }

  const textMatch = /^(\d{1,2})\s+([\p{L}]+)\s+(\d{4})$/u.exec(trimmed);
  if (!textMatch) return undefined;

  const day = Number(textMatch[1]);
  const month = MONITORING_MONTH_NAMES[textMatch[2].toLowerCase()];
  const year = Number(textMatch[3]);
  if (month === undefined) return undefined;
  if (!isRealDate(year, month, day)) return undefined;

  return {
    iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    label: formatDate(year, month, day, resolvedLocale),
    month,
    precision: "tanggal",
    quarter: quarterOfMonth(month),
    year,
  };
}
