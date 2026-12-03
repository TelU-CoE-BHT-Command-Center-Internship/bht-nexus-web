import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import {
  NEXUS_EVALUATION_PERIOD,
  type NexusIndicatorTarget,
  nexusEvaluationTargetSeeds,
} from "@/components/nexus-monitoring/nexus-monitoring-evaluation";

/**
 * Evaluation periods registered in KM Monitoring. The period from the KM 2026 workbook is the
 * starting point; later periods are added by managers in Monitoring itself, not from a new
 * workbook.
 */
export type NexusMonitoringPeriodRecord = {
  copiedFromPeriodId?: string;
  createdAt?: string;
  createdBy?: string;
  id: string;
  origin: "added" | "workbook";
  year: number;
};

/**
 * One target version of an indicator in one period. A target change always adds a new version, so
 * old figures stay traceable (SRS REQ-FUNC-025) and no target is overwritten without a trace.
 */
export type NexusIndicatorTargetVersion = {
  actorName: string;
  actorRoleLabel?: string;
  id: string;
  indicatorId: NexusKmIndicatorId;
  literal: string | null;
  origin: "copied" | "manual" | "workbook";
  periodId: string;
  reason: string;
  /** Machine instant; the WIB format is only made when displayed. */
  recordedAt: string | null;
  value: number | null;
  version: number;
};

export type NexusMonitoringTargetLookup = (
  indicatorId: NexusKmIndicatorId,
) => NexusIndicatorTarget;

const WORKBOOK_ACTOR = "Workbook KM 2026";

export const nexusWorkbookPeriods: readonly NexusMonitoringPeriodRecord[] = [
  {
    id: NEXUS_EVALUATION_PERIOD,
    origin: "workbook",
    year: Number(NEXUS_EVALUATION_PERIOD),
  },
];

/** First version of each target, taken as is from the KM 2026 workbook. */
export const nexusWorkbookTargetVersions: readonly NexusIndicatorTargetVersion[] =
  nexusEvaluationTargetSeeds.map((seed) => ({
    actorName: WORKBOOK_ACTOR,
    id: `TGT-${NEXUS_EVALUATION_PERIOD}-${seed.indicatorId}-1`,
    indicatorId: seed.indicatorId,
    literal: seed.literal,
    origin: "workbook",
    periodId: NEXUS_EVALUATION_PERIOD,
    reason: seed.reference,
    recordedAt: null,
    value: seed.value,
    version: 1,
  }));

/** Latest target version of an indicator in one period. */
export function nexusCurrentTargetVersion(
  versions: readonly NexusIndicatorTargetVersion[],
  periodId: string,
  indicatorId: NexusKmIndicatorId,
): NexusIndicatorTargetVersion | undefined {
  let current: NexusIndicatorTargetVersion | undefined;
  for (const version of versions) {
    if (version.periodId !== periodId || version.indicatorId !== indicatorId) {
      continue;
    }
    if (!current || version.version > current.version) current = version;
  }
  return current;
}

/**
 * Target in force for each indicator in one period. An indicator without a target version reads as
 * target not available, not target zero.
 */
export function nexusTargetLookup(
  versions: readonly NexusIndicatorTargetVersion[],
  periodId: string,
): NexusMonitoringTargetLookup {
  const byIndicator = new Map<NexusKmIndicatorId, NexusIndicatorTarget>();
  for (const version of versions) {
    if (version.periodId !== periodId) continue;
    const current = nexusCurrentTargetVersion(
      versions,
      periodId,
      version.indicatorId,
    );
    if (current && !byIndicator.has(version.indicatorId)) {
      byIndicator.set(version.indicatorId, {
        literal: current.literal,
        reference:
          current.origin === "workbook"
            ? current.reason
            : `Target versi ${current.version} · ${current.actorName}`,
        value: current.value,
        version: current.version,
      });
    }
  }

  return (indicatorId) =>
    byIndicator.get(indicatorId) ?? {
      literal: null,
      reference: `Target periode ${periodId} belum ditetapkan`,
      value: null,
      version: 0,
    };
}

/** Target history of one period, newest first. */
export function nexusTargetHistory(
  versions: readonly NexusIndicatorTargetVersion[],
  periodId: string,
  indicatorId?: NexusKmIndicatorId,
): readonly NexusIndicatorTargetVersion[] {
  return versions
    .filter(
      (version) =>
        version.periodId === periodId &&
        (indicatorId === undefined || version.indicatorId === indicatorId),
    )
    .sort(
      (first, second) =>
        (second.recordedAt ?? "").localeCompare(first.recordedAt ?? "") ||
        second.version - first.version ||
        first.indicatorId.localeCompare(second.indicatorId, "id-ID", {
          numeric: true,
        }),
    );
}

/** Target value to display, including combined targets like `9/1M`. */
export function nexusTargetDisplay(target: {
  literal: string | null;
  value: number | null;
}) {
  if (target.value !== null) return String(target.value);
  if (target.literal !== null) return target.literal;
  return "Belum ditetapkan";
}
