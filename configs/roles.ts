import type {
  NexusServerRoleName,
  NexusWorkspaceNavigationId,
} from "@/components/shell/workspace-access";

/** With several roles, the first one listed here decides where an account lands. */
export const systemRolePriority: readonly NexusServerRoleName[] = [
  "director",
  "admin",
  "auditor",
  "officer",
  "cluster_head",
  "member",
  "external_partner",
  "intern",
];

export const systemRoleFirstScreen: Record<
  NexusServerRoleName,
  NexusWorkspaceNavigationId
> = {
  admin: "administration",
  auditor: "reviews",
  cluster_head: "reviews",
  director: "dashboard",
  external_partner: "publications",
  intern: "publications",
  member: "publications",
  officer: "collection",
};
