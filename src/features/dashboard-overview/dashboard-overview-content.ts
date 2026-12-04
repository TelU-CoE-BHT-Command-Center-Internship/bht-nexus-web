import { WORKSPACE_TIME_ZONE } from "@configs/site";
import jasmineCallForPapersPoster from "@data/assets/posters/jasmine-call-for-papers-2026.png";
import ultrasonographyTrainingImage from "@data/assets/posters/ultrasonography-training.webp";
import { COE_BHT_PROGRAM_LINKS } from "@data/content/coe-bht";
import type {
  DashboardAnnouncement,
  DashboardFeaturedProgram,
  DashboardMetric,
  DashboardRecentActivity,
  NexusDashboardOverviewContent,
} from "@/features/dashboard-overview/dashboard-overview-types";
import {
  type DashboardText,
  dashboardText,
} from "@/features/dashboard-overview/dashboard-text";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, LOCALES, type Locale } from "@/i18n/locales";

function getFeaturedPrograms(words: DashboardText): DashboardFeaturedProgram[] {
  const jasmine = words.featuredPrograms["jasmine-call-for-papers-2026"];
  const ultrasonography =
    words.featuredPrograms["basic-training-ultrasonography"];

  return [
    {
      badge: jasmine.badge,
      description: jasmine.description,
      details: [
        {
          icon: "calendar",
          id: "publication-schedule",
          label: jasmine.details["publication-schedule"].label,
          value: jasmine.details["publication-schedule"].value,
        },
        {
          icon: "audience",
          id: "research-scope",
          label: jasmine.details["research-scope"].label,
          value: jasmine.details["research-scope"].value,
        },
        {
          icon: "document",
          id: "publication-fee",
          label: jasmine.details["publication-fee"].label,
          value: jasmine.details["publication-fee"].value,
        },
      ],
      focalPoint: { x: 50, y: 18 },
      href: COE_BHT_PROGRAM_LINKS.jasmineCfp,
      id: "jasmine-call-for-papers-2026",
      image: jasmineCallForPapersPoster,
      imageAlt: jasmine.imageAlt,
      linkLabel: jasmine.linkLabel,
      title: jasmine.title,
    },
    {
      badge: ultrasonography.badge,
      description: ultrasonography.description,
      details: [
        {
          icon: "calendar",
          id: "program-status",
          label: ultrasonography.details["program-status"].label,
          value: ultrasonography.details["program-status"].value,
        },
        {
          icon: "audience",
          id: "program-audience",
          label: ultrasonography.details["program-audience"].label,
          value: ultrasonography.details["program-audience"].value,
        },
        {
          icon: "document",
          id: "program-focus",
          label: ultrasonography.details["program-focus"].label,
          value: ultrasonography.details["program-focus"].value,
        },
      ],
      focalPoint: { x: 34, y: 48 },
      href: COE_BHT_PROGRAM_LINKS.ultrasonographyTraining,
      id: "basic-training-ultrasonography",
      image: ultrasonographyTrainingImage,
      imageAlt: ultrasonography.imageAlt,
      linkLabel: ultrasonography.linkLabel,
      title: ultrasonography.title,
    },
  ];
}

function formatDashboardDate(now: Date, locale: Locale) {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: WORKSPACE_TIME_ZONE,
    weekday: "long",
    year: "numeric",
  }).format(now);
}

function formatDashboardIsoDate(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: WORKSPACE_TIME_ZONE,
    year: "numeric",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Dashboard part read from the server; empty when the server rejects it. */
export type NexusDashboardLiveContent = {
  announcements: DashboardAnnouncement[];
  metrics: DashboardMetric[];
  recentActivities: DashboardRecentActivity[];
};

/**
 * Featured programs are real static content. Metrics, announcements, and the
 * activity feed come from the server. The activity chart and recent projects
 * have no backend source yet, so they stay empty rather than showing invented
 * numbers under a real signed-in identity.
 */
export function getNexusDashboardOverviewContent(
  viewerName: string,
  now = new Date(),
  live: NexusDashboardLiveContent = {
    announcements: [],
    metrics: [],
    recentActivities: [],
  },
  locale: Locale = LOCALES[0],
): NexusDashboardOverviewContent {
  const words = dashboardText(locale);

  return {
    announcements: live.announcements,
    activityPeriodLabel: words.activityPeriodLabel,
    activitySeries: [],
    activitySubtitle: words.activitySubtitle,
    activityTitle: words.activityTitle,
    activityXAxis: words.activityXAxis,
    dateIso: formatDashboardIsoDate(now),
    dateLabel: formatDashboardDate(now, locale),
    featuredPrograms: getFeaturedPrograms(words),
    greeting: fill(words.greetingTemplate, { name: viewerName }),
    intro: words.intro,
    metrics: live.metrics,
    recentActivities: live.recentActivities,
    recentActivitiesActionLabel: words.recentActivitiesActionLabel,
    recentActivitiesTitle: words.recentActivitiesTitle,
    recentProjects: [],
    recentProjectsActionLabel: words.recentProjectsActionLabel,
    recentProjectsColumns: words.recentProjectsColumns,
    recentProjectsTitle: words.recentProjectsTitle,
  };
}
