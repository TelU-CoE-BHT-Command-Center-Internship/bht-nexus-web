"use client";

import { type CSSProperties, useState } from "react";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import type { MonitoringNumberFormat } from "@/shared/content/monitoring-workbook";
import { formatMonitoringValue } from "@/shared/official-records/monitoring-evaluation";
import styles from "./monitoring.module.css";
import { type MonitoringUiText, monitoringUiText } from "./monitoring-ui-text";

/**
 * One indicator achievement point. The shape is neutral on purpose so the all-domain Summary and
 * the single-domain monitoring use the same chart without each building its own achievement.
 */
export type MonitoringProgressPoint = {
  id: string;
  /** Long indicator name; used as the row title, not the axis. */
  label: string;
  numberFormat?: MonitoringNumberFormat;
  /** Ratio of achievement to target in percent; may exceed 100. */
  progressPercent: number | null;
  realization: number | null;
  status: MonitoringProgressStatus;
  target: number | null;
};

export type MonitoringProgressStatus =
  | "not-reached"
  | "reached"
  | "unavailable";

type ProgressLegendTone = "reached" | "remaining" | "reported" | "unavailable";

const PROGRESS_LEGEND_TONES: readonly ProgressLegendTone[] = [
  "reached",
  "reported",
  "remaining",
  "unavailable",
];

const initialVisibleTones = new Set<ProgressLegendTone>(PROGRESS_LEGEND_TONES);

function chartDensity(count: number) {
  if (count >= 8) return "dense";
  if (count <= 2) return "sparse";
  return "regular";
}

function progressSegments(point: MonitoringProgressPoint) {
  if (point.status === "unavailable") {
    return { remaining: 0, reported: 0, unavailable: 100 };
  }
  if (point.status === "reached") {
    return { remaining: 0, reported: 100, unavailable: 0 };
  }

  const reported = Math.min(Math.max(point.progressPercent ?? 0, 0), 100);
  return {
    remaining: reported > 0 ? 100 - reported : 0,
    reported,
    unavailable: 0,
  };
}

function progressDescription(
  point: MonitoringProgressPoint,
  ui: MonitoringUiText,
  locale: Locale,
) {
  if (point.status === "unavailable") {
    return fill(ui.progressChart.ariaUnavailable, { id: point.id });
  }
  const format = point.numberFormat ?? "count";
  return fill(ui.progressChart.ariaValue, {
    id: point.id,
    percent: point.progressPercent ?? 0,
    realization:
      point.realization === null
        ? 0
        : formatMonitoringValue(point.realization, format, locale),
    target:
      point.target === null
        ? ui.common.notAvailableLower
        : formatMonitoringValue(point.target, format, locale),
  });
}

/**
 * Achievement bar per indicator. The geometry stops at 100% so all indicators stay comparable,
 * while the number on the right states the real achievement, including when the target is exceeded.
 */
export function MonitoringProgressChart({
  label,
  points,
  scopeKey,
}: {
  label: string;
  points: readonly MonitoringProgressPoint[];
  /** Marker of the active data set so the row animation replays when it changes. */
  scopeKey: string;
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const statusLabels: Record<MonitoringProgressStatus, string> = {
    "not-reached": ui.progressChart.status.notReached,
    reached: ui.progressChart.status.reached,
    unavailable: ui.progressChart.status.unavailable,
  };
  const legendItems: readonly {
    label: string;
    tone: ProgressLegendTone;
  }[] = [
    { label: ui.progressChart.legend.reached, tone: "reached" },
    { label: ui.progressChart.legend.reported, tone: "reported" },
    { label: ui.progressChart.legend.remaining, tone: "remaining" },
    { label: ui.progressChart.legend.unavailable, tone: "unavailable" },
  ];
  const [visibleTones, setVisibleTones] = useState(
    () => new Set(initialVisibleTones),
  );
  const density = chartDensity(points.length);
  const toggleTone = (tone: ProgressLegendTone) => {
    setVisibleTones((current) => {
      const next = new Set(current);
      if (next.has(tone)) next.delete(tone);
      else next.add(tone);
      return next;
    });
  };

  return (
    <>
      <div
        aria-label={label}
        className={styles.categoryProgressViewport}
        data-density={density}
        role="img"
      >
        <ul className={styles.categoryProgressRows}>
          {points.map((point, index) => {
            const segments = progressSegments(point);
            return (
              <li
                className={styles.categoryProgressRow}
                key={`${scopeKey}-${point.id}`}
                style={{ "--row-index": index } as CSSProperties}
                title={`${point.id} · ${point.label}`}
              >
                <span className={styles.categoryProgressLabel}>{point.id}</span>
                <span
                  aria-label={fill(ui.progressChart.rowAria, { id: point.id })}
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={
                    point.status === "unavailable"
                      ? undefined
                      : Math.min(point.progressPercent ?? 0, 100)
                  }
                  aria-valuetext={progressDescription(point, ui, locale)}
                  className={styles.categoryProgressTrack}
                  role="progressbar"
                >
                  <span
                    className={styles.categoryProgressReached}
                    style={{
                      display: visibleTones.has("reached") ? undefined : "none",
                      width:
                        point.status === "reached"
                          ? `${segments.reported}%`
                          : "0%",
                    }}
                  />
                  <span
                    className={styles.categoryProgressReported}
                    style={{
                      display: visibleTones.has("reported")
                        ? undefined
                        : "none",
                      width:
                        point.status === "not-reached"
                          ? `${segments.reported}%`
                          : "0%",
                    }}
                  />
                  <span
                    className={styles.categoryProgressRemaining}
                    style={{
                      display: visibleTones.has("remaining")
                        ? undefined
                        : "none",
                      width: `${segments.remaining}%`,
                    }}
                  />
                  <span
                    className={styles.categoryProgressUnavailable}
                    style={{
                      display: visibleTones.has("unavailable")
                        ? undefined
                        : "none",
                      width: `${segments.unavailable}%`,
                    }}
                  />
                </span>
                <span
                  className={styles.categoryProgressValue}
                  data-status={point.status}
                >
                  {point.progressPercent === null
                    ? "—"
                    : `${point.progressPercent}%`}
                  <span className={styles.visuallyHidden}>
                    {statusLabels[point.status]}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <fieldset className={styles.categoryProgressLegend}>
        <legend className={styles.visuallyHidden}>
          {ui.progressChart.legendAria}
        </legend>
        {legendItems.map((item) => (
          <button
            aria-pressed={visibleTones.has(item.tone)}
            data-tone={item.tone}
            key={item.tone}
            onClick={() => toggleTone(item.tone)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </fieldset>
    </>
  );
}
