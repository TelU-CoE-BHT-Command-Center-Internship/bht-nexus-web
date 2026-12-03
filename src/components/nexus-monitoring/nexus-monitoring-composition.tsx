"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import styles from "@/components/nexus-monitoring/nexus-monitoring.module.css";
import {
  MONITORING_COMPOSITION_COLORS,
  MonitoringCompositionChart,
} from "@/components/nexus-monitoring/nexus-monitoring-charts";
import { MonitoringChartFrame } from "@/components/nexus-monitoring/nexus-monitoring-ui";

/**
 * One part of a whole. `share` is computed where the data is built so the ring and legend never
 * round the same proportion two ways.
 */
export type MonitoringCompositionItem = {
  /** Short note below the name, for example the number of related indicators. */
  detail: string;
  href?: string;
  id: string;
  label: string;
  share: number;
  value: number;
};

function percentLabel(share: number) {
  return `${Math.round(share * 100)}%`;
}

/**
 * Composition ring with its legend. The legend holds the real numbers, so the whole card stays
 * readable without colour; the ring only adds proportion. A legend row with an address is an entry
 * to its data home, like a pressed ring slice.
 */
export function MonitoringComposition({
  centerLabel,
  chartLabel,
  items,
  unitLabel,
  variant = "default",
}: {
  centerLabel: string;
  chartLabel: string;
  items: readonly MonitoringCompositionItem[];
  unitLabel: string;
  /**
   * `centered` centres the ring and legend on a full-width card and drops the value column at the
   * right edge. That column only helps when the legend widens with the card; in the centred form
   * the value is already in each row's note, so writing it twice repeats the same information.
   */
  variant?: "centered" | "default";
}) {
  const router = useRouter();
  const showValueColumn = variant === "default";

  const slices = useMemo(
    () =>
      items.map((item) => ({
        id: item.id,
        label: item.label,
        value: item.value,
      })),
    [items],
  );

  const hasLinks = items.some((item) => item.href);

  const openSource = useCallback(
    (id: string) => {
      const href = items.find((item) => item.id === id)?.href;
      if (href) router.push(href);
    },
    [items, router],
  );

  return (
    <div className={styles.composition} data-variant={variant}>
      <div className={styles.compositionChart} data-clickable={hasLinks}>
        <MonitoringChartFrame fluid label={chartLabel}>
          <MonitoringCompositionChart
            centerLabel={centerLabel}
            onSelect={hasLinks ? openSource : undefined}
            slices={slices}
            unitLabel={unitLabel}
          />
        </MonitoringChartFrame>
      </div>

      <ul className={styles.compositionLegend}>
        {items.map((item, index) => (
          <li className={styles.compositionRow} key={item.id}>
            <span
              aria-hidden="true"
              className={styles.compositionDot}
              data-empty={item.value === 0}
              style={
                item.value === 0
                  ? undefined
                  : {
                      background:
                        MONITORING_COMPOSITION_COLORS[
                          index % MONITORING_COMPOSITION_COLORS.length
                        ],
                    }
              }
            />
            <span className={styles.compositionCopy}>
              <strong>
                {item.href ? (
                  <Link href={item.href} prefetch={false}>
                    {item.label}
                  </Link>
                ) : (
                  item.label
                )}
              </strong>
              <span>{item.detail}</span>
            </span>
            {showValueColumn ? (
              <span className={styles.compositionValue}>
                <strong>{item.value}</strong>
                <span>{percentLabel(item.share)}</span>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
