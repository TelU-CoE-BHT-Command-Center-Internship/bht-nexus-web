import biomedicalLabImage from "@data/assets/stock/dashboard-hero.webp";
import Image from "next/image";
import { NexusClusterFilterBar } from "@/features/cluster-scope/cluster-filter-bar";
import { NexusDashboardAnnouncement } from "@/features/dashboard-announcement/dashboard-announcement";
import { NexusDashboardInsights } from "@/features/dashboard-insights/dashboard-insights";
import styles from "@/features/dashboard-overview/dashboard-overview.module.css";
import { NexusDashboardOverviewIcon } from "@/features/dashboard-overview/dashboard-overview-icons";
import type { NexusDashboardOverviewContent } from "@/features/dashboard-overview/dashboard-overview-types";
import { NexusDashboardRecentProjects } from "@/features/dashboard-overview/dashboard-recent-projects";
import { NexusDashboardResearchActivity } from "@/features/dashboard-overview/dashboard-research-activity";
import { dashboardText } from "@/features/dashboard-overview/dashboard-text";
import type { Locale } from "@/i18n/locales";

type NexusDashboardOverviewProps = {
  content: NexusDashboardOverviewContent;
  locale: Locale;
};

export function NexusDashboardOverview({
  content,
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
            <p>{content.intro}</p>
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

      <NexusDashboardAnnouncement announcements={content.announcements} />

      <NexusDashboardInsights
        activities={content.recentActivities}
        activitiesActionLabel={content.recentActivitiesActionLabel}
        activitiesTitle={content.recentActivitiesTitle}
        programs={content.featuredPrograms}
      />

      <div className={styles.dashboardGrid}>
        <NexusDashboardResearchActivity content={content} locale={locale} />
        <NexusDashboardRecentProjects content={content} locale={locale} />
      </div>
    </div>
  );
}
