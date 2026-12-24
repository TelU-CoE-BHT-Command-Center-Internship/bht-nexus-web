"use client";

import {
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_LABEL_MAX_LENGTH,
} from "@configs/limits";
import { useCallback, useMemo, useRef, useState } from "react";
import type { DashboardShellIconName } from "@/components/shell/dashboard-shell-content";
import { nexusServerRoleLabel } from "@/components/shell/workspace-access";
import { normalizeWorkspaceSearch } from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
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
import {
  type NexusAccessActionId,
  type NexusPermissionId,
  type NexusRoleRecord,
  nexusAccessActions,
} from "@/shared/access-policy/access-policy";
import type { NexusRoleDraftInput } from "@/shared/access-policy/access-policy-session";
import {
  type AccessPolicyText,
  accessPolicyText,
} from "@/shared/access-policy/access-policy-text";
import type { NexusAccountDirectoryRecord } from "@/shared/accounts/account-directory";
import {
  nexusAccountFromServer,
  nexusLinkedMemberFromAccount,
} from "@/shared/accounts/account-server";
import { nexusMemberFromSummary } from "@/shared/members/member-server";
import type { NexusMemberRecord } from "@/shared/members/members-content";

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
  locale: Locale,
  accounts: readonly AccountSummary[] | undefined,
  members: readonly MemberSummary[] | undefined,
): RoleAccountDirectory {
  const membersKnown = members !== undefined;
  if (!accounts) return { members: [], membersKnown };
  return {
    accounts: accounts.map((account) =>
      nexusAccountFromServer(locale, account, membersKnown),
    ),
    members: members
      ? members.map(nexusMemberFromSummary)
      : accounts.flatMap(nexusLinkedMemberFromAccount),
    membersKnown,
  };
}

type LoadState = "error" | "loading" | "ready";

/** Actions that have no column of their own in the matrix. */
const separateSuffixIds: readonly string[] = ["export"];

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

const resourceIcons: Record<string, DashboardShellIconName> = {
  academic: "academic",
  activity: "activities",
  audit: "administration",
  broadcast: "broadcast",
  content: "content",
  contract: "contracts",
  dashboard: "dashboard",
  iam: "administration",
  intellectual_property: "intellectualProperty",
  job: "search",
  kpi: "monitoring",
  member: "members",
  permission: "administration",
  publication: "publications",
  review: "reviews",
  role: "administration",
  role_permission: "administration",
  user: "members",
  user_role: "members",
};

const resourceOrder = [
  "dashboard",
  "kpi",
  "broadcast",
  "content",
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

/** Name of the server permission in product language: module and action, as in the matrix. */
export function nexusServerPermissionLabel(
  locale: Locale,
  name: string,
): {
  action?: string;
  description?: string;
  module: string;
} {
  const separator = name.lastIndexOf(".");
  const resource = separator > 0 ? name.slice(0, separator) : name;
  const suffix = separator > 0 ? name.slice(separator + 1) : "";
  const action = actionBySuffix[suffix];
  const text = accessPolicyText(locale);
  const copy = text.resources[resource as keyof typeof text.resources];
  const separateLabel = separateSuffixIds.includes(suffix)
    ? text.separateSuffixes[suffix as keyof typeof text.separateSuffixes]
    : undefined;
  return {
    action: action ? text.actions[action].label : undefined,
    description: copy?.description,
    module:
      copy && separateLabel
        ? `${copy.label} (${separateLabel})`
        : (copy?.label ?? name),
  };
}

/** Matrix rows from the server catalogue, grouped by resource. */
export function permissionMatrixModules(
  locale: Locale,
  permissions: readonly Pick<PermissionRecord, "name">[],
): NexusPermissionMatrixModule[] {
  const text = accessPolicyText(locale);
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
    const copy = text.resources[resource as keyof typeof text.resources];
    const separateLabel = separateSuffixIds.includes(suffix)
      ? text.separateSuffixes[suffix as keyof typeof text.separateSuffixes]
      : undefined;
    let moduleId = resource;
    // A permission that matches no available cell gets its own row.
    if (
      separateLabel ||
      modules
        .get(moduleId)
        ?.permissions.some((candidate) => candidate.action === action)
    ) {
      moduleId = permission.name;
    }
    const module = modules.get(moduleId) ?? {
      description:
        copy?.description ??
        fill(text.permissionFallback, { name: permission.name }),
      icon: resourceIcons[resource] ?? "administration",
      id: moduleId,
      label:
        moduleId === resource
          ? (copy?.label ?? resource)
          : `${copy?.label ?? resource} (${separateLabel ?? suffix})`,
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
  locale: Locale,
  role: RoleRecord,
  permissions: readonly string[],
): NexusServerRoleRecord {
  const text = accessPolicyText(locale);
  const roleDescription =
    role.description?.[locale] ??
    role.description?.id ??
    (role.type === "system"
      ? (text.systemRoleDescriptions[
          role.name as keyof typeof text.systemRoleDescriptions
        ] ??
        `${role.category ? `${text.categories[role.category]} · ` : ""}${text.systemRole}`)
      : text.customRole);
  return {
    category: role.category,
    description: roleDescription,
    id: role.publicId,
    kind: role.type === "system" ? "SYSTEM" : "CUSTOM",
    label:
      role.displayName?.[locale] ??
      role.displayName?.id ??
      nexusServerRoleLabel(role.name, locale),
    name: role.name,
    permissions,
    status: "ACTIVE",
    storedDescription: role.description?.[locale] ?? role.description?.id ?? "",
  };
}

/** Server role name from the display name, unique among existing roles. */
function roleNameFromLabel(
  text: AccessPolicyText,
  label: string,
  taken: ReadonlySet<string>,
) {
  const base =
    label
      .normalize("NFKD")
      .toLocaleLowerCase("id-ID")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^[^a-z]+/, "")
      .replace(/_+$/, "")
      .slice(0, 60) || text.peran;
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

/** Rules for the role name and description; returns a message when the input cannot be used. */
function roleDetailsError(
  text: AccessPolicyText,
  label: string,
  description: string,
  roles: readonly NexusServerRoleRecord[],
  currentRoleId?: string,
) {
  if (!label) return text.namaPeranWajibDiisi;
  if (label.length > ROLE_LABEL_MAX_LENGTH) {
    return fill(text.namaPeranMaksimalRoleLabel, { ROLE_LABEL_MAX_LENGTH });
  }
  const normalized = normalizeWorkspaceSearch(label);
  if (
    roles.some(
      (role) =>
        role.id !== currentRoleId &&
        normalizeWorkspaceSearch(role.label) === normalized,
    )
  ) {
    return text.namaPeranIniSudahDigunakan;
  }
  if (description.length > ROLE_DESCRIPTION_MAX_LENGTH) {
    return fill(text.descriptionTooLong, { max: ROLE_DESCRIPTION_MAX_LENGTH });
  }
  return undefined;
}

type RoleDirectoryOptions = {
  canReadMembers: boolean;
};

export function useNexusServerRoles({ canReadMembers }: RoleDirectoryOptions) {
  const locale = useLocale();
  const text = accessPolicyText(locale);
  const [roles, setRoles] = useState<NexusServerRoleRecord[]>([]);
  const [catalogue, setCatalogue] = useState<PermissionRecord[]>([]);
  const [accountDirectory, setAccountDirectory] =
    useState<RoleAccountDirectory>({ members: [], membersKnown: false });
  const [state, setState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const latestRequest = useRef(0);

  const read = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const [roleResult, permissionResult, accounts, members] =
        await Promise.all([
          listRoles({ limit: 100 }),
          listPermissions({ limit: 100 }).catch(
            whenForbidden({ data: [], meta: { total: 0 } }),
          ),
          listAllAccounts().catch(whenForbidden(undefined)),
          canReadMembers
            ? listAllMembers().catch(whenForbidden(undefined))
            : Promise.resolve(undefined),
        ]);
      const withGrants = await Promise.all(
        nexusSortServerRoles(roleResult.data).map(async (role) =>
          nexusRoleFromServer(
            locale,
            role,
            await nexusServerRoleGrants(role.publicId).catch(
              whenForbidden<string[]>([]),
            ),
          ),
        ),
      );
      if (request !== latestRequest.current) return;
      setCatalogue(permissionResult.data);
      setRoles(withGrants);
      setAccountDirectory(roleAccountDirectory(locale, accounts, members));
      setState("ready");
    } catch (error) {
      if (request === latestRequest.current) throw error;
    }
  }, [canReadMembers, locale]);

  const load = useCallback(() => {
    setState("loading");
    read().catch((error: unknown) => {
      setErrorMessage(
        apiErrorMessage(error, text.peranDanHakAksesBelum, locale),
      );
      setState("error");
    });
  }, [read, text.peranDanHakAksesBelum, locale]);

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
          text,
          label,
          description,
          roles,
          role.id,
        );
        if (detailsError) return detailsError;
        if (descriptionChanged && !description) {
          return text.deskripsiYangSudahTersimpanBelum;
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
                ? nexusRoleFromServer(locale, updated, candidate.permissions)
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
        return apiErrorMessage(
          error,
          text.perubahanPeranTidakDapatDisimpan,
          locale,
        );
      }
    },
    [catalogue, refreshRole, roles, text, locale],
  );

  const createRole = useCallback(
    async (
      input: NexusRoleDraftInput,
    ): Promise<{ error?: string; role?: NexusServerRoleRecord }> => {
      const label = input.label.trim();
      const description = input.description.trim();
      const detailsError = roleDetailsError(text, label, description, roles);
      if (detailsError) return { error: detailsError };
      const source = roles.find((role) => role.id === input.copyFromRoleId);
      let createdRole = false;
      try {
        const created = await createServerRole({
          category: source?.category ?? null,
          description: description ? { id: description } : undefined,
          displayName: { id: label },
          name: roleNameFromLabel(
            text,
            label,
            new Set(roles.map((role) => role.name)),
          ),
        });
        createdRole = true;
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
          locale,
          created,
          await nexusServerRoleGrants(created.publicId),
        );
        setRoles((current) => [...current, role]);
        return { role };
      } catch (error) {
        // Without the loading screen: it would close the form, with what was typed and this error.
        void read().catch(() => undefined);
        return {
          error:
            // The role exists once it is created, even when copying its permissions stopped midway
            error instanceof ApiRequestError &&
            error.status === 409 &&
            !createdRole
              ? text.namaPeranIniSudahDigunakan
              : createdRole
                ? text.peranDibuatSebagian
                : apiErrorMessage(error, text.peranTidakDapatDibuat, locale),
        };
      }
    },
    [catalogue, read, roles, text, locale],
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
              nexusAccountFromServer(locale, account, current.membersKnown),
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
            return text.peranMasihDipakaiAkunAtau;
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
          ? text.peranMasihDipakaiAkunAtau
          : apiErrorMessage(error, text.peranTidakDapatDinonaktifkan, locale);
      }
    },
    [
      accountDirectory.accounts,
      catalogue,
      refreshRole,
      text.peranTidakDapatDinonaktifkan,
      text.peranMasihDipakaiAkunAtau,
      locale,
    ],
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
          error: apiErrorMessage(error, text.hakAksesPeranTidakDapat, locale),
        };
      }
    },
    [refreshRole, text.hakAksesPeranTidakDapat, locale],
  );

  const modules = useMemo(
    () => permissionMatrixModules(locale, catalogue),
    [catalogue, locale],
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
