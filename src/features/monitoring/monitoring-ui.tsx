import Link from "next/link";
import type { ReactNode } from "react";
import {
  type NexusWorkspaceIconName,
  NexusWorkspaceIconPaths,
} from "@/components/workspace/workspace-icons";
import type { MonitoringNumberFormat } from "@/shared/content/monitoring-workbook";
import styles from "./monitoring.module.css";
import { MonitoringNumber } from "./monitoring-number";

export type MonitoringTone = "danger" | "neutral" | "success" | "waiting";

export function MonitoringIcon({ name }: { name: NexusWorkspaceIconName }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <NexusWorkspaceIconPaths name={name} />
    </svg>
  );
}

export function MonitoringBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: MonitoringTone;
}) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {children}
    </span>
  );
}

type MonitoringCardProps = {
  actions?: ReactNode;
  children: ReactNode;
  description?: string;
  /**
   * Card content fills the available height. Used when several cards sit side by side in one grid
   * with content of different length, so the shorter card leaves no empty space below.
   */
  fill?: boolean;
  headingId?: string;
  inlineHeader?: boolean;
  title: string;
};

export function MonitoringCard({
  actions,
  children,
  description,
  fill = false,
  headingId,
  inlineHeader = true,
  title,
}: MonitoringCardProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={styles.card}
      data-fill={fill}
    >
      <header className={styles.cardHeader} data-inline={inlineHeader}>
        <div className={styles.cardHeading}>
          <h3 id={headingId}>{title}</h3>
        </div>
        {actions ? <div className={styles.cardActions}>{actions}</div> : null}
      </header>
      <div className={styles.cardBody}>{children}</div>
    </section>
  );
}

type MonitoringMetricCardProps = {
  badge?: { label: string; tone?: MonitoringTone };
  detail?: string;
  fallback?: string;
  icon: NexusWorkspaceIconName;
  label: string;
  numberFormat?: MonitoringNumberFormat;
  signDisplay?: Intl.NumberFormatOptions["signDisplay"];
  tone?: "blue" | "gold" | "green" | "violet";
  unit?: string;
  value: number | null;
  variant?: "default" | "summary";
};

export function MonitoringMetricCard({
  badge,
  detail,
  fallback,
  icon,
  label,
  numberFormat = "count",
  signDisplay,
  tone = "blue",
  unit,
  value,
  variant = "default",
}: MonitoringMetricCardProps) {
  return (
    <article
      className={styles.metricCard}
      data-tone={tone}
      data-variant={variant}
    >
      <span className={styles.metricIcon}>
        <MonitoringIcon name={icon} />
      </span>
      <div className={styles.metricFoot}>
        <div className={styles.metricCopy}>
          <span>{label}</span>
          <strong
            className={styles.metricValue}
            data-available={value !== null}
          >
            <MonitoringNumber
              fallback={fallback}
              numberFormat={numberFormat}
              signDisplay={signDisplay}
              value={value}
            />
            {unit && value !== null ? <small>{unit}</small> : null}
          </strong>
          {detail ? (
            <span className={styles.metricDetail}>{detail}</span>
          ) : null}
        </div>
        {badge ? (
          <MonitoringBadge tone={badge.tone}>{badge.label}</MonitoringBadge>
        ) : null}
      </div>
    </article>
  );
}

export type MonitoringDistributionItem = {
  detail: string;
  href?: string;
  id: string;
  label: string;
  share: number;
  value: number;
};

export function MonitoringDistributionList({
  items,
  valueLabel,
}: {
  items: readonly MonitoringDistributionItem[];
  valueLabel: (item: MonitoringDistributionItem) => string;
}) {
  return (
    <ul className={styles.distribution}>
      {items.map((item) => (
        <li className={styles.distributionRow} key={item.id}>
          <div className={styles.distributionCopy}>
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
          </div>
          <div className={styles.distributionMeter}>
            <span aria-hidden="true" className={styles.distributionTrack}>
              <span style={{ width: `${Math.round(item.share * 100)}%` }} />
            </span>
            <strong>{valueLabel(item)}</strong>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MonitoringUnavailable({
  description,
  title,
}: {
  description: string;
  title: string;
}) {
  return (
    <div className={styles.unavailable}>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

/**
 * Chart frame. The chart is announced as one named image so screen readers do not read axis labels
 * one by one; exact values stay readable as text in the card or table on the same page.
 */
export function MonitoringChartFrame({
  children,
  fluid = false,
  label,
}: {
  children: ReactNode;
  fluid?: boolean;
  label: string;
}) {
  return (
    <div className={styles.chartScroll} data-fluid={fluid}>
      <div
        aria-label={label}
        className={styles.chartInner}
        data-fluid={fluid}
        role="img"
      >
        {children}
      </div>
    </div>
  );
}

export function MonitoringChartSummary({ children }: { children: ReactNode }) {
  return <p className={styles.chartSummary}>{children}</p>;
}

export { styles as monitoringStyles };
