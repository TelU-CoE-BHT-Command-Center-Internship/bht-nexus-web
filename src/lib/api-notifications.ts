import type { DashboardNotification } from "@/components/shell/dashboard-shell-content";
import type { Locale } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import { getServerData } from "@/lib/api-server";

type ServerNotificationItem = {
  id: string;
  routeSlug: string;
  titleId: string;
  titleEn: string;
  detailId: string;
  detailEn: string;
  occurredAt: string;
};

export async function loadWorkspaceNotifications(
  locale: Locale,
): Promise<DashboardNotification[]> {
  const payload = await getServerData<{
    notifications: ServerNotificationItem[];
  }>("/notifications");
  if (!payload?.notifications?.length) {
    return [];
  }

  const timeFormatter = new Intl.DateTimeFormat(
    locale === "en" ? "en-US" : "id-ID",
    { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" },
  );

  return payload.notifications.map((item) => {
    const parsedTime = new Date(item.occurredAt);
    const timeLabel = Number.isNaN(parsedTime.getTime())
      ? item.occurredAt
      : timeFormatter.format(parsedTime);
    return {
      id: item.id,
      title: locale === "en" ? item.titleEn : item.titleId,
      detail: locale === "en" ? item.detailEn : item.detailId,
      href: workspaceHref(locale, item.routeSlug),
      timeLabel,
    };
  });
}
