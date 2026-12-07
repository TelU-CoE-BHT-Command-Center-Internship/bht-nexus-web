"use client";

import announcementIcon from "@data/assets/icons/announcement.svg";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import {
  dismissAnnouncementForSession,
  getDismissedAnnouncementSnapshot,
  getServerDismissedAnnouncementSnapshot,
  readDismissedAnnouncementIds,
  subscribeToDismissedAnnouncements,
} from "@/shared/dashboard/dashboard-announcement-session";
import type { DashboardAnnouncement } from "@/shared/dashboard/dashboard-overview-types";
import { dashboardText } from "@/shared/dashboard/dashboard-text";
import styles from "./dashboard-announcement.module.css";

type NexusDashboardAnnouncementProps = {
  announcements: DashboardAnnouncement[];
};

function CloseIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

function PrevIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M5 12h14M14 7l5 5-5 5" />
    </svg>
  );
}

export function NexusDashboardAnnouncement({
  announcements,
}: NexusDashboardAnnouncementProps) {
  const words = dashboardText(useLocale()).announcement;
  const dismissedSnapshot = useSyncExternalStore(
    subscribeToDismissedAnnouncements,
    getDismissedAnnouncementSnapshot,
    getServerDismissedAnnouncementSnapshot,
  );
  const dismissedIds = readDismissedAnnouncementIds(dismissedSnapshot);
  const visibleAnnouncements = announcements.filter(
    (announcement) => !dismissedIds.includes(announcement.id),
  );
  const [cursor, setCursor] = useState(0);

  if (visibleAnnouncements.length === 0) {
    return null;
  }

  const activeAnnouncement =
    visibleAnnouncements[cursor % visibleAnnouncements.length] ??
    visibleAnnouncements[0];

  const activePosition =
    announcements.findIndex(
      (announcement) => announcement.id === activeAnnouncement.id,
    ) + 1;
  const positionLabel = fill(words.positionTemplate, {
    active: activePosition,
    total: announcements.length,
  });
  const isExternalLink = activeAnnouncement.href?.startsWith("http") ?? false;

  return (
    <section
      aria-labelledby="dashboard-announcement-title"
      aria-live="polite"
      className={styles.announcement}
    >
      <span aria-hidden="true" className={styles.iconBadge}>
        <Image
          alt=""
          className={styles.icon}
          height={44}
          sizes="2.75rem"
          src={announcementIcon}
          width={44}
        />
      </span>

      <div className={styles.copy}>
        <div className={styles.titleRow}>
          <h2 id="dashboard-announcement-title">{activeAnnouncement.title}</h2>
          <span className={styles.positionLabel}>
            <span className={styles.visuallyHidden}>
              {words.srAnnouncementPrefix}{" "}
            </span>
            {positionLabel}
          </span>
          {visibleAnnouncements.length > 1 ? (
            <div className={styles.navButtons}>
              <button
                aria-label={words.previousLabel}
                className={styles.navButton}
                onClick={() =>
                  setCursor(
                    (current) =>
                      (current - 1 + visibleAnnouncements.length) %
                      visibleAnnouncements.length,
                  )
                }
                type="button"
              >
                <PrevIcon />
              </button>
              <button
                aria-label={words.nextLabel}
                className={styles.navButton}
                onClick={() =>
                  setCursor(
                    (current) => (current + 1) % visibleAnnouncements.length,
                  )
                }
                type="button"
              >
                <NextIcon />
              </button>
            </div>
          ) : null}
        </div>
        <p className={styles.summary}>{activeAnnouncement.summary}</p>
        {activeAnnouncement.deadlineLabel ? (
          <p className={styles.deadline}>
            <span aria-hidden="true" />
            <time dateTime={activeAnnouncement.deadlineAt}>
              {activeAnnouncement.deadlineLabel}
            </time>
          </p>
        ) : null}
      </div>

      {activeAnnouncement.href && activeAnnouncement.actionLabel ? (
        <a
          className={styles.action}
          href={activeAnnouncement.href}
          rel={isExternalLink ? "noreferrer" : undefined}
          target={isExternalLink ? "_blank" : undefined}
        >
          {activeAnnouncement.actionLabel}
          {isExternalLink ? (
            <span className={styles.visuallyHidden}> {words.newTabNotice}</span>
          ) : null}
          <ArrowIcon />
        </a>
      ) : null}

      <button
        aria-label={fill(words.closeTemplate, {
          position: positionLabel,
          title: activeAnnouncement.title,
        })}
        className={styles.closeButton}
        onClick={() => dismissAnnouncementForSession(activeAnnouncement.id)}
        type="button"
      >
        <CloseIcon />
      </button>
    </section>
  );
}
