import { redirect } from "next/navigation";
import { cache } from "react";
import {
  type NexusWorkspaceAccess,
  nexusWorkspaceAccessFromRoles,
  nexusWorkspaceAccessFromSession,
} from "@/components/shell/workspace-access";
import { nexusSignInHref } from "@/lib/api-client";
import { getRequestPath, getServerSession } from "@/lib/api-server";

/**
 * Workspace access of the signed-in account, for server pages. The layout and page use the same
 * session within one request. On a click inside the workspace only the page runs, not the layout, so
 * a session that has ended is sent to sign-in here as well.
 */
export const getNexusWorkspaceAccess = cache(
  async (): Promise<NexusWorkspaceAccess> => {
    const session = await getServerSession();
    if (session.kind === "anonymous") {
      redirect(nexusSignInHref(await getRequestPath()));
    }
    return session.kind === "authenticated"
      ? nexusWorkspaceAccessFromSession(session.roles, session.permissions)
      : nexusWorkspaceAccessFromRoles([]);
  },
);
