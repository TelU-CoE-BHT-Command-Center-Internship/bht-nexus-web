import {
  NEXUS_BRAND,
  NEXUS_NAVIGATION,
  NEXUS_NAVIGATION_GROUPS,
} from "@configs/navigation";
import type { ImageProps } from "next/image";
import { shellText } from "@/components/shell/shell-text";
import {
  type NexusWorkspaceAccess,
  type NexusWorkspaceNavigationId,
  nexusPreviewWorkspaceAccess,
  nexusWorkspaceCanOpen,
} from "@/components/shell/workspace-access";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { isEnglishReady, workspaceHref } from "@/i18n/nexus-routes";
import { COE_BHT_LINKS } from "@/shared/content/coe-bht";
import type { NexusMemberAvatarPosition } from "@/shared/members/member-avatar";
import { nexusMonitoringRoutes } from "@/shared/official-records/monitoring-evaluation";
import type { NexusReviewCapabilities } from "@/shared/review-session/review-session";

export type DashboardShellIconName =
  | "academic"
  | "activities"
  | "administration"
  | "broadcast"
  | "content"
  | "contracts"
  | "dashboard"
  | "documents"
  | "intellectualProperty"
  | "members"
  | "monitoring"
  | "publications"
  | "reviews"
  | "search";

export type DashboardNavigationItem = {
  activeHrefs: string[];
  /** Marks routes that are built, not user access rights. */
  implemented: boolean;
  href: string;
  icon: DashboardShellIconName;
  id: NexusWorkspaceNavigationId;
  label: string;
};

export type DashboardNavigationGroup = {
  id: string;
  items: DashboardNavigationItem[];
  label: string;
};
export type DashboardNotification = {
  detail: string;
  href: string;
  id: string;
  timeLabel: string;
  title: string;
};
export type DashboardViewer = {
  avatarPosition?: NexusMemberAvatarPosition;
  avatarSrc?: ImageProps["src"];
  email: string;
  fullName: string;
  id: string;
  initials: string;
  name: string;
  roleLabel?: string;
};
export type DashboardSearchItem = {
  description: string;
  href: string;
  id: string;
  label: string;
};

export type NexusDashboardShellContent = {
  accessDeniedDescription: string;
  accessDeniedEyebrow: string;
  accessDeniedReturnLabel: string;
  accessDeniedTitle: string;
  brandInstitutionLabel: string;
  brandLabel: string;
  brandOrganizationLabel: string;
  closeMenuLabel: string;
  collapseMenuLabel: string;
  defaultPageTitle: string;
  expandMenuLabel: string;
  helpHref: string;
  helpLabel: string;
  homeHref: string;
  languageLabel: string;
  locale: Locale;
  mainNavigationLabel: string;
  navigationGroups: DashboardNavigationGroup[];
  reviewCapabilities: NexusReviewCapabilities;
  routeAccess: Array<{
    activeHrefs: string[];
    allowed: boolean;
    implemented: boolean;
    label: string;
  }>;
  notificationLabel: string;
  notifications: DashboardNotification[];
  notificationsEmptyDescription: string;
  notificationsEmptyLabel: string;
  notificationsTitle: string;
  openMenuLabel: string;
  plannedBadgeLabel: string;
  plannedFeatureLabel: string;
  /** Destination of My Profile; empty for workspaces without one. */
  profileHref?: string;
  profileLabel: string;
  profileMenuLabel: string;
  searchEmptyLabel: string;
  searchItems: DashboardSearchItem[];
  searchLabel: string;
  searchPlaceholder: string;
  signOutErrorLabel: string;
  signOutHref: string;
  signOutLabel: string;
  signingOutLabel: string;
  supportDescription: string;
  supportHref: string;
  supportTitle: string;
  viewer: DashboardViewer;
};

/**
 * BHT Nexus data flow: Collection and Documents supply candidates, Review decides, and the result
 * lands in one official data home. The structure is in configs/navigation.ts; an English page is
 * built once its feature is in NEXUS_ENGLISH_READY.
 */
const isBuilt = (locale: Locale, address: string) =>
  locale === "id" || isEnglishReady(address.split("/")[0] as string);

/** Monitoring has one page per domain and indicator; the list comes from its feature. */
function activeHrefsOf(
  item: (typeof NEXUS_NAVIGATION)[number],
  locale: Locale,
): string[] {
  if (item.id === "monitoring") {
    // Domain and indicator slugs pass through unchanged, only the prefix differs.
    return nexusMonitoringRoutes.map((href) =>
      locale === "en" ? `/en${href}` : href,
    );
  }
  const also = "alsoActive" in item ? item.alsoActive : [];
  return [item.address, ...also].map((address) =>
    workspaceHref(locale, address),
  );
}

/**
 * First page an account may open, used as the destination after sign-in and when returning from a
 * no-access state. Prefers the signed-in system role's approved landing page when accessible and
 * built, otherwise falls back to navigation order, then My Profile.
 */
export function nexusFirstAccessibleHref(
  access: NexusWorkspaceAccess,
  locale: Locale = "id",
): string {
  const canUse = (item: (typeof NEXUS_NAVIGATION)[number]) =>
    isBuilt(locale, item.address) && nexusWorkspaceCanOpen(access, item.id);
  const preferred = access.preferredNavigationIds
    ?.map((id) => NEXUS_NAVIGATION.find((item) => item.id === id))
    .find((item) => item && canUse(item));
  const first = preferred ?? NEXUS_NAVIGATION.find(canUse);
  return workspaceHref(locale, first?.address ?? "profile");
}

export function getNexusDashboardShellPreviewContent(
  locale: Locale = "id",
  access: NexusWorkspaceAccess = nexusPreviewWorkspaceAccess,
): NexusDashboardShellContent {
  const text = shellText(locale);
  const routeAccess = NEXUS_NAVIGATION.map((item) => ({
    activeHrefs: activeHrefsOf(item, locale),
    allowed: nexusWorkspaceCanOpen(access, item.id),
    implemented: isBuilt(locale, item.address),
    label: text.navigation[item.id],
  }));

  /*
   * My Profile is a personal action in the user menu, not main navigation; this entry only gives
   * the page a title in the workspace frame.
   */
  routeAccess.push({
    activeHrefs: [workspaceHref(locale, "profile")],
    allowed: true,
    implemented: true,
    label: text.profileMenuLabel,
  });
  const navigationGroups = NEXUS_NAVIGATION_GROUPS.map((group) => ({
    id: group,
    items: NEXUS_NAVIGATION.filter(
      (item) => item.group === group && nexusWorkspaceCanOpen(access, item.id),
    ).map((item) => ({
      activeHrefs: activeHrefsOf(item, locale),
      href: workspaceHref(locale, item.address),
      icon: item.icon,
      id: item.id,
      implemented: isBuilt(locale, item.address),
      label: text.navigation[item.id],
    })),
    label: text.groups[group],
  })).filter((group) => group.items.length > 0);
  const supportMessage = [
    text.support.greeting,
    "",
    text.support.request,
    "",
    text.support.page,
    text.support.issue,
    text.support.time,
  ].join("\n");
  const searchItems: DashboardSearchItem[] = navigationGroups.flatMap((group) =>
    group.items
      .filter((item) => item.implemented)
      .map((item) => ({
        description: fill(text.searchDescription, { label: item.label }),
        href: item.href,
        id: item.id,
        label: item.label,
      })),
  );
  const searchPreview = searchItems
    .slice(0, 2)
    .map((item) => item.label)
    .join(", ");
  const searchPlaceholder = searchPreview
    ? fill(text.searchPlaceholderWithItems, { items: searchPreview })
    : text.searchPlaceholder;

  return {
    accessDeniedDescription: text.accessDeniedDescription,
    accessDeniedEyebrow: text.accessDeniedEyebrow,
    accessDeniedReturnLabel: text.accessDeniedReturnLabel,
    accessDeniedTitle: text.accessDeniedTitle,
    brandInstitutionLabel: NEXUS_BRAND.institution,
    brandLabel: NEXUS_BRAND.name,
    brandOrganizationLabel: NEXUS_BRAND.organization,
    closeMenuLabel: text.closeMenuLabel,
    collapseMenuLabel: text.collapseMenuLabel,
    defaultPageTitle: NEXUS_BRAND.name,
    expandMenuLabel: text.expandMenuLabel,
    helpHref: `${COE_BHT_LINKS.email}?subject=${encodeURIComponent(text.helpSubject)}`,
    helpLabel: text.helpLabel,
    homeHref: nexusFirstAccessibleHref(access, locale),
    languageLabel: text.languageLabel,
    locale,
    mainNavigationLabel: text.mainNavigationLabel,
    navigationGroups,
    notificationLabel: text.notificationLabel,
    notifications: [],
    notificationsEmptyDescription: text.notificationsEmptyDescription,
    notificationsEmptyLabel: text.notificationsEmptyLabel,
    notificationsTitle: text.notificationsTitle,
    openMenuLabel: text.openMenuLabel,
    plannedBadgeLabel: text.plannedBadgeLabel,
    plannedFeatureLabel: text.plannedFeatureLabel,
    profileHref: workspaceHref(locale, "profile"),
    profileLabel: text.profileLabel,
    profileMenuLabel: text.profileMenuLabel,
    reviewCapabilities: access.reviewCapabilities,
    routeAccess,
    searchEmptyLabel: text.searchEmptyLabel,
    searchItems,
    searchLabel: text.searchLabel,
    searchPlaceholder,
    signOutErrorLabel: text.signOutErrorLabel,
    signOutHref: workspaceHref(locale, "sign-in"),
    signOutLabel: text.signOutLabel,
    signingOutLabel: text.signingOutLabel,
    supportDescription: text.supportDescription,
    supportHref: `${COE_BHT_LINKS.whatsapp}?text=${encodeURIComponent(supportMessage)}`,
    supportTitle: text.supportTitle,
    viewer: { email: "", id: "", initials: "—", ...text.viewer },
  };
}
