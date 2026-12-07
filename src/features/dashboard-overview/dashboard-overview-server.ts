import { WORKSPACE_TIME_ZONE } from "@configs/site";
import { INTL_LOCALE, LOCALES, type Locale } from "@/i18n/locales";
import { resolveNexusRoute, switchLocaleHref } from "@/i18n/nexus-routes";
import { getServerData } from "@/lib/api-server";
import type {
  DashboardAnnouncement,
  DashboardMetric,
  DashboardRecentActivity,
} from "@/shared/dashboard/dashboard-overview-types";
import { dashboardText } from "@/shared/dashboard/dashboard-text";
import type { NexusDashboardLiveContent } from "./dashboard-overview-content";

/**
 * Translates the server dashboard summary to the page shape. The server only opens the summary to
 * authorised accounts; for others this part is empty and the page shows its empty state.
 */

type OverviewResponse = {
  metrics: {
    activeResearchers: number;
    totalIpr: number;
    totalPublications: number;
  };
  recentActivities: Array<{
    date: string;
    publicId: string;
    title: string;
    type: string;
  }>;
};

type LocalizedText = { en?: string | null; id: string };

type AnnouncementsResponse = {
  data: Array<{
    actionLabel?: LocalizedText | null;
    deadlineAt?: string | null;
    href?: string | null;
    isPinned: boolean;
    publicId: string;
    summary: LocalizedText;
    title: LocalizedText;
  }>;
};

const publicationTypes = new Set([
  "book_chapter",
  "conference_paper",
  "journal_article",
]);

const intellectualPropertyTypes = new Set([
  "copyright",
  "industrial_design",
  "intellectual_property",
  "patent",
  "trademark",
]);

const contractTypes = new Set(["contract", "contract_proposal", "proposal"]);

const academicTypes = new Set(["internship", "thesis_supervision"]);

function formatDate(value: string, locale: Locale) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
}

function metrics(
  data: OverviewResponse["metrics"],
  locale: Locale,
): DashboardMetric[] {
  const count = new Intl.NumberFormat(INTL_LOCALE[locale]);
  const words = dashboardText(locale).server.metrics;

  return [
    {
      detail: words.publications.detail,
      icon: "publications",
      id: "publications",
      label: words.publications.label,
      tone: "blue",
      value: count.format(data.totalPublications),
    },
    {
      detail: words.intellectualProperty.detail,
      icon: "datasets",
      id: "intellectual-property",
      label: words.intellectualProperty.label,
      tone: "gold",
      value: count.format(data.totalIpr),
    },
    {
      detail: words.activeResearchers.detail,
      icon: "researchers",
      id: "active-researchers",
      label: words.activeResearchers.label,
      tone: "violet",
      value: count.format(data.activeResearchers),
    },
  ];
}

function recentActivities(
  items: OverviewResponse["recentActivities"],
  locale: Locale,
): DashboardRecentActivity[] {
  const words = dashboardText(locale).server;
  const typeLabels: Record<string, string> = words.typeLabels;

  return items.map((item) => {
    const isPublication = publicationTypes.has(item.type);
    const isIp = intellectualPropertyTypes.has(item.type);
    const isContract = contractTypes.has(item.type);
    const isAcademic = academicTypes.has(item.type);
    const action = isPublication
      ? words.recentActivities.publicationAction
      : isIp
        ? words.recentActivities.intellectualPropertyAction
        : isContract
          ? words.recentActivities.contractAction
          : isAcademic
            ? words.recentActivities.academicAction
            : words.recentActivities.activityAction;
    return {
      action,
      detail: typeLabels[item.type] ?? words.recentActivities.defaultDetail,
      icon: isPublication ? "document" : "project",
      id: item.publicId,
      occurredAt: item.date,
      subject: item.title,
      timeLabel: formatDate(item.date, locale),
      tone: isPublication ? "blue" : "teal",
    };
  });
}

/** An announcement link is only used when it points to a web page or the workspace. */
function usableHref(href: string | null | undefined, locale: Locale) {
  if (!href) return undefined;
  if (/^https?:\/\//.test(href)) return href;
  if (!/^\/(?:en\/)?nexus(?:$|[/?#])/.test(href)) return undefined;
  const [, path = href, suffix = ""] = /^([^?#]*)(.*)$/.exec(href) ?? [];
  const decision = resolveNexusRoute(path);
  const canonicalPath = decision.kind === "redirect" ? decision.to : path;
  if (
    locale === "en" &&
    (canonicalPath === "/nexus" || canonicalPath.startsWith("/nexus/"))
  ) {
    return `${switchLocaleHref(canonicalPath, locale)}${suffix}`;
  }
  return `${canonicalPath}${suffix}`;
}

function announcements(
  items: AnnouncementsResponse["data"],
  locale: Locale,
): DashboardAnnouncement[] {
  return items.map((item) => {
    const href = usableHref(item.href, locale);
    const deadline = item.deadlineAt ?? undefined;
    return {
      actionLabel: href
        ? (item.actionLabel?.[locale] ?? item.actionLabel?.id)
        : undefined,
      deadlineAt: deadline,
      deadlineLabel: deadline
        ? new Intl.DateTimeFormat(INTL_LOCALE[locale], {
            day: "numeric",
            month: "long",
            timeZone: WORKSPACE_TIME_ZONE,
            year: "numeric",
          }).format(new Date(deadline))
        : undefined,
      href,
      id: item.publicId,
      summary: item.summary[locale] ?? item.summary.id,
      title: item.title[locale] ?? item.title.id,
    };
  });
}

export async function loadNexusDashboardLiveContent(
  divisionPublicId?: string,
  locale: Locale = LOCALES[0],
): Promise<NexusDashboardLiveContent> {
  const [overview, announcementList] = await Promise.all([
    getServerData<OverviewResponse>(
      `/dashboard/overview${divisionPublicId ? `?divisionPublicId=${encodeURIComponent(divisionPublicId)}` : ""}`,
    ),
    getServerData<AnnouncementsResponse>("/dashboard/announcements"),
  ]);

  return {
    announcements: announcements(announcementList?.data ?? [], locale),
    metrics: overview ? metrics(overview.metrics, locale) : [],
    recentActivities: overview
      ? recentActivities(overview.recentActivities, locale)
      : [],
  };
}
