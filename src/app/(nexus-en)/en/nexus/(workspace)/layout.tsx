import { redirect } from "next/navigation";
import { NexusDashboardShell } from "@/components/shell/dashboard-shell";
import { getNexusDashboardShellPreviewContent } from "@/components/shell/dashboard-shell-content";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspaceUnavailable } from "@/components/shell/workspace-unavailable";
import { NexusWorkspaceUnsavedChangesProvider } from "@/components/workspace/workspace-unsaved-changes";
import { NexusCurrentUserReviewSessionProvider } from "@/features/review-session/review-session";
import { nexusSignInHref } from "@/lib/api-client";
import { getRequestPath, getServerSession } from "@/lib/api-server";
import { deriveDashboardViewer } from "@/lib/session-viewer";

export default async function EnglishNexusWorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getServerSession();
  const requestPath = await getRequestPath();
  if (session.kind === "anonymous") {
    redirect(nexusSignInHref(requestPath ?? "/en/nexus/collection"));
  }
  if (session.kind === "unavailable" || session.kind === "rate-limited") {
    return (
      <NexusWorkspaceUnavailable
        locale="en"
        reason={session.kind}
        retryHref={requestPath ?? "/en/nexus/collection"}
      />
    );
  }

  const access = await getNexusWorkspaceAccess();
  const content = getNexusDashboardShellPreviewContent("en", access);
  content.viewer = deriveDashboardViewer(session.user, session.roles);

  return (
    <NexusCurrentUserReviewSessionProvider
      actor={{
        id: content.viewer.id,
        name: content.viewer.name,
        roleLabel: content.viewer.roleLabel ?? "BHT Nexus user",
      }}
      capabilities={content.reviewCapabilities}
    >
      <NexusWorkspaceUnsavedChangesProvider>
        <NexusDashboardShell content={content}>{children}</NexusDashboardShell>
      </NexusWorkspaceUnsavedChangesProvider>
    </NexusCurrentUserReviewSessionProvider>
  );
}
