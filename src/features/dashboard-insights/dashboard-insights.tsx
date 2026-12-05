"use client";

import { DASHBOARD_INITIAL_ACTIVITY_COUNT } from "@configs/limits";
import Image from "next/image";
import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import type {
  DashboardFeaturedProgram,
  DashboardRecentActivity,
} from "@/shared/dashboard/dashboard-overview-types";
import { dashboardText } from "@/shared/dashboard/dashboard-text";
import styles from "./dashboard-insights.module.css";
import { NexusDashboardInsightsIcon } from "./dashboard-insights-icons";

type NexusDashboardInsightsProps = {
  activities: DashboardRecentActivity[];
  activitiesActionLabel: string;
  activitiesTitle: string;
  programs: DashboardFeaturedProgram[];
};

export function NexusDashboardInsights({
  activities,
  activitiesActionLabel,
  activitiesTitle,
  programs,
}: NexusDashboardInsightsProps) {
  const words = dashboardText(useLocale()).insights;
  const [posterOpen, setPosterOpen] = useState(false);
  const [activeProgramIndex, setActiveProgramIndex] = useState(0);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const activeProgram = programs[activeProgramIndex] ?? programs[0];
  const hasAdditionalActivities =
    activities.length > DASHBOARD_INITIAL_ACTIVITY_COUNT;
  const visibleActivities = showAllActivities
    ? activities
    : activities.slice(0, DASHBOARD_INITIAL_ACTIVITY_COUNT);
  const hasMultiplePrograms = programs.length > 1;

  if (!activeProgram) {
    return null;
  }

  function showPreviousProgram() {
    setActiveProgramIndex(
      (currentIndex) => (currentIndex - 1 + programs.length) % programs.length,
    );
  }

  function showNextProgram() {
    setActiveProgramIndex(
      (currentIndex) => (currentIndex + 1) % programs.length,
    );
  }

  function openPoster() {
    setPosterOpen(true);
  }

  function closePoster() {
    setPosterOpen(false);
  }

  return (
    <section aria-label={words.gridAriaLabel} className={styles.grid}>
      <section
        aria-labelledby="dashboard-recent-activity-title"
        className={`${styles.panel} ${styles.activityPanel}`}
      >
        <div className={styles.panelHeader}>
          <h2 id="dashboard-recent-activity-title">{activitiesTitle}</h2>
          {hasAdditionalActivities ? (
            <button
              aria-controls="dashboard-recent-activity-list"
              aria-expanded={showAllActivities}
              className={styles.textButton}
              onClick={() => setShowAllActivities((isVisible) => !isVisible)}
              type="button"
            >
              {showAllActivities ? words.collapseLabel : activitiesActionLabel}
            </button>
          ) : null}
        </div>

        {activities.length === 0 ? (
          <p className={styles.emptyState}>{words.emptyActivities}</p>
        ) : (
          <ul
            className={styles.activityList}
            id="dashboard-recent-activity-list"
          >
            {visibleActivities.map((activity) => (
              <li className={styles.activityItem} key={activity.id}>
                <span
                  aria-hidden="true"
                  className={styles.activityIcon}
                  data-tone={activity.tone}
                >
                  <NexusDashboardInsightsIcon name={activity.icon} />
                </span>
                <div className={styles.activityCopy}>
                  <p className={styles.activityHeadline}>
                    <strong title={activity.subjectFull}>
                      {activity.subject}
                    </strong>{" "}
                    {activity.action}
                  </p>
                  <p
                    className={styles.activityDetail}
                    title={activity.detailFull}
                  >
                    {activity.detail}
                  </p>
                </div>
                <time dateTime={activity.occurredAt}>{activity.timeLabel}</time>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="dashboard-featured-program-title"
        className={`${styles.panel} ${styles.programPanel}`}
      >
        <div className={styles.panelHeader}>
          <h2 id="dashboard-featured-program-title">
            {words.featuredProgramHeading}
          </h2>
          {hasMultiplePrograms ? (
            <div className={styles.carouselControls}>
              <button
                aria-label={words.previousProgramLabel}
                onClick={showPreviousProgram}
                type="button"
              >
                <NexusDashboardInsightsIcon name="arrow-left" />
              </button>
              <span aria-live="polite">
                {activeProgramIndex + 1} / {programs.length}
              </span>
              <button
                aria-label={words.nextProgramLabel}
                onClick={showNextProgram}
                type="button"
              >
                <NexusDashboardInsightsIcon name="arrow-right" />
              </button>
            </div>
          ) : null}
        </div>

        <article aria-live="polite" className={styles.programContent}>
          <div className={styles.programBanner} key={activeProgram.id}>
            <button
              aria-label={fill(words.viewFullPosterTemplate, {
                title: activeProgram.title,
              })}
              className={styles.programImageButton}
              onClick={openPoster}
              type="button"
            >
              <Image
                alt=""
                fill
                placeholder="blur"
                sizes="(max-width: 72rem) 100vw, 58vw"
                src={activeProgram.image}
                style={{
                  objectPosition: `${activeProgram.focalPoint.x}% ${activeProgram.focalPoint.y}%`,
                }}
              />
            </button>

            <div className={styles.programCopy}>
              <span className={styles.programBadge}>{activeProgram.badge}</span>
              <h3>{activeProgram.title}</h3>
              <p>{activeProgram.description}</p>
              <a
                className={styles.programLink}
                href={activeProgram.href}
                rel="noreferrer"
                target="_blank"
              >
                {activeProgram.linkLabel}
                <NexusDashboardInsightsIcon name="external" />
                <span className={styles.visuallyHidden}>
                  {words.newTabNotice}
                </span>
              </a>
            </div>

            <span aria-hidden="true" className={styles.expandHint}>
              <NexusDashboardInsightsIcon name="expand" />
            </span>
          </div>

          <dl className={styles.programDetails}>
            {activeProgram.details.map((detail) => (
              <div key={detail.id}>
                <span aria-hidden="true" className={styles.detailIcon}>
                  <NexusDashboardInsightsIcon name={detail.icon} />
                </span>
                <div>
                  <dt>{detail.label}</dt>
                  <dd>{detail.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </article>

        <Dialog onOpenChange={setPosterOpen} open={posterOpen}>
          <DialogContent
            className="w-[min(46rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] gap-0 overflow-hidden border-[rgb(180_196_215/82%)] p-0 text-[#0a234a] shadow-[0_1.5rem_4rem_rgb(2_18_44/28%)] sm:max-w-none max-[34rem]:w-[calc(100vw-1rem)] max-[34rem]:max-h-[calc(100dvh-1rem)]"
            showCloseButton={false}
          >
            <div className={styles.dialogHeader}>
              <div>
                <span>{words.posterDialogEyebrow}</span>
                <DialogTitle className="mt-[0.2rem] truncate text-[0.94rem] font-[720] leading-[1.3] text-[#0a234a]">
                  {activeProgram.title}
                </DialogTitle>
              </div>
              <button
                aria-label={words.closePosterLabel}
                onClick={closePoster}
                type="button"
              >
                <NexusDashboardInsightsIcon name="close" />
              </button>
            </div>
            <div className={styles.posterViewport}>
              <Image
                alt={activeProgram.imageAlt}
                placeholder="blur"
                sizes="(max-width: 48rem) 92vw, 44rem"
                src={activeProgram.image}
              />
            </div>
          </DialogContent>
        </Dialog>
      </section>
    </section>
  );
}
