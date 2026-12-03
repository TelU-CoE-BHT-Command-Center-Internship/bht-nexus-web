"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  type NexusAccessActionId,
  type NexusPermissionId,
  type NexusRoleRecord,
  nexusAccessActionLabels,
  nexusAccessActions,
} from "@/components/nexus-access-policy/nexus-access-policy";
import type { NexusRoleDraftInput } from "@/components/nexus-access-policy/nexus-access-policy-session";
import type { NexusAccountDirectoryRecord } from "@/components/nexus-accounts/nexus-account-directory";
import {
  nexusAccountFromServer,
  nexusLinkedMemberFromAccount,
} from "@/components/nexus-accounts/nexus-account-server";
import type { DashboardShellIconName } from "@/components/nexus-dashboard-shell/nexus-dashboard-shell-content";
import { nexusServerRoleLabel } from "@/components/nexus-dashboard-shell/nexus-workspace-access";
import { nexusMemberFromSummary } from "@/components/nexus-members/nexus-member-server";
import type { NexusMemberRecord } from "@/components/nexus-members/nexus-members-content";
import { normalizeWorkspaceSearch } from "@/components/nexus-workspace-ui/nexus-workspace-format";
import { type AccountSummary, listAllAccounts } from "@/lib/api-accounts";
import {
  ApiRequestError,
  apiErrorMessage,
  whenForbidden,
} from "@/lib/api-client";
import { listAllMembers, type MemberSummary } from "@/lib/api-members";
import { listPermissions, type PermissionRecord } from "@/lib/api-permissions";
import {
  createRole as createServerRole,
  deleteRole,
  grantRolePermission,
  listRolePermissionGrants,
  listRoles,
  type RoleCategory,
  type RoleRecord,
  resetRole,
  revokeRolePermission,
  updateRole,
} from "@/lib/api-roles";
import { useLoadEffect } from "@/lib/use-load-effect";

/**
 * Translates server roles and permissions to the Roles & Access page. Each matrix cell is exactly
 * one server permission.
 */

export type NexusPermissionMatrixModule = {
  description: string;
  icon: DashboardShellIconName;
  id: string;
  label: string;
  permissions: ReadonlyArray<{
    action: NexusAccessActionId;
    id: NexusPermissionId;
  }>;
};

export type NexusServerRoleRecord = NexusRoleRecord & {
  category: RoleCategory | null;
  name: string;
  /** The stored description; empty when the role has none. */
  storedDescription: string;
};

/**
 * `accounts` is absent when the signed-in account may not read the account list, so the count is
 * never taken as zero.
 */
type RoleAccountDirectory = {
  accounts?: NexusAccountDirectoryRecord[];
  members: NexusMemberRecord[];
  membersKnown: boolean;
};

function roleAccountDirectory(
  accounts: readonly AccountSummary[] | undefined,
  members: readonly MemberSummary[] | undefined,
): RoleAccountDirectory {
  const membersKnown = members !== undefined;
  if (!accounts) return { members: [], membersKnown };
  return {
    accounts: accounts.map((account) =>
      nexusAccountFromServer(account, membersKnown),
    ),
    members: members
      ? members.map(nexusMemberFromSummary)
      : accounts.flatMap(nexusLinkedMemberFromAccount),
    membersKnown,
  };
}

type LoadState = "error" | "loading" | "ready";

/** Actions that have no column of their own in the matrix. */
const separateSuffixLabels: Record<string, string> = {
  export: "ekspor",
};

const actionBySuffix: Record<string, NexusAccessActionId> = {
  approve: "approve",
  create: "create",
  decide: "approve",
  edit: "update",
  manage: "manage",
  read: "view",
  review: "review",
  update: "update",
  view: "view",
};

const resourceCopy: Record<
  string,
  { description: string; icon: DashboardShellIconName; label: string }
> = {
  academic: {
    description: "Bimbingan, kapasitas magang, dan luaran akademik.",
    icon: "academic",
    label: "Akademik",
  },
  activity: {
    description: "Kegiatan riset, pengabdian masyarakat, dan bukti kegiatan.",
    icon: "activities",
    label: "Kegiatan & Pengabdian",
  },
  audit: {
    description: "Jejak aktivitas dan statistik penolakan akses.",
    icon: "administration",
    label: "Log audit",
  },
  contract: {
    description: "Kontrak riset, kontrak non-riset, dan proposal.",
    icon: "contracts",
    label: "Kontrak & Proposal",
  },
  dashboard: {
    description: "Ringkasan capaian dan pengumuman ruang kerja.",
    icon: "dashboard",
    label: "Dashboard",
  },
  iam: {
    description:
      "Mengundang akun, mengubah status, menautkan anggota, dan menyetel akses khusus.",
    icon: "administration",
    label: "Identitas & akses",
  },
  intellectual_property: {
    description: "Hak cipta, paten, dan pencatatan kekayaan intelektual.",
    icon: "intellectualProperty",
    label: "Kekayaan Intelektual",
  },
  job: {
    description: "Pekerjaan pengumpulan profil publik dan riwayatnya.",
    icon: "search",
    label: "Pengumpulan",
  },
  kpi: {
    description: "Capaian indikator KM dan rekam pembentuknya.",
    icon: "monitoring",
    label: "Monitoring KM",
  },
  member: {
    description: "Profil anggota, keanggotaan CoE, dan identitas akademik.",
    icon: "members",
    label: "Anggota",
  },
  permission: {
    description: "Katalog izin yang dapat diberikan kepada peran.",
    icon: "administration",
    label: "Katalog izin",
  },
  publication: {
    description: "Artikel jurnal, konferensi, dan buku yang sudah resmi.",
    icon: "publications",
    label: "Publikasi",
  },
  review: {
    description: "Antrean kandidat, perbaikan, dan keputusan data resmi.",
    icon: "reviews",
    label: "Tinjauan",
  },
  role: {
    description: "Daftar peran beserta nama dan deskripsinya.",
    icon: "administration",
    label: "Peran",
  },
  role_permission: {
    description: "Hak akses bawaan setiap peran.",
    icon: "administration",
    label: "Hak akses peran",
  },
  user: {
    description: "Daftar akun pengguna BHT Nexus.",
    icon: "members",
    label: "Akun pengguna",
  },
  user_role: {
    description: "Peran yang melekat pada setiap akun.",
    icon: "members",
    label: "Peran akun",
  },
};

const resourceOrder = [
  "dashboard",
  "kpi",
  "job",
  "review",
  "publication",
  "intellectual_property",
  "contract",
  "academic",
  "activity",
  "member",
  "user",
  "user_role",
  "role",
  "role_permission",
  "permission",
  "iam",
  "audit",
];

const categoryLabels: Record<RoleCategory, string> = {
  coe_admin: "Pengelola CoE",
  coe_eksternal: "Pihak eksternal",
  coe_internal: "Internal CoE",
  coe_member: "Anggota CoE",
};

/** Name of the server permission in product language: module and action, as in the matrix. */
export function nexusServerPermissionLabel(name: string): {
  action?: string;
  description?: string;
  module: string;
} {
  const separator = name.lastIndexOf(".");
  const resource = separator > 0 ? name.slice(0, separator) : name;
  const suffix = separator > 0 ? name.slice(separator + 1) : "";
  const action = actionBySuffix[suffix];
  const copy = resourceCopy[resource];
  const separateLabel = separateSuffixLabels[suffix];
  return {
    action: action ? nexusAccessActionLabels[action] : undefined,
    description: copy?.description,
    module:
      copy && separateLabel
        ? `${copy.label} (${separateLabel})`
        : (copy?.label ?? name),
  };
}

/** Matrix rows from the server catalogue, grouped by resource. */
export function permissionMatrixModules(
  permissions: readonly Pick<PermissionRecord, "name">[],
): NexusPermissionMatrixModule[] {
  const modules = new Map<
    string,
    {
      description: string;
      icon: DashboardShellIconName;
      id: string;
      label: string;
      permissions: Array<{ action: NexusAccessActionId; id: string }>;
    }
  >();
  for (const permission of permissions) {
    const separator = permission.name.lastIndexOf(".");
    const resource =
      separator > 0 ? permission.name.slice(0, separator) : permission.name;
    const suffix = separator > 0 ? permission.name.slice(separator + 1) : "";
    const action = actionBySuffix[suffix] ?? "manage";
    const copy = resourceCopy[resource];
    let moduleId = resource;
    // A permission that matches no available cell gets its own row.
    if (
      separateSuffixLabels[suffix] ||
      modules
        .get(moduleId)
        ?.permissions.some((candidate) => candidate.action === action)
    ) {
      moduleId = permission.name;
    }
    const module = modules.get(moduleId) ?? {
      description: copy?.description ?? `Izin ${permission.name}.`,
      icon: copy?.icon ?? "administration",
      id: moduleId,
      label:
        moduleId === resource
          ? (copy?.label ?? resource)
          : `${copy?.label ?? resource} (${separateSuffixLabels[suffix] ?? suffix})`,
      permissions: [],
    };
    module.permissions.push({ action, id: permission.name });
    modules.set(moduleId, module);
  }
  const rank = (id: string) => {
    const index = resourceOrder.indexOf(id.split(".")[0] ?? id);
    return index < 0 ? resourceOrder.length : index;
  };
  /* Same action order as the matrix columns: View first, Manage last. */
  const actionRank = (action: NexusAccessActionId) =>
    nexusAccessActions.findIndex((candidate) => candidate.id === action);
  return [...modules.values()]
    .map((module) => ({
      ...module,
      permissions: module.permissions.toSorted(
        (first, second) => actionRank(first.action) - actionRank(second.action),
      ),
    }))
    .toSorted(
      (first, second) =>
        rank(first.id) - rank(second.id) || first.id.localeCompare(second.id),
    );
}

/*
 * Default roles appear in level order; custom roles follow in creation order. The server sorts by
 * creation time, but default roles are created together, so its order is unstable.
 */
const systemRoleOrder = [
  "director",
  "admin",
  "auditor",
  "officer",
  "cluster_head",
  "member",
  "external_partner",
  "intern",
];

export function nexusSortServerRoles(
  roles: readonly RoleRecord[],
): RoleRecord[] {
  const rank = (role: RoleRecord) => {
    const index = systemRoleOrder.indexOf(role.name);
    return role.type === "system" && index >= 0
      ? index
      : systemRoleOrder.length;
  };
  return roles.toSorted(
    (first, second) =>
      rank(first) - rank(second) ||
      first.createdAt.localeCompare(second.createdAt) ||
      first.name.localeCompare(second.name),
  );
}

export function nexusRoleFromServer(
  role: RoleRecord,
  permissions: readonly string[],
): NexusServerRoleRecord {
  return {
    category: role.category,
    description:
      role.description?.id ??
      (role.type === "system"
        ? `${role.category ? `${categoryLabels[role.category]} · ` : ""}Peran bawaan BHT Nexus`
        : "Peran kustom"),
    id: role.publicId,
    kind: role.type === "system" ? "SYSTEM" : "CUSTOM",
    label: role.displayName?.id ?? nexusServerRoleLabel(role.name),
    name: role.name,
    permissions,
    status: "ACTIVE",
    storedDescription: role.description?.id ?? "",
  };
}

/** Server role name from the display name, unique among existing roles. */
function roleNameFromLabel(label: string, taken: ReadonlySet<string>) {
  const base =
    label
      .normalize("NFKD")
      .toLocaleLowerCase("id-ID")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^[^a-z]+/, "")
      .replace(/_+$/, "")
      .slice(0, 60) || "peran";
  let name = base;
  for (let suffix = 2; taken.has(name); suffix += 1) {
    name = `${base}_${suffix}`;
  }
  return name;
}

export async function nexusServerRoleGrants(rolePublicId: string) {
  const grants = await listRolePermissionGrants(rolePublicId, { limit: 100 });
  return grants.data
    .filter((grant) => grant.granted)
    .map((grant) => grant.name);
}

export type RoleSaveInput = {
  description: string;
  label: string;
  permissions: readonly NexusPermissionId[];
};

const ROLE_LABEL_MAX_LENGTH = 60;
const ROLE_DESCRIPTION_MAX_LENGTH = 200;

const ROLE_IN_USE_MESSAGE =
  "Peran masih dipakai akun atau masih memiliki hak akses. Pindahkan akunnya ke peran lain dan cabut hak aksesnya terlebih dahulu.";

/** Rules for the role name and description; returns a message when the input cannot be used. */
function roleDetailsError(
  label: string,
  description: string,
  roles: readonly NexusServerRoleRecord[],
  currentRoleId?: string,
) {
  if (!label) return "Nama peran wajib diisi.";
  if (label.length > ROLE_LABEL_MAX_LENGTH) {
    return `Nama peran maksimal ${ROLE_LABEL_MAX_LENGTH} karakter.`;
  }
  const normalized = normalizeWorkspaceSearch(label);
  if (
    roles.some(
      (role) =>
        role.id !== currentRoleId &&
        normalizeWorkspaceSearch(role.label) === normalized,
    )
  ) {
    return "Nama peran ini sudah digunakan.";
  }
  if (description.length > ROLE_DESCRIPTION_MAX_LENGTH) {
    return `Deskripsi maksimal ${ROLE_DESCRIPTION_MAX_LENGTH} karakter.`;
  }
  return undefined;
}

type RoleDirectoryOptions = {
  canReadMembers: boolean;
};

export function useNexusServerRoles({ canReadMembers }: RoleDirectoryOptions) {
  const [roles, setRoles] = useState<NexusServerRoleRecord[]>([]);
  const [catalogue, setCatalogue] = useState<PermissionRecord[]>([]);
  const [accountDirectory, setAccountDirectory] =
    useState<RoleAccountDirectory>({ members: [], membersKnown: false });
  const [state, setState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const latestRequest = useRef(0);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    Promise.all([
      listRoles({ limit: 100 }),
      listPermissions({ limit: 100 }),
      listAllAccounts().catch(whenForbidden(undefined)),
      canReadMembers
        ? listAllMembers().catch(whenForbidden(undefined))
        : Promise.resolve(undefined),
    ])
      .then(async ([roleResult, permissionResult, accounts, members]) => {
        const withGrants = await Promise.all(
          nexusSortServerRoles(roleResult.data).map(async (role) =>
            nexusRoleFromServer(
              role,
              await nexusServerRoleGrants(role.publicId),
            ),
          ),
        );
        if (request !== latestRequest.current) return;
        setCatalogue(permissionResult.data);
        setRoles(withGrants);
        setAccountDirectory(roleAccountDirectory(accounts, members));
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(
          apiErrorMessage(error, "Peran dan hak akses belum dapat dimuat."),
        );
        setState("error");
      });
  }, [canReadMembers]);

  useLoadEffect(load);

  const refreshRole = useCallback(async (publicId: string) => {
    const permissions = await nexusServerRoleGrants(publicId);
    setRoles((current) =>
      current.map((role) =>
        role.id === publicId ? { ...role, permissions } : role,
      ),
    );
    return permissions;
  }, []);

  /**
   * Saves name, description and rights. Permissions are granted or revoked one by one; if the
   * server rejects one midway, the role is read again so the display matches what was stored.
   */
  const saveRole = useCallback(
    async (
      role: NexusServerRoleRecord,
      input: RoleSaveInput,
    ): Promise<string | undefined> => {
      const label = input.label.trim();
      const description = input.description.trim();
      const labelChanged = label !== role.label;
      const descriptionChanged = description !== role.storedDescription;
      if (labelChanged || descriptionChanged) {
        const detailsError = roleDetailsError(
          label,
          description,
          roles,
          role.id,
        );
        if (detailsError) return detailsError;
        if (descriptionChanged && !description) {
          return "Deskripsi yang sudah tersimpan belum dapat dikosongkan. Tulis deskripsi penggantinya.";
        }
      }
      const permissionIds = new Map(
        catalogue.map((permission) => [permission.name, permission.publicId]),
      );
      const before = new Set(role.permissions);
      const after = new Set(input.permissions);
      try {
        if (labelChanged || descriptionChanged) {
          /*
           * Only changed fields are sent, so a default name and description that were never stored
           * are not written.
           */
          const updated = await updateRole(role.id, {
            ...(descriptionChanged ? { description: { id: description } } : {}),
            ...(labelChanged ? { displayName: { id: label } } : {}),
          });
          setRoles((current) =>
            current.map((candidate) =>
              candidate.id === role.id
                ? nexusRoleFromServer(updated, candidate.permissions)
                : candidate,
            ),
          );
        }
        for (const name of after) {
          const permissionId = permissionIds.get(name);
          if (!before.has(name) && permissionId) {
            await grantRolePermission(role.id, permissionId);
          }
        }
        for (const name of before) {
          const permissionId = permissionIds.get(name);
          if (!after.has(name) && permissionId) {
            await revokeRolePermission(role.id, permissionId);
          }
        }
        await refreshRole(role.id);
        return undefined;
      } catch (error) {
        await refreshRole(role.id).catch(() => undefined);
        return apiErrorMessage(error, "Perubahan peran tidak dapat disimpan.");
      }
    },
    [catalogue, refreshRole, roles],
  );

  const createRole = useCallback(
    async (
      input: NexusRoleDraftInput,
    ): Promise<{ error?: string; role?: NexusServerRoleRecord }> => {
      const label = input.label.trim();
      const description = input.description.trim();
      const detailsError = roleDetailsError(label, description, roles);
      if (detailsError) return { error: detailsError };
      const source = roles.find((role) => role.id === input.copyFromRoleId);
      try {
        const created = await createServerRole({
          category: source?.category ?? null,
          description: description ? { id: description } : undefined,
          displayName: { id: label },
          name: roleNameFromLabel(
            label,
            new Set(roles.map((role) => role.name)),
          ),
        });
        const permissionIds = new Map(
          catalogue.map((permission) => [permission.name, permission.publicId]),
        );
        for (const name of source?.permissions ?? []) {
          const permissionId = permissionIds.get(name);
          if (permissionId) {
            await grantRolePermission(created.publicId, permissionId);
          }
        }
        const role = nexusRoleFromServer(
          created,
          await nexusServerRoleGrants(created.publicId),
        );
        setRoles((current) => [...current, role]);
        return { role };
      } catch (error) {
        load();
        return {
          error:
            error instanceof ApiRequestError && error.status === 409
              ? "Nama peran ini sudah digunakan."
              : apiErrorMessage(error, "Peran tidak dapat dibuat."),
        };
      }
    },
    [catalogue, load, roles],
  );

  /**
   * Deactivates a custom role. The server only releases a role that no account uses and that holds
   * no permission, so rights are revoked first, after the latest account list confirms nobody uses
   * it.
   */
  const deactivateRole = useCallback(
    async (role: NexusServerRoleRecord): Promise<string | undefined> => {
      const permissionIds = new Map(
        catalogue.map((permission) => [permission.name, permission.publicId]),
      );
      try {
        if (accountDirectory.accounts) {
          const accounts = await listAllAccounts();
          setAccountDirectory((current) => ({
            ...current,
            accounts: accounts.map((account) =>
              nexusAccountFromServer(account, current.membersKnown),
            ),
            members: current.membersKnown
              ? current.members
              : accounts.flatMap(nexusLinkedMemberFromAccount),
          }));
          if (
            accounts.some((account) =>
              account.roles.some((held) => held.publicId === role.id),
            )
          ) {
            return ROLE_IN_USE_MESSAGE;
          }
          for (const name of role.permissions) {
            const permissionId = permissionIds.get(name);
            if (permissionId) {
              await revokeRolePermission(role.id, permissionId);
            }
          }
        }
        await deleteRole(role.id);
        setRoles((current) =>
          current.filter((candidate) => candidate.id !== role.id),
        );
        return undefined;
      } catch (error) {
        await refreshRole(role.id).catch(() => undefined);
        return error instanceof ApiRequestError && error.status === 409
          ? ROLE_IN_USE_MESSAGE
          : apiErrorMessage(error, "Peran tidak dapat dinonaktifkan.");
      }
    },
    [accountDirectory.accounts, catalogue, refreshRole],
  );

  /** Restores a default role to the BHT Nexus defaults, then reads it again from the server. */
  const restoreRole = useCallback(
    async (
      role: NexusServerRoleRecord,
    ): Promise<{
      error?: string;
      permissions?: readonly NexusPermissionId[];
    }> => {
      try {
        await resetRole(role.id);
        return { permissions: await refreshRole(role.id) };
      } catch (error) {
        await refreshRole(role.id).catch(() => undefined);
        return {
          error: apiErrorMessage(
            error,
            "Hak akses peran tidak dapat dipulihkan.",
          ),
        };
      }
    },
    [refreshRole],
  );

  const modules = useMemo(
    () => permissionMatrixModules(catalogue),
    [catalogue],
  );

  return {
    accounts: accountDirectory.accounts,
    createRole,
    deactivateRole,
    errorMessage,
    members: accountDirectory.members,
    modules,
    restoreRole,
    retry: load,
    roles,
    saveRole,
    state,
  };
}
