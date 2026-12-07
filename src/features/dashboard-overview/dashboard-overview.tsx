import biomedicalLabImage from "@data/assets/stock/dashboard-hero.webp";
import Image from "next/image";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/locales";
import { NexusClusterFilterBar } from "@/shared/cluster-scope/cluster-filter-bar";
import type { NexusDashboardOverviewContent } from "@/shared/dashboard/dashboard-overview-types";
import { dashboardText } from "@/shared/dashboard/dashboard-text";
import styles from "./dashboard-overview.module.css";
import { NexusDashboardOverviewIcon } from "./dashboard-overview-icons";
import { NexusDashboardRecentProjects } from "./dashboard-recent-projects";
import { NexusDashboardResearchActivity } from "./dashboard-research-activity";

type NexusDashboardOverviewProps = {
  announcements?: ReactNode;
  content: NexusDashboardOverviewContent;
  insights?: ReactNode;
  locale: Locale;
};

export function NexusDashboardOverview({
  announcements,
  content,
  insights,
  locale,
}: NexusDashboardOverviewProps) {
  const words = dashboardText(locale).overview;

  return (
    <div className={styles.page}>
      <NexusClusterFilterBar />
      <section
        aria-labelledby="dashboard-welcome-title"
        className={styles.welcomePanel}
      >
        <div aria-hidden="true" className={styles.welcomeVisual}>
          <Image
            alt=""
            fill
            loading="eager"
            placeholder="blur"
            sizes="(max-width: 56rem) 100vw, 74vw"
            src={biomedicalLabImage}
          />
        </div>
        <span aria-hidden="true" className={styles.welcomeWash} />

        <div className={styles.welcomeHeader}>
          <div className={styles.welcomeCopy}>
            <h2 id="dashboard-welcome-title">
              {content.greeting} <span aria-hidden="true">👋</span>
            </h2>
          </div>

          <div className={styles.dateBlock}>
            <span className={styles.dateValue}>
              <NexusDashboardOverviewIcon name="calendar" />
              <time dateTime={content.dateIso}>{content.dateLabel}</time>
            </span>
          </div>
        </div>

        {content.metrics.length === 0 ? (
          <p className={styles.emptyState}>{words.metricsEmpty}</p>
        ) : null}

        <div className={styles.metricsGrid}>
          {content.metrics.map((metric) => (
            <article
              className={styles.metricCard}
              data-tone={metric.tone}
              key={metric.id}
            >
              <div className={styles.metricCopy}>
                <p>{metric.label}</p>
                <div className={styles.metricValueRow}>
                  <strong>{metric.value}</strong>
                  {metric.changeLabel ? (
                    <>
                      <span
                        aria-hidden="true"
                        className={styles.metricChange}
                        data-direction={metric.changeDirection}
                        title={metric.changeDescription}
                      >
                        <NexusDashboardOverviewIcon
                          name={
                            metric.changeDirection === "up"
                              ? "arrow-up"
                              : metric.changeDirection === "down"
                                ? "arrow-down"
                                : "steady"
                          }
                        />
                        {metric.changeLabel}
                      </span>
                      <span className={styles.visuallyHidden}>
                        {metric.changeDescription}
                      </span>
                    </>
                  ) : null}
                </div>
                <span className={styles.metricDetail}>{metric.detail}</span>
                {metric.comparisonLabel ? (
                  <span className={styles.metricComparison}>
                    {metric.comparisonLabel}
                  </span>
                ) : null}
              </div>
              <span className={styles.metricIcon}>
                <NexusDashboardOverviewIcon name={metric.icon} />
              </span>
            </article>
          ))}
        </div>
      </section>

      {announcements}

      {insights}

      {content.activitySeries.length > 0 ||
      content.recentProjects.length > 0 ? (
        <div className={styles.dashboardGrid}>
          {content.activitySeries.length > 0 ? (
            <NexusDashboardResearchActivity content={content} locale={locale} />
          ) : null}
          {content.recentProjects.length > 0 ? (
            <NexusDashboardRecentProjects content={content} locale={locale} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
