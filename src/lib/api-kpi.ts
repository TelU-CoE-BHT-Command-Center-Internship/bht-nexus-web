import { apiFetch } from "@/lib/api-client";

export type NexusServerKpiIndicator = {
  code: string;
  realizedValue: number;
  quarters: { tw1: number; tw2: number; tw3: number; tw4: number };
  status: "active" | "under-construction";
  sourceCount: number;
};

export type NexusKpiValueQuarter = "TW1" | "TW2" | "TW3" | "TW4" | "ANNUAL";

export type NexusKpiValuesResponse = {
  year: number;
  savedCount?: number;
  values: {
    code: string;
    quarter: NexusKpiValueQuarter;
    value: number;
    updatedAt: string;
  }[];
};

export function readKpiIndicators(year: number, divisionPublicId?: string) {
  const params = new URLSearchParams({ year: String(year) });
  if (divisionPublicId) params.set("divisionPublicId", divisionPublicId);
  return apiFetch<{ year: number; indicators: NexusServerKpiIndicator[] }>(
    `/kpi/indicators?${params.toString()}`,
  );
}

export function saveKpiValues(body: {
  year: number;
  reason: string;
  entries: {
    code: string;
    quarter: NexusKpiValueQuarter;
    value: number | null;
  }[];
}) {
  return apiFetch<NexusKpiValuesResponse>("/kpi/values", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}
