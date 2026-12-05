import { redirect } from "next/navigation";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspaceUnavailable } from "@/components/shell/workspace-unavailable";
import { workspaceHome, workspaceHref } from "@/i18n/nexus-routes";
import { pageLocale } from "@/i18n/page-locale";
import { getServerSession } from "@/lib/api-server";

/**
 * Entry of the workspace: a signed-in user goes to the first page they may open, anyone else to
 * sign-in.
 */
export default async function NexusGatewayPage({
  params,
}: PageProps<"/[locale]/nexus">) {
  const locale = await pageLocale(params);
  const session = await getServerSession();
  if (session.kind === "anonymous") {
    redirect(workspaceHref(locale, "sign-in"));
  }
  if (session.kind === "unavailable" || session.kind === "rate-limited") {
    return (
      <NexusWorkspaceUnavailable
        locale={locale}
        reason={session.kind}
        retryHref={workspaceHome(locale)}
      />
    );
  }
  redirect(nexusFirstAccessibleHref(await getNexusWorkspaceAccess(), locale));
}
