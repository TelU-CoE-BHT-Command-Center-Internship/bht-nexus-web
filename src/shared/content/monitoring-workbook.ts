import monitoringWorkbookData from "@data/monitoring_workbook.json";
import type { NexusWorkspaceIconName } from "@/components/workspace/workspace-icons";
import type {
  NexusKmIndicatorCategory,
  NexusKmIndicatorId,
} from "./nexus-km-indicators";

export type MonitoringSourceFamily =
  | "academic"
  | "activities"
  | "contracts"
  | "intellectual-property"
  | "publications";

export const MONITORING_SOURCE_ROUTES: Record<MonitoringSourceFamily, string> =
  {
    academic: "academic",
    activities: "activities",
    contracts: "contracts",
    "intellectual-property": "intellectual-property",
    publications: "publications",
  };

export type MonitoringRealizationMode = "derived" | "manual" | "records";

export type MonitoringNumberFormat =
  | "count"
  | "currency_idr"
  | "decimal"
  | "percent";

export type MonitoringWorkbookIndicator = {
  hasCustomUnit: boolean;
  hasUnavailableRealization: boolean;
  hasUnit: boolean;
  id: NexusKmIndicatorId;
  numberFormat?: MonitoringNumberFormat;
  previousPeriodValue: number | null;
  quarterly: readonly (number | null)[];
  realizationMode?: MonitoringRealizationMode;
  row: number;
  sourceFamily: MonitoringSourceFamily;
  targetLiteral: string | null;
  targetValue: number | null;
};

export const MONITORING_WORKBOOK_INDICATORS =
  monitoringWorkbookData.indicators as readonly MonitoringWorkbookIndicator[];

const realizationModeById = new Map<
  NexusKmIndicatorId,
  MonitoringRealizationMode
>(
  MONITORING_WORKBOOK_INDICATORS.map((item) => [
    item.id,
    item.realizationMode ?? "records",
  ]),
);

export function monitoringRealizationMode(
  id: NexusKmIndicatorId,
): MonitoringRealizationMode {
  return realizationModeById.get(id) ?? "records";
}

export const MONITORING_MONTH_NAMES: Record<string, number> =
  monitoringWorkbookData.monthNames;

export const MONITORING_MONTH_ABBREVIATIONS: Record<string, number> =
  monitoringWorkbookData.monthAbbreviations;

export const MONITORING_DOMAIN_SLUGS =
  monitoringWorkbookData.domainSlugs as Record<
    NexusKmIndicatorCategory,
    string
  >;

export const MONITORING_ALL_DOMAINS = "semua" as const;

export const MONITORING_DOMAIN_META =
  monitoringWorkbookData.domainMeta as Record<
    typeof MONITORING_ALL_DOMAINS | NexusKmIndicatorCategory,
    { accent: string; icon: NexusWorkspaceIconName }
  >;

export type NexusIndicatorStatus =
  | "belum-ada-realisasi"
  | "belum-dapat-dihitung"
  | "belum-tercapai"
  | "target-belum-tersedia"
  | "tercapai";

export const MONITORING_STATUS = {
  noRealization: "belum-ada-realisasi",
  notComputable: "belum-dapat-dihitung",
  notReached: "belum-tercapai",
  reached: "tercapai",
  targetUnavailable: "target-belum-tersedia",
} as const satisfies Record<string, NexusIndicatorStatus>;

export const MONITORING_INDICATOR_STATUS_TONES =
  monitoringWorkbookData.statusTones as Record<
    NexusIndicatorStatus,
    "danger" | "neutral" | "success" | "waiting"
  >;
