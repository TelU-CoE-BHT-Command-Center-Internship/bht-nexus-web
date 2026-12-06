import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NexusDashboardShell } from "@/components/shell/dashboard-shell";
import { getNexusDashboardShellPreviewContent } from "@/components/shell/dashboard-shell-content";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspaceUnavailable } from "@/components/shell/workspace-unavailable";
import { NexusWorkerNotice } from "@/components/workspace/worker-notice";
import { NexusWorkspaceUnsavedChangesProvider } from "@/components/workspace/workspace-unsaved-changes";
import { NexusMonitoringSessionProvider } from "@/features/monitoring/monitoring-session";
import { workspaceHome } from "@/i18n/nexus-routes";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";
import { nexusSignInHref } from "@/lib/api-client";
import type { NexusDivision } from "@/lib/api-divisions";
import { loadWorkspaceNotifications } from "@/lib/api-notifications";
import {
  getRequestPath,
  getServerData,
  getServerSession,
} from "@/lib/api-server";
import { deriveDashboardViewer } from "@/lib/session-viewer";
import { NEXUS_CLUSTER_COOKIE } from "@/shared/cluster-scope/cluster-cookie";
import { NexusClusterScopeProvider } from "@/shared/cluster-scope/cluster-scope";
import { NexusCurrentUserReviewSessionProvider } from "@/shared/review-session/review-session";

export default async function NexusWorkspaceLayout({
  children,
  params,
}: LayoutProps<"/[locale]/nexus">) {
  const locale = await pageLocale(params);
  const session = await getServerSession();
  if (session.kind === "anonymous") {
    redirect(nexusSignInHref(await getRequestPath()));
  }
  if (session.kind === "unavailable" || session.kind === "rate-limited") {
    return (
      <NexusWorkspaceUnavailable
        locale={locale}
        reason={session.kind}
        retryHref={(await getRequestPath()) ?? workspaceHome(locale)}
      />
    );
  }

  const shouldLoadDivisions =
    session.dataScope?.kind === "all" &&
    session.permissions?.includes("member.read");
  const [access, divisions, notifications] = await Promise.all([
    getNexusWorkspaceAccess(),
    shouldLoadDivisions
      ? getServerData<NexusDivision[]>("/divisions")
      : Promise.resolve([]),
    loadWorkspaceNotifications(locale),
  ]);
  const initialDivisionPublicId = (await cookies()).get(
    NEXUS_CLUSTER_COOKIE,
  )?.value;
  const content = getNexusDashboardShellPreviewContent(locale, access);
  content.viewer = deriveDashboardViewer(session.user, session.roles, locale);
  content.notifications = notifications;
  const actor = {
    id: content.viewer.id,
    name: content.viewer.name,
    roleLabel:
      content.viewer.roleLabel ?? pageText(locale).common.defaultRoleLabel,
  };

  return (
    <NexusClusterScopeProvider
      divisions={divisions ?? []}
      directoryUnavailable={Boolean(shouldLoadDivisions && divisions === null)}
      initialDivisionPublicId={initialDivisionPublicId}
      scope={session.dataScope}
    >
      <NexusCurrentUserReviewSessionProvider
        actor={actor}
        capabilities={content.reviewCapabilities}
      >
        <NexusMonitoringSessionProvider
          canReadTargets={access.allowedNavigationIds.includes("monitoring")}
        >
          <NexusWorkspaceUnsavedChangesProvider>
            <NexusDashboardShell content={content}>
              {children}
            </NexusDashboardShell>
            <NexusWorkerNotice />
          </NexusWorkspaceUnsavedChangesProvider>
        </NexusMonitoringSessionProvider>
      </NexusCurrentUserReviewSessionProvider>
    </NexusClusterScopeProvider>
  );
}
