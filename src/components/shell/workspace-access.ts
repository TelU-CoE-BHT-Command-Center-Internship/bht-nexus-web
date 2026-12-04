import type { NexusReviewCapabilities } from "@/features/review-session/review-session";
import type { Locale } from "@/i18n/locales";
import { workspaceHref } from "@/lib/nexus-routes";

export type NexusWorkspaceNavigationId =
  | "academic"
  | "activities"
  | "administration"
  | "broadcast"
  | "collection"
  | "contracts"
  | "dashboard"
  | "documents"
  | "intellectual-property"
  | "members"
  | "monitoring"
  | "publications"
  | "reviews";

/**
 * Access shape the UI needs, separate from server permission names. The API adapter will translate
 * server policy to this small contract.
 */
export type NexusWorkspaceAccess = {
  administrationCapabilities: NexusAdministrationCapabilities;
  allowedNavigationIds: readonly NexusWorkspaceNavigationId[];
  /** Preferred landing pages by system role priority; falls back to navigation order. */
  preferredNavigationIds?: readonly NexusWorkspaceNavigationId[];
  broadcastCapabilities: NexusBroadcastCapabilities;
  collectionCapabilities: NexusCollectionCapabilities;
  memberCapabilities: NexusMemberCapabilities;
  monitoringCapabilities: NexusMonitoringCapabilities;
  reviewCapabilities: NexusReviewCapabilities;
};

/**
 * Capabilities on Broadcast / Newsletter. Opening the page follows the view permission
 * (`broadcast.view`); composing and reviewing a send follows the manage permission
 * (`broadcast.manage`), set at the Week 12 meeting for board members only.
 */
export type NexusBroadcastCapabilities = {
  canCompose: boolean;
};

/**
 * Capabilities on Collection: viewing history is separate from submitting new work (`job.create`)
 * and sending results to Review (`review.edit`).
 */
export type NexusCollectionCapabilities = {
  canCreateJob: boolean;
  canSendToReview: boolean;
};

/**
 * Capabilities on KM Monitoring. Managing periods and targets (`monitoring.manage`) is separate
 * from correcting the records behind the achievement (`monitoring.update`). Downloading the report
 * follows the view permission.
 */
export type NexusMonitoringCapabilities = {
  canCorrectRecords: boolean;
  canExport: boolean;
  canManageTargets: boolean;
};

export type NexusAdministrationCapabilities = {
  canInviteAccount: boolean;
  canManageAccess: boolean;
  canManageAccountStatus: boolean;
  canManageRolePermissions: boolean;
  canManageRoles: boolean;
  canManageUserOverrides: boolean;
  canReadAccounts: boolean;
  canReadAudit: boolean;
  canRestoreRoleDefaults: boolean;
};

export type NexusMemberCapabilities = {
  canCreateMember: boolean;
  canDeactivateMember: boolean;
  canEditMember: boolean;
  canGrantAccess: boolean;
};

export const nexusPreviewWorkspaceAccess = {
  administrationCapabilities: {
    canInviteAccount: true,
    canManageAccess: true,
    canManageAccountStatus: true,
    canManageRolePermissions: true,
    canManageRoles: true,
    canManageUserOverrides: true,
    canReadAccounts: true,
    canReadAudit: true,
    canRestoreRoleDefaults: true,
  },
  allowedNavigationIds: [
    "dashboard",
    "monitoring",
    "broadcast",
    "collection",
    "documents",
    "reviews",
    "publications",
    "intellectual-property",
    "contracts",
    "academic",
    "activities",
    "members",
    "administration",
  ],
  broadcastCapabilities: {
    canCompose: true,
  },
  collectionCapabilities: {
    canCreateJob: true,
    canSendToReview: true,
  },
  memberCapabilities: {
    canCreateMember: true,
    canDeactivateMember: true,
    canEditMember: true,
    canGrantAccess: true,
  },
  monitoringCapabilities: {
    canCorrectRecords: true,
    canExport: false,
    canManageTargets: false,
  },
  reviewCapabilities: {
    canReview: true,
    canSubmitCorrection: true,
    canSubmitRecord: true,
  },
} satisfies NexusWorkspaceAccess;

/** Names of the system roles on the BHT Nexus server. */
export type NexusServerRoleName =
  | "admin"
  | "auditor"
  | "cluster_head"
  | "director"
  | "external_partner"
  | "intern"
  | "member"
  | "officer";

type NexusServerPermission =
  | "broadcast.read"
  | "broadcast.manage"
  | "academic.read"
  | "activity.read"
  | "audit.read"
  | "contract.read"
  | "dashboard.export"
  | "dashboard.read"
  | "iam.manage"
  | "intellectual_property.read"
  | "job.create"
  | "job.read"
  | "kpi.read"
  | "kpi.target.manage"
  | "member.read"
  | "permission.manage"
  | "permission.read"
  | "publication.read"
  | "review.decide"
  | "review.edit"
  | "review.read"
  | "role.manage"
  | "role.read"
  | "role_permission.manage"
  | "role_permission.read"
  | "user.read"
  | "user_role.manage"
  | "user_role.read";

/**
 * Mirror of the default permissions of each system role on the server. Used only while the server
 * has not answered the account's effective permissions; meanwhile custom roles and per-account
 * special access are not reflected in navigation. The server still rejects every request that is
 * not allowed.
 */
const serverRolePermissions: Record<
  NexusServerRoleName,
  readonly NexusServerPermission[]
> = {
  admin: [
    "iam.manage",
    "member.read",
    "user.read",
    "user_role.read",
    "user_role.manage",
    "role.read",
    "role.manage",
    "permission.read",
    "permission.manage",
    "role_permission.read",
    "role_permission.manage",
    "audit.read",
  ],
  auditor: [
    "kpi.target.manage",
    "job.create",
    "job.read",
    "review.read",
    "review.edit",
    "review.decide",
    "publication.read",
    "member.read",
    "activity.read",
    "intellectual_property.read",
    "contract.read",
    "academic.read",
    "kpi.read",
    "dashboard.read",
    "dashboard.export",
  ],
  cluster_head: [
    "review.read",
    "review.edit",
    "publication.read",
    "member.read",
    "activity.read",
    "intellectual_property.read",
    "contract.read",
    "academic.read",
    "kpi.read",
    "dashboard.read",
  ],
  director: [
    "broadcast.read",
    "broadcast.manage",
    "review.read",
    "review.decide",
    "publication.read",
    "member.read",
    "activity.read",
    "intellectual_property.read",
    "contract.read",
    "academic.read",
    "kpi.read",
    "dashboard.read",
  ],
  external_partner: ["publication.read"],
  intern: ["publication.read"],
  member: [
    "member.read",
    "publication.read",
    "activity.read",
    "intellectual_property.read",
    "contract.read",
    "academic.read",
  ],
  officer: [
    "job.create",
    "job.read",
    "review.read",
    "review.edit",
    "publication.read",
    "member.read",
    "activity.read",
    "intellectual_property.read",
    "contract.read",
    "academic.read",
    "kpi.read",
    "dashboard.read",
  ],
};

const serverRoleLabels: Record<NexusServerRoleName, string> = {
  admin: "Admin",
  auditor: "Auditor",
  cluster_head: "Ketua Klaster",
  director: "Pimpinan",
  external_partner: "Mitra Eksternal",
  intern: "Magang",
  member: "Anggota",
  officer: "Pengurus",
};

function isServerRoleName(value: string): value is NexusServerRoleName {
  return Object.hasOwn(serverRolePermissions, value);
}

/** Role label for the user identity; roles outside the system catalogue are shown as they are. */
export function nexusServerRoleLabel(roleName: string): string {
  return isServerRoleName(roleName) ? serverRoleLabels[roleName] : roleName;
}

const systemRolePriority: readonly NexusServerRoleName[] = [
  "director",
  "admin",
  "auditor",
  "officer",
  "cluster_head",
  "member",
  "external_partner",
  "intern",
];

const systemRoleFirstScreen: Record<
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

function preferredNavigationIdsForRoles(
  roles: readonly string[] | null,
): NexusWorkspaceNavigationId[] {
  if (!roles?.length) return [];
  const roleSet = new Set(roles);
  const preferred: NexusWorkspaceNavigationId[] = [];
  for (const role of systemRolePriority) {
    if (!roleSet.has(role)) continue;
    const screen = systemRoleFirstScreen[role];
    if (!preferred.includes(screen)) preferred.push(screen);
  }
  return preferred;
}

/** Navigation and capabilities opened by one set of server permissions. */
function accessFromPermissions(
  permissions: ReadonlySet<string>,
  roles: readonly string[] | null = null,
): NexusWorkspaceAccess {
  const has = (permission: NexusServerPermission) =>
    permissions.has(permission);
  const navigation = new Set<NexusWorkspaceNavigationId>();

  if (has("dashboard.read")) navigation.add("dashboard");
  if (has("kpi.read")) navigation.add("monitoring");
  if (has("broadcast.read")) navigation.add("broadcast");
  if (has("job.read")) {
    navigation.add("collection");
    navigation.add("documents");
  }
  if (has("review.read")) navigation.add("reviews");
  if (has("publication.read")) navigation.add("publications");
  if (has("intellectual_property.read")) {
    navigation.add("intellectual-property");
  }
  if (has("contract.read")) navigation.add("contracts");
  if (has("academic.read")) navigation.add("academic");
  if (has("activity.read")) navigation.add("activities");
  if (has("member.read")) navigation.add("members");
  if (
    has("user.read") ||
    has("iam.manage") ||
    has("role.read") ||
    has("audit.read")
  ) {
    navigation.add("administration");
  }

  return {
    administrationCapabilities: {
      canInviteAccount: has("iam.manage"),
      canManageAccess: has("iam.manage"),
      canManageAccountStatus: has("iam.manage"),
      canManageRolePermissions: has("role_permission.manage"),
      canManageRoles: has("role.manage"),
      canManageUserOverrides: has("iam.manage"),
      canReadAccounts: has("user.read"),
      canReadAudit: has("audit.read"),
      canRestoreRoleDefaults: has("iam.manage"),
    },
    allowedNavigationIds:
      nexusPreviewWorkspaceAccess.allowedNavigationIds.filter((id) =>
        navigation.has(id),
      ),
    preferredNavigationIds: preferredNavigationIdsForRoles(roles),
    broadcastCapabilities: { canCompose: has("broadcast.manage") },
    collectionCapabilities: {
      canCreateJob: has("job.create"),
      canSendToReview: has("review.edit"),
    },
    memberCapabilities: {
      canCreateMember: has("iam.manage"),
      canDeactivateMember: has("iam.manage"),
      canEditMember: has("iam.manage"),
      canGrantAccess: has("iam.manage"),
    },
    monitoringCapabilities: {
      canCorrectRecords: has("review.decide"),
      canExport: has("dashboard.export"),
      canManageTargets: has("kpi.target.manage"),
    },
    reviewCapabilities: {
      canReview: has("review.decide"),
      canSubmitCorrection: has("review.edit"),
      canSubmitRecord: has("job.create"),
    },
  };
}

/**
 * Workspace access from the role name alone. When the role cannot be read from the server,
 * navigation stays complete and each page follows the server answer (including the no-access
 * state).
 */
export function nexusWorkspaceAccessFromRoles(
  roles: readonly string[] | null,
): NexusWorkspaceAccess {
  if (roles === null) return nexusPreviewWorkspaceAccess;

  return accessFromPermissions(
    new Set(
      roles
        .filter(isServerRoleName)
        .flatMap((role) => serverRolePermissions[role]),
    ),
    roles,
  );
}

/**
 * Workspace access of the signed-in account. The server's effective permissions already include all
 * roles, custom roles and special access; until the server answers, the role defaults are used.
 */
export function nexusWorkspaceAccessFromSession(
  roles: readonly string[] | null,
  permissions: readonly string[] | null,
): NexusWorkspaceAccess {
  if (permissions === null) return nexusWorkspaceAccessFromRoles(roles);

  return accessFromPermissions(new Set(permissions), roles);
}

export function nexusWorkspaceCanOpen(
  access: NexusWorkspaceAccess,
  navigationId: NexusWorkspaceNavigationId,
) {
  return access.allowedNavigationIds.includes(navigationId);
}

/**
 * Managing the role lifecycle and setting role permissions are separate capabilities. Either one
 * opens the Roles page, while each action on the page follows its own capability.
 */
export function nexusCanOpenRoleManagement(
  capabilities: NexusAdministrationCapabilities,
) {
  return capabilities.canManageRoles || capabilities.canManageRolePermissions;
}

/**
 * First Administration page the account may open: the account list, then Roles & Access, then the
 * access denial log.
 */
export function nexusAdministrationHomeHref(
  capabilities: NexusAdministrationCapabilities,
  locale: Locale,
): string | undefined {
  if (capabilities.canReadAccounts) {
    return workspaceHref(locale, "administration");
  }
  if (nexusCanOpenRoleManagement(capabilities)) {
    return workspaceHref(locale, "administration/roles");
  }
  if (capabilities.canReadAudit) {
    return workspaceHref(locale, "administration/denials");
  }
  return undefined;
}
