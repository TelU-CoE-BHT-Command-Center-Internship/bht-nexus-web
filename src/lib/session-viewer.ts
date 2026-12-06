import type { DashboardViewer } from "@/components/shell/dashboard-shell-content";
import { nexusServerRoleLabel } from "@/components/shell/workspace-access";
import type { Locale } from "@/i18n/locales";
import type { NexusSessionUser } from "@/lib/api-server";

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase() || "?";
}

/**
 * Header identity and action actor always come from the server session. The role label uses the
 * account's first role; an account without roles gets no label.
 */
export function deriveDashboardViewer(
  user: NexusSessionUser,
  roles: readonly string[] | null,
  locale: Locale = "id",
): DashboardViewer {
  const roleName = roles?.[0];

  return {
    avatarSrc: user.image,
    email: user.email,
    fullName: user.name,
    id: user.publicId ?? "current-account",
    initials: initialsFromName(user.name),
    name: user.name,
    roleLabel:
      roleName === undefined
        ? undefined
        : nexusServerRoleLabel(roleName, locale),
  };
}
