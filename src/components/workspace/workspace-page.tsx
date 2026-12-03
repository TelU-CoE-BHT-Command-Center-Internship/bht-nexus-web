import type { ReactNode } from "react";
import styles from "@/components/workspace/workspace-page.module.css";
import { workspaceText } from "@/components/workspace/workspace-text";
import { NexusClusterFilterBar } from "@/features/cluster-scope/cluster-filter-bar";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

export type NexusWorkspaceMetric = {
  icon: ReactNode;
  id: string;
  label: string;
  tone: "completed" | "needs-fix" | "waiting";
  unit: string;
  /** `null` while the numbers are still loading. */
  value: number | null;
};

type NexusWorkspacePageProps = {
  actions?: ReactNode;
  children: ReactNode;
  clusterScope?: boolean;
  description: string;
  descriptionId: string;
  meta?: string;
  title: string;
  titleId: string;
};

type NexusWorkspaceMetricsProps = {
  locale: Locale;
  metrics: readonly NexusWorkspaceMetric[];
  /** Source data failed to load: the numbers are shown empty, not zero. */
  unavailable?: boolean;
};

export function NexusWorkspacePage({
  actions,
  children,
  clusterScope = false,
  description,
  descriptionId,
  meta,
  title,
  titleId,
}: NexusWorkspacePageProps) {
  return (
    <section
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      className={styles.page}
    >
      <header className={styles.header}>
        <div>
          <h2 id={titleId}>{title}</h2>
          <p id={descriptionId}>{description}</p>
        </div>
        {actions ? <div className={styles.actions}>{actions}</div> : null}
        {meta ? <span className={styles.meta}>{meta}</span> : null}
      </header>
      {clusterScope ? <NexusClusterFilterBar /> : null}
      {children}
    </section>
  );
}

export function NexusWorkspaceMetrics({
  locale,
  metrics,
  unavailable = false,
}: NexusWorkspaceMetricsProps) {
  const text = workspaceText(locale);
  return (
    <div className={styles.summaryGrid}>
      {metrics.map((metric) => (
        <article
          aria-busy={(!unavailable && metric.value === null) || undefined}
          aria-label={
            unavailable
              ? fill(text.metricUnavailable, { label: metric.label })
              : metric.value === null
                ? fill(text.metricLoading, { label: metric.label })
                : `${metric.label}: ${metric.value} ${metric.unit}`
          }
          className={styles.summaryCard}
          data-tone={metric.tone}
          key={metric.id}
        >
          <span aria-hidden="true" className={styles.iconWrap}>
            {metric.icon}
          </span>
          <div className={styles.cardCopy}>
            <h3>{metric.label}</h3>
            <p>
              <strong>{unavailable ? "–" : (metric.value ?? "–")}</strong>
              <span>{metric.unit}</span>
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}
