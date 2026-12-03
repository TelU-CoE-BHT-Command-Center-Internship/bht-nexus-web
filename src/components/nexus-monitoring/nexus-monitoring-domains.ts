import type { NexusKmIndicatorCategory } from "@data/content/nexus-km-indicators";
import type { NexusMonitoringCategory } from "@/components/nexus-monitoring/nexus-monitoring-categories";
import type { NexusWorkspaceIconName } from "@/components/nexus-workspace-ui/nexus-workspace-icons";

/** Marker of the combined domain; not a KM category and never counted twice. */
export const NEXUS_ALL_DOMAINS = "semua";

export type NexusMonitoringDomainId =
  | typeof NEXUS_ALL_DOMAINS
  | NexusKmIndicatorCategory;

/**
 * Visual identity of each domain in the Summary picker. Icon and colour only help recognition;
 * state and achievement are always stated in text.
 */
export type NexusMonitoringDomainIdentity = {
  accent: string;
  chartLabel: string;
  icon: NexusWorkspaceIconName;
};

const domainIdentities: Record<
  NexusMonitoringDomainId,
  NexusMonitoringDomainIdentity
> = {
  [NEXUS_ALL_DOMAINS]: {
    accent: "#315ca8",
    chartLabel: "Semua",
    icon: "globe",
  },
  Riset: { accent: "#5c4fd0", chartLabel: "Riset", icon: "flask" },
  Finansial: {
    accent: "#087443",
    chartLabel: "Finansial",
    icon: "money",
  },
  Bisnis: { accent: "#b06b00", chartLabel: "Bisnis", icon: "briefcase" },
  "Pengabdian Masyarakat": {
    accent: "#d7193f",
    chartLabel: "Pengabdian",
    icon: "heart",
  },
  Akademik: {
    accent: "#0e7490",
    chartLabel: "Akademik",
    icon: "graduation",
  },
  Inovasi: { accent: "#b8317f", chartLabel: "Inovasi", icon: "bulb" },
  "Organisasi CoE": {
    accent: "#08285c",
    chartLabel: "Organisasi",
    icon: "building",
  },
  "Pengembangan dan Performansi Sumber Daya": {
    accent: "#475467",
    chartLabel: "SDM",
    icon: "people",
  },
  Proposal: {
    accent: "#4d7c0f",
    chartLabel: "Proposal",
    icon: "document",
  },
};

export function nexusMonitoringDomainIdentity(id: NexusMonitoringDomainId) {
  return domainIdentities[id];
}

export type NexusMonitoringDomain = {
  accent: string;
  /** KM category represented; empty for the combined domain. */
  category?: NexusKmIndicatorCategory;
  /** Short name for the chart axis; tabs use the full domain name. */
  chartLabel: string;
  icon: NexusWorkspaceIconName;
  id: NexusMonitoringDomainId;
  indicators: number;
  label: string;
  meta: string;
  records: number;
};

/**
 * Domains for the Summary picker: one combined domain followed by all canonical KM categories.
 * Indicator and record counts come from the KM registry and the Official Data homes.
 */
export function nexusMonitoringDomains(
  categories: readonly NexusMonitoringCategory[],
): readonly NexusMonitoringDomain[] {
  const indicators = categories.reduce(
    (total, category) => total + category.indicators,
    0,
  );
  const records = categories.reduce(
    (total, category) => total + category.records,
    0,
  );

  return [
    {
      ...domainIdentities[NEXUS_ALL_DOMAINS],
      id: NEXUS_ALL_DOMAINS,
      indicators,
      label: "Semua Domain",
      meta: `${indicators} indikator`,
      records,
    },
    ...categories.map((category) => ({
      ...domainIdentities[category.category],
      category: category.category,
      id: category.category,
      indicators: category.indicators,
      label: category.category,
      meta: `${category.indicators} indikator`,
      records: category.records,
    })),
  ];
}
