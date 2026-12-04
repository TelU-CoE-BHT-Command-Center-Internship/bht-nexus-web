"use client";

import {
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_LABEL_MAX_LENGTH,
} from "@configs/limits";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { normalizeWorkspaceSearch } from "@/components/workspace/workspace-format";
import {
  type NexusOverrideMode,
  type NexusPermissionId,
  type NexusRoleRecord,
  type NexusUserPermissionOverride,
  nexusDefaultRolePermissions,
  nexusPermissionExists,
} from "@/features/access-policy/access-policy";
import {
  type AccessPolicyText,
  accessPolicyText,
} from "@/features/access-policy/access-policy-text";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";

export type NexusRoleDraftInput = {
  copyFromRoleId?: string;
  description: string;
  label: string;
};

export type NexusAccountOverrideDraft = {
  mode: NexusOverrideMode;
  permissionId: NexusPermissionId;
};

type NexusAccessPolicySessionValue = {
  activateRole: (roleId: string) => void;
  createRole: (input: NexusRoleDraftInput) => NexusRoleRecord;
  deactivateRole: (roleId: string) => void;
  overrides: NexusUserPermissionOverride[];
  replaceAccountOverrides: (
    accountId: string,
    drafts: readonly NexusAccountOverrideDraft[],
  ) => void;
  restoreRoleDefaults: (roleId: string) => void;
  roles: NexusRoleRecord[];
  updateRoleDetails: (
    roleId: string,
    details: { description: string; label: string },
  ) => void;
  updateRolePermissions: (
    roleId: string,
    permissions: readonly NexusPermissionId[],
  ) => void;
};

const NexusAccessPolicySessionContext =
  createContext<NexusAccessPolicySessionValue | null>(null);

function customRoleSequence(roles: readonly NexusRoleRecord[]) {
  return roles.reduce((highest, role) => {
    const match = /^peran_kustom_(\d+)$/.exec(role.id);
    return Math.max(highest, match ? Number(match[1]) : 0);
  }, 0);
}

function assertUsableLabel(
  text: AccessPolicyText,
  label: string,
  roles: readonly NexusRoleRecord[],
  currentRoleId?: string,
) {
  const trimmed = label.trim();
  if (!trimmed) {
    throw new Error(text.namaPeranWajibDiisi);
  }
  if (trimmed.length > ROLE_LABEL_MAX_LENGTH) {
    throw new Error(
      fill(text.namaPeranMaksimalRoleLabel, { ROLE_LABEL_MAX_LENGTH }),
    );
  }
  const normalized = normalizeWorkspaceSearch(trimmed);
  if (
    roles.some(
      (role) =>
        role.id !== currentRoleId &&
        normalizeWorkspaceSearch(role.label) === normalized,
    )
  ) {
    throw new Error(text.namaPeranIniSudahDigunakan);
  }
  return trimmed;
}

function assertUsableDescription(text: AccessPolicyText, description: string) {
  const trimmed = description.trim();
  if (trimmed.length > ROLE_DESCRIPTION_MAX_LENGTH) {
    throw new Error(
      fill(text.descriptionTooLong, { max: ROLE_DESCRIPTION_MAX_LENGTH }),
    );
  }
  return trimmed;
}

export function NexusAccessPolicySessionProvider({
  children,
  initialOverrides,
  initialRoles,
  isKnownPermission = nexusPermissionExists,
}: {
  children: ReactNode;
  initialOverrides: NexusUserPermissionOverride[];
  initialRoles: NexusRoleRecord[];
  /**
   * The permission checker. Defaults to the workspace catalogue; pages with the server catalogue
   * pass their own.
   */
  isKnownPermission?: (permissionId: NexusPermissionId) => boolean;
}) {
  const text = accessPolicyText(useLocale());
  const [roles, setRoles] = useState(initialRoles);
  const [overrides, setOverrides] = useState(initialOverrides);
  const sequence = useRef(customRoleSequence(initialRoles));

  const createRole = useCallback(
    (input: NexusRoleDraftInput) => {
      const label = assertUsableLabel(text, input.label, roles);
      const description = assertUsableDescription(text, input.description);
      const source = input.copyFromRoleId
        ? roles.find((role) => role.id === input.copyFromRoleId)
        : undefined;
      if (input.copyFromRoleId && !source) {
        throw new Error(text.peranSumberTidakLagiTersedia);
      }

      sequence.current += 1;
      const role: NexusRoleRecord = {
        description,
        id: `peran_kustom_${String(sequence.current).padStart(2, "0")}`,
        kind: "CUSTOM",
        label,
        permissions: source ? [...source.permissions] : [],
        status: "ACTIVE",
      };
      setRoles((current) => [...current, role]);
      return role;
    },
    [roles, text],
  );

  const updateRoleDetails = useCallback(
    (roleId: string, details: { description: string; label: string }) => {
      const label = assertUsableLabel(text, details.label, roles, roleId);
      const description = assertUsableDescription(text, details.description);
      setRoles((current) =>
        current.map((role) =>
          role.id === roleId ? { ...role, description, label } : role,
        ),
      );
    },
    [roles, text],
  );

  const updateRolePermissions = useCallback(
    (roleId: string, permissions: readonly NexusPermissionId[]) => {
      const accepted = permissions.filter((permission) =>
        isKnownPermission(permission),
      );
      setRoles((current) =>
        current.map((role) =>
          role.id === roleId ? { ...role, permissions: accepted } : role,
        ),
      );
    },
    [isKnownPermission],
  );

  const restoreRoleDefaults = useCallback(
    (roleId: string) => {
      const defaults = nexusDefaultRolePermissions[roleId];
      if (!defaults) {
        throw new Error(text.peranIniTidakMemilikiHak);
      }
      setRoles((current) =>
        current.map((role) =>
          role.id === roleId ? { ...role, permissions: [...defaults] } : role,
        ),
      );
    },
    [text.peranIniTidakMemilikiHak],
  );

  const deactivateRole = useCallback((roleId: string) => {
    setRoles((current) =>
      current.map((role) =>
        role.id === roleId ? { ...role, status: "INACTIVE" } : role,
      ),
    );
  }, []);

  const activateRole = useCallback((roleId: string) => {
    setRoles((current) =>
      current.map((role) =>
        role.id === roleId ? { ...role, status: "ACTIVE" } : role,
      ),
    );
  }, []);

  const replaceAccountOverrides = useCallback(
    (accountId: string, drafts: readonly NexusAccountOverrideDraft[]) => {
      const accepted = drafts
        .filter((draft) => isKnownPermission(draft.permissionId))
        .map((draft) => ({ ...draft, accountId }));
      setOverrides((current) => [
        ...current.filter((override) => override.accountId !== accountId),
        ...accepted,
      ]);
    },
    [isKnownPermission],
  );

  const value = useMemo(
    () => ({
      activateRole,
      createRole,
      deactivateRole,
      overrides,
      replaceAccountOverrides,
      restoreRoleDefaults,
      roles,
      updateRoleDetails,
      updateRolePermissions,
    }),
    [
      activateRole,
      createRole,
      deactivateRole,
      overrides,
      replaceAccountOverrides,
      restoreRoleDefaults,
      roles,
      updateRoleDetails,
      updateRolePermissions,
    ],
  );

  return (
    <NexusAccessPolicySessionContext.Provider value={value}>
      {children}
    </NexusAccessPolicySessionContext.Provider>
  );
}

export function useNexusAccessPolicySession() {
  const session = useContext(NexusAccessPolicySessionContext);
  if (!session) {
    throw new Error(
      "useNexusAccessPolicySession must be used inside NexusAccessPolicySessionProvider",
    );
  }
  return session;
}

/** For shared surfaces also used by workspaces without an access policy. */
export function useNexusAccessPolicySessionIfAvailable() {
  return useContext(NexusAccessPolicySessionContext);
}
