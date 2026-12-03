import type { DashboardShellIconName } from "@/components/shell/dashboard-shell-content";
import type { NexusWorkspaceNavigationId } from "@/components/shell/workspace-access";
import { accessPolicyText } from "@/features/access-policy/access-policy-text";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

/**
 * The one canonical access policy of the BHT Nexus workspace. Actions follow the permission
 * vocabulary of REQ-FUNC-019: read, create, update, review, approve, manage. Authorisation, storage
 * and audit stay with the server; this module only composes the policy that administrators see and
 * set.
 */

export type NexusAccessActionId =
  | "approve"
  | "create"
  | "manage"
  | "review"
  | "update"
  | "view";

export type NexusAccessModuleId = NexusWorkspaceNavigationId;

export type NexusPermissionId = string;

export type NexusAccessActionDefinition = {
  id: NexusAccessActionId;
};

export type NexusPermissionDefinition = {
  action: NexusAccessActionId;
  id: NexusPermissionId;
  moduleId: NexusAccessModuleId;
};

export type NexusAccessModuleDefinition = {
  description: string;
  icon: DashboardShellIconName;
  id: NexusAccessModuleId;
  label: string;
  permissions: readonly NexusPermissionDefinition[];
};

export type NexusRoleKind = "CUSTOM" | "SYSTEM";

export type NexusRoleStatus = "ACTIVE" | "INACTIVE";

export type NexusRoleRecord = {
  /**
   * Filled only for a merged record of an account with several roles; it explains that account's
   * access, not a role assignable to others.
   */
  combinedRoleIds?: readonly string[];
  description: string;
  /**
   * Stable role identifier, not derived from the display name, so renaming never breaks account
   * references.
   */
  id: string;
  kind: NexusRoleKind;
  label: string;
  permissions: readonly NexusPermissionId[];
  status: NexusRoleStatus;
};

export type NexusRoleResolution =
  | { kind: "KNOWN"; role: NexusRoleRecord }
  | { kind: "UNASSIGNED" }
  | { kind: "UNKNOWN" };

/** Explicit adjustment of one account. No entry means it follows the role. */
export type NexusOverrideMode = "DENY" | "GRANT";

export type NexusPermissionMode = NexusOverrideMode | "INHERIT";

export type NexusUserPermissionOverride = {
  accountId: string;
  mode: NexusOverrideMode;
  permissionId: NexusPermissionId;
};

export const nexusAccessActions: readonly NexusAccessActionDefinition[] = [
  { id: "view" },
  { id: "create" },
  { id: "update" },
  { id: "review" },
  { id: "approve" },
  { id: "manage" },
];

type ModuleBlueprint = {
  actions: readonly NexusAccessActionId[];
  icon: DashboardShellIconName;
  id: NexusAccessModuleId;
  /** Resource name in the permission key, pattern `resource.action`. */
  resource: string;
};

/**
 * Only combinations of module and action that exist in the workspace are created, so no permission
 * can be switched on without effect.
 */
const moduleBlueprints: readonly ModuleBlueprint[] = [
  {
    actions: ["view"],
    icon: "dashboard",
    id: "dashboard",
    resource: "dashboard",
  },
  {
    actions: ["view", "update", "manage"],
    icon: "monitoring",
    id: "monitoring",
    resource: "monitoring",
  },
  {
    actions: ["view", "manage"],
    icon: "broadcast",
    id: "broadcast",
    resource: "broadcast",
  },
  {
    actions: ["view", "create"],
    icon: "search",
    id: "collection",
    resource: "collection",
  },
  {
    actions: ["view", "create"],
    icon: "documents",
    id: "documents",
    resource: "documents",
  },
  {
    actions: ["view", "update", "review", "approve"],
    icon: "reviews",
    id: "reviews",
    resource: "reviews",
  },
  {
    actions: ["view", "create", "update"],
    icon: "publications",
    id: "publications",
    resource: "publications",
  },
  {
    actions: ["view", "create", "update"],
    icon: "intellectualProperty",
    id: "intellectual-property",
    resource: "intellectual_property",
  },
  {
    actions: ["view", "create", "update"],
    icon: "contracts",
    id: "contracts",
    resource: "contracts",
  },
  {
    actions: ["view", "create", "update"],
    icon: "academic",
    id: "academic",
    resource: "academic",
  },
  {
    actions: ["view", "create", "update"],
    icon: "activities",
    id: "activities",
    resource: "activities",
  },
  {
    actions: ["view", "create", "update", "manage"],
    icon: "members",
    id: "members",
    resource: "members",
  },
  {
    actions: ["view", "create", "update", "manage"],
    icon: "administration",
    id: "administration",
    resource: "administration",
  },
];

const moduleStructure = moduleBlueprints.map((blueprint) => ({
  icon: blueprint.icon,
  id: blueprint.id,
  permissions: nexusAccessActions
    .filter((action) => blueprint.actions.includes(action.id))
    .map((action) => ({
      action: action.id,
      id: `${blueprint.resource}.${action.id}`,
      moduleId: blueprint.id,
    })),
}));

/** The workspace modules with their words in one language. */
export function nexusAccessModules(
  locale: Locale,
): readonly NexusAccessModuleDefinition[] {
  const text = accessPolicyText(locale);
  return moduleStructure.map((module) => ({
    ...module,
    description: text.modules[module.id].description,
    label: text.modules[module.id].label,
  }));
}

export const nexusPermissionCatalogue: readonly NexusPermissionDefinition[] =
  moduleStructure.flatMap((module) => module.permissions);

const permissionById = new Map(
  nexusPermissionCatalogue.map((permission) => [permission.id, permission]),
);

export function nexusPermissionExists(permissionId: string) {
  return permissionById.has(permissionId);
}

function permissionIdsFor(
  entries: Partial<Record<NexusAccessModuleId, readonly NexusAccessActionId[]>>,
) {
  return nexusPermissionCatalogue
    .filter((permission) =>
      entries[permission.moduleId]?.includes(permission.action),
    )
    .map((permission) => permission.id);
}

/**
 * Default access rights of the system roles. Deliberately conservative: combinations with unclear
 * ownership stay off and an administrator can switch them on. Broadcast / Newsletter goes to the
 * Administrator only (Week 12 meeting).
 */
const operationalBaseline = permissionIdsFor({
  academic: ["view", "create", "update"],
  activities: ["view", "create", "update"],
  collection: ["view", "create"],
  contracts: ["view", "create", "update"],
  dashboard: ["view"],
  documents: ["view", "create"],
  "intellectual-property": ["view", "create", "update"],
  members: ["view"],
  monitoring: ["view", "update", "manage"],
  publications: ["view", "create", "update"],
  reviews: ["view", "update", "review", "approve"],
});

const memberBaseline = permissionIdsFor({
  academic: ["view", "create"],
  activities: ["view", "create"],
  contracts: ["view", "create"],
  dashboard: ["view"],
  documents: ["view", "create"],
  "intellectual-property": ["view", "create"],
  members: ["view"],
  monitoring: ["view"],
  publications: ["view", "create"],
});

const administratorBaseline = permissionIdsFor({
  academic: ["view"],
  activities: ["view"],
  administration: ["view", "create", "update", "manage"],
  broadcast: ["view", "manage"],
  collection: ["view"],
  contracts: ["view"],
  dashboard: ["view"],
  documents: ["view"],
  "intellectual-property": ["view"],
  members: ["view"],
  monitoring: ["view"],
  publications: ["view"],
  reviews: ["view"],
});

const externalBaseline = permissionIdsFor({
  dashboard: ["view"],
  publications: ["view"],
});

type SystemRoleBlueprint = {
  id: string;
  permissions: readonly NexusPermissionId[];
};

/**
 * System role identifiers follow the BHT Nexus identity contract, so display names can change
 * without breaking references.
 */
const systemRoleBlueprints: readonly SystemRoleBlueprint[] = [
  {
    id: "pimpinan",
    permissions: operationalBaseline,
  },
  {
    id: "admin",
    permissions: administratorBaseline,
  },
  {
    id: "auditor",
    permissions: operationalBaseline,
  },
  {
    id: "anggota",
    permissions: memberBaseline,
  },
  {
    id: "partner_eksternal",
    permissions: externalBaseline,
  },
];

/** Default rights of a system role, used by Restore to Default. */
export const nexusDefaultRolePermissions: Readonly<
  Record<string, readonly NexusPermissionId[]>
> = Object.fromEntries(
  systemRoleBlueprints.map((role) => [role.id, role.permissions]),
);

export function resolveNexusRole(
  roleId: string | undefined,
  roles: readonly NexusRoleRecord[],
): NexusRoleResolution {
  if (!roleId) return { kind: "UNASSIGNED" };
  const role = roles.find((candidate) => candidate.id === roleId);
  return role ? { kind: "KNOWN", role } : { kind: "UNKNOWN" };
}

/**
 * Only an active role can be the basis of current access. Missing, unassigned or inactive
 * references must be restored first.
 */
export function nexusRoleHasUsableBaseline(resolution: NexusRoleResolution) {
  return resolution.kind === "KNOWN" && resolution.role.status === "ACTIVE";
}

/** Roles that may be chosen for a new account. */
export function nexusAssignableRoles(roles: readonly NexusRoleRecord[]) {
  return roles.filter(
    (role) => role.status === "ACTIVE" && !role.combinedRoleIds,
  );
}

export type NexusRoleHealth = {
  isUsable: boolean;
  label: string;
  note?: string;
  tone: "danger" | "info" | "neutral";
};

/**
 * One presentation of an account's role state for the whole Administration. An inactive role keeps
 * its name but is marked as an unusable access basis.
 */
export function nexusRoleHealth(
  locale: Locale,
  resolution: NexusRoleResolution,
): NexusRoleHealth {
  const text = accessPolicyText(locale);
  const isUsable = nexusRoleHasUsableBaseline(resolution);
  if (resolution.kind === "UNASSIGNED") {
    return { isUsable, label: text.roleUnassigned, tone: "neutral" };
  }
  if (resolution.kind === "UNKNOWN") {
    return { isUsable, label: text.roleNeedsReview, tone: "danger" };
  }
  return isUsable
    ? { isUsable, label: resolution.role.label, tone: "info" }
    : {
        isUsable,
        label: resolution.role.label,
        note: text.roleInactive,
        tone: "danger",
      };
}

export function nexusOverrideMode(
  overrides: readonly NexusUserPermissionOverride[],
  accountId: string,
  permissionId: NexusPermissionId,
): NexusPermissionMode {
  return (
    overrides.find(
      (override) =>
        override.accountId === accountId &&
        override.permissionId === permissionId,
    )?.mode ?? "INHERIT"
  );
}

/**
 * Role defaults plus account adjustments give the effective access. `null` means the role basis is
 * unknown, so the result is shown as not computable.
 */
export function nexusEffectiveAccess(
  hasUsableRoleBaseline: boolean,
  roleGrants: boolean,
  mode: NexusPermissionMode,
) {
  if (!hasUsableRoleBaseline) return null;
  if (mode === "GRANT") return true;
  if (mode === "DENY") return false;
  return roleGrants;
}

export function nexusAccountOverrides(
  overrides: readonly NexusUserPermissionOverride[],
  accountId: string,
) {
  return overrides.filter((override) => override.accountId === accountId);
}

export type NexusAccessSummaryModule = {
  id: string;
  permissions: ReadonlyArray<{
    action: NexusAccessActionId;
    id: NexusPermissionId;
  }>;
};

/** Computed from the rights in force, not from a separate text that could fall behind. */
export function nexusRoleAccessSummary(
  locale: Locale,
  role: NexusRoleRecord,
  modules: readonly NexusAccessSummaryModule[] = moduleStructure,
) {
  const text = accessPolicyText(locale);
  const granted = new Set(role.permissions);
  const countModules = (action: NexusAccessActionId) =>
    modules.filter((module) =>
      module.permissions.some(
        (permission) =>
          permission.action === action && granted.has(permission.id),
      ),
    ).length;

  const viewable = countModules("view");
  const editable = new Set(
    modules
      .filter((module) =>
        module.permissions.some(
          (permission) =>
            (permission.action === "create" ||
              permission.action === "update") &&
            granted.has(permission.id),
        ),
      )
      .map((module) => module.id),
  ).size;
  const decisions =
    countModules("review") + countModules("approve") + countModules("manage");

  if (granted.size === 0) {
    return [text.summaryNone];
  }

  return [
    fill(text.summaryViewable, { viewable, total: modules.length }),
    editable > 0
      ? fill(text.summaryEditable, { editable })
      : text.summaryReadOnly,
    decisions > 0
      ? fill(text.summaryDecisions, { decisions })
      : text.summaryNoDecisions,
  ];
}

export function nexusRoleMatchesDefault(role: NexusRoleRecord) {
  const defaults = nexusDefaultRolePermissions[role.id];
  if (!defaults) return true;
  const current = new Set(role.permissions);
  return (
    current.size === defaults.length &&
    defaults.every((permission) => current.has(permission))
  );
}
