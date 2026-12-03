import { cache } from "react";
import {
  type NexusWorkspaceAccess,
  nexusWorkspaceAccessFromRoles,
  nexusWorkspaceAccessFromSession,
} from "@/components/nexus-dashboard-shell/nexus-workspace-access";
import { getServerSession } from "@/lib/api-server";

/**
 * Workspace access of the signed-in account, for server pages. The layout and page use the same
 * session within one request.
 */
export const getNexusWorkspaceAccess = cache(
  async (): Promise<NexusWorkspaceAccess> => {
    const session = await getServerSession();
    return session.kind === "authenticated"
      ? nexusWorkspaceAccessFromSession(session.roles, session.permissions)
      : nexusWorkspaceAccessFromRoles([]);
  },
);
