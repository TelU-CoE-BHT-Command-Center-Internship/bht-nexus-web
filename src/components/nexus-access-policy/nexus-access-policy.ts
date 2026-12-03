import type { DashboardShellIconName } from "@/components/nexus-dashboard-shell/nexus-dashboard-shell-content";
import type { NexusWorkspaceNavigationId } from "@/components/nexus-dashboard-shell/nexus-workspace-access";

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
  controlPhrase: string;
  id: NexusAccessActionId;
  label: string;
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
  { controlPhrase: "melihat", id: "view", label: "Lihat" },
  { controlPhrase: "menambah data pada", id: "create", label: "Tambah" },
  { controlPhrase: "mengubah data pada", id: "update", label: "Ubah" },
  { controlPhrase: "meninjau", id: "review", label: "Tinjau" },
  { controlPhrase: "menyetujui", id: "approve", label: "Setujui" },
  { controlPhrase: "mengelola", id: "manage", label: "Kelola" },
];

export const nexusAccessActionLabels = Object.fromEntries(
  nexusAccessActions.map((action) => [action.id, action.label]),
) as Record<NexusAccessActionId, string>;

type ModuleBlueprint = {
  actions: readonly NexusAccessActionId[];
  description: string;
  icon: DashboardShellIconName;
  id: NexusAccessModuleId;
  label: string;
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
    description: "Ringkasan capaian, notifikasi, dan pengumuman ruang kerja.",
    icon: "dashboard",
    id: "dashboard",
    label: "Dashboard",
    resource: "dashboard",
  },
  {
    actions: ["view", "update", "manage"],
    description:
      "Capaian indikator KM, koreksi rekam pembentuk, serta periode dan target evaluasi.",
    icon: "monitoring",
    id: "monitoring",
    label: "Monitoring KM",
    resource: "monitoring",
  },
  {
    actions: ["view", "manage"],
    description:
      "Penyusunan broadcast email untuk anggota CoE beserta riwayat pengirimannya.",
    icon: "broadcast",
    id: "broadcast",
    label: "Broadcast / Newsletter",
    resource: "broadcast",
  },
  {
    actions: ["view", "create"],
    description: "Pencarian sumber publik dan pekerjaan pengumpulan kandidat.",
    icon: "search",
    id: "collection",
    label: "Pengumpulan",
    resource: "collection",
  },
  {
    actions: ["view", "create"],
    description: "Pustaka dokumen, tanya jawab bersitasi, dan ekstraksi.",
    icon: "documents",
    id: "documents",
    label: "Dokumen",
    resource: "documents",
  },
  {
    actions: ["view", "update", "review", "approve"],
    description: "Antrean kandidat, perbaikan, dan keputusan data resmi.",
    icon: "reviews",
    id: "reviews",
    label: "Tinjauan",
    resource: "reviews",
  },
  {
    actions: ["view", "create", "update"],
    description: "Artikel jurnal, konferensi, dan buku yang sudah resmi.",
    icon: "publications",
    id: "publications",
    label: "Publikasi",
    resource: "publications",
  },
  {
    actions: ["view", "create", "update"],
    description: "Hak cipta, paten, dan pencatatan kekayaan intelektual.",
    icon: "intellectualProperty",
    id: "intellectual-property",
    label: "Kekayaan Intelektual",
    resource: "intellectual_property",
  },
  {
    actions: ["view", "create", "update"],
    description: "Kontrak riset, kontrak non-riset, dan proposal.",
    icon: "contracts",
    id: "contracts",
    label: "Kontrak & Proposal",
    resource: "contracts",
  },
  {
    actions: ["view", "create", "update"],
    description: "Bimbingan, kapasitas magang, dan luaran akademik.",
    icon: "academic",
    id: "academic",
    label: "Akademik",
    resource: "academic",
  },
  {
    actions: ["view", "create", "update"],
    description: "Kegiatan riset, pengabdian masyarakat, dan bukti kegiatan.",
    icon: "activities",
    id: "activities",
    label: "Kegiatan & Pengabdian",
    resource: "activities",
  },
  {
    actions: ["view", "create", "update", "manage"],
    description: "Profil anggota, keanggotaan CoE, dan identitas akademik.",
    icon: "members",
    id: "members",
    label: "Anggota",
    resource: "members",
  },
  {
    actions: ["view", "create", "update", "manage"],
    description: "Akun pengguna, hubungan anggota, peran, dan hak akses.",
    icon: "administration",
    id: "administration",
    label: "Administrasi",
    resource: "administration",
  },
];

export const nexusAccessModules: readonly NexusAccessModuleDefinition[] =
  moduleBlueprints.map((blueprint) => ({
    description: blueprint.description,
    icon: blueprint.icon,
    id: blueprint.id,
    label: blueprint.label,
    permissions: nexusAccessActions
      .filter((action) => blueprint.actions.includes(action.id))
      .map((action) => ({
        action: action.id,
        id: `${blueprint.resource}.${action.id}`,
        moduleId: blueprint.id,
      })),
  }));

export const nexusPermissionCatalogue: readonly NexusPermissionDefinition[] =
  nexusAccessModules.flatMap((module) => module.permissions);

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
  description: string;
  id: string;
  label: string;
  permissions: readonly NexusPermissionId[];
};

/**
 * System role identifiers follow the BHT Nexus identity contract, so display names can change
 * without breaking references.
 */
const systemRoleBlueprints: readonly SystemRoleBlueprint[] = [
  {
    description:
      "Memantau capaian CoE dan mengambil keputusan strategis atas data resmi.",
    id: "pimpinan",
    label: "Pimpinan",
    permissions: operationalBaseline,
  },
  {
    description:
      "Mengelola akun, hubungan anggota, peran, dan hak akses ruang kerja.",
    id: "admin",
    label: "Admin",
    permissions: administratorBaseline,
  },
  {
    description:
      "Menjalankan audit KM: memeriksa, melengkapi, dan memutuskan kandidat data.",
    id: "auditor",
    label: "Auditor",
    permissions: operationalBaseline,
  },
  {
    description:
      "Anggota CoE yang mengajukan capaian riset, akademik, dan pengabdian.",
    id: "anggota",
    label: "Anggota",
    permissions: memberBaseline,
  },
  {
    description:
      "Mitra di luar CoE dengan akses terbatas pada informasi yang dibagikan.",
    id: "partner_eksternal",
    label: "Mitra Eksternal",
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
  resolution: NexusRoleResolution,
): NexusRoleHealth {
  const isUsable = nexusRoleHasUsableBaseline(resolution);
  if (resolution.kind === "UNASSIGNED") {
    return { isUsable, label: "Belum ditetapkan", tone: "neutral" };
  }
  if (resolution.kind === "UNKNOWN") {
    return { isUsable, label: "Peran perlu ditinjau", tone: "danger" };
  }
  return isUsable
    ? { isUsable, label: resolution.role.label, tone: "info" }
    : {
        isUsable,
        label: resolution.role.label,
        note: "Peran nonaktif",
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
  role: NexusRoleRecord,
  modules: readonly NexusAccessSummaryModule[] = nexusAccessModules,
) {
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
    return ["Belum ada hak akses yang aktif"];
  }

  return [
    `Dapat membuka ${viewable} dari ${modules.length} modul`,
    editable > 0
      ? `Dapat mengisi atau memperbarui data pada ${editable} modul`
      : "Tidak dapat mengubah data",
    decisions > 0
      ? `Memegang ${decisions} kewenangan tinjauan, persetujuan, atau pengelolaan`
      : "Tidak memegang kewenangan tinjauan atau pengelolaan",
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
