import kmIndicatorsData from "@data/km_indicators.json";

export type NexusKmIndicatorCategory =
  | "Akademik"
  | "Bisnis"
  | "Finansial"
  | "Inovasi"
  | "Organisasi CoE"
  | "Pengabdian Masyarakat"
  | "Pengembangan dan Performansi Sumber Daya"
  | "Proposal"
  | "Riset";

export type NexusKmIndicatorId =
  | "KM-1"
  | "KM-2"
  | "KM-3"
  | "KM-4"
  | "KM-5"
  | "KM-6"
  | "KM-7"
  | "KM-8"
  | "KM-9"
  | "KM-10"
  | "KM-11"
  | "KM-12"
  | "KM-13"
  | "KM-14"
  | "KM-15"
  | "KM-16"
  | "KM-17"
  | "KM-18"
  | "KM-19"
  | "KM-20"
  | "KM-21"
  | "KM-22"
  | "KM-23"
  | "KM-24"
  | "KM-25"
  | "KM-26"
  | "KM-27"
  | "KM-28"
  | "KM-29"
  | "KM-30"
  | "KM-31"
  | "KM-32"
  | "KM-33"
  | "KM-34"
  | "KM-35"
  | "KM-36"
  | "KM-37"
  | "KM-38"
  | "KM-39"
  | "KM-40"
  | "KM-41"
  | "KM-42"
  | "KM-43"
  | "KM-44"
  | "KM-45"
  | "KM-46";

export type NexusKmIndicator = {
  category: NexusKmIndicatorCategory;
  id: NexusKmIndicatorId;
  label: string;
  number: number;
};

export const nexusKmIndicators =
  kmIndicatorsData as readonly NexusKmIndicator[];

const indicatorById = new Map<NexusKmIndicatorId, NexusKmIndicator>(
  nexusKmIndicators.map((indicator) => [indicator.id, indicator]),
);

/**
 * Canonical KM categories in workbook order. Derived from the indicator list so there is no second
 * category list that could differ.
 */
export const nexusKmIndicatorCategories: readonly NexusKmIndicatorCategory[] = [
  ...new Set(nexusKmIndicators.map((indicator) => indicator.category)),
];

export function kmIndicator(id: NexusKmIndicatorId): NexusKmIndicator {
  const indicator = indicatorById.get(id);

  if (!indicator) {
    throw new Error(`Indikator KM tidak dikenal: ${id}`);
  }

  return indicator;
}
