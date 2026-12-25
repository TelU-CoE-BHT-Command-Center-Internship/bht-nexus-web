"use client";

import { useCallback, useRef, useState } from "react";
import type { NexusAdministrationCapabilities } from "@/components/shell/workspace-access";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useLocale } from "@/i18n/use-locale";
import {
  type AccountPermissionEntry,
  getAccountPermissions,
  listAllAccounts,
  overrideAccountPermissions,
} from "@/lib/api-accounts";
import { apiErrorMessage, whenForbidden } from "@/lib/api-client";
import { listAllMembers } from "@/lib/api-members";
import { listRoles } from "@/lib/api-roles";
import { useLoadEffect } from "@/lib/use-load-effect";
import type {
  NexusRoleRecord,
  NexusUserPermissionOverride,
} from "@/shared/access-policy/access-policy";
import {
  NexusAccessPolicySessionProvider,
  type NexusAccountOverrideDraft,
} from "@/shared/access-policy/access-policy-session";
import { accessPolicyText } from "@/shared/access-policy/access-policy-text";
import {
  type NexusPermissionMatrixModule,
  nexusRoleFromServer,
  permissionMatrixModules,
} from "@/shared/access-policy/role-server";
import { NexusUserAccess } from "@/shared/access-policy/user-access";
import { NexusAccountSessionProvider } from "@/shared/account-session/account-session";
import type { NexusAccountDirectoryRecord } from "@/shared/accounts/account-directory";
import {
  nexusAccountFromServer,
  nexusAccountRoleId,
  nexusAccountRoles,
  nexusLinkedMemberFromAccount,
} from "@/shared/accounts/account-server";
import { accountsText } from "@/shared/accounts/accounts-text";
import { NexusMemberSessionProvider } from "@/shared/member-session/member-session";
import { nexusMemberFromSummary } from "@/shared/members/member-server";
import type { NexusMemberRecord } from "@/shared/members/members-content";
import { useNexusReviewSession } from "@/shared/review-session/review-session";

/**
 * User Special Access page on top of the server's account permissions. Each row is one server
 * permission: where it comes from (role, account adjustment) and the final result.
 */

const overrideModes = {
  granted_override: "GRANT",
  revoked_override: "DENY",
} as const;

function overridesFromServer(
  accountId: string,
  permissions: readonly AccountPermissionEntry[],
): NexusUserPermissionOverride[] {
  return permissions.flatMap((permission) =>
    permission.overrideStatus === "inherited"
      ? []
      : [
          {
            accountId,
            mode: overrideModes[permission.overrideStatus],
            permissionId: permission.name,
          },
        ],
  );
}

/** Adjustment as the server understands it: add, restrict or follow the role. */
function storedGrant(permission: AccountPermissionEntry) {
  if (permission.overrideStatus === "granted_override") return true;
  if (permission.overrideStatus === "revoked_override") return false;
  return null;
}

const acceptsEveryPermission = () => true;

type UserAccessDirectory = {
  accounts: NexusAccountDirectoryRecord[];
  members: NexusMemberRecord[];
  modules: NexusPermissionMatrixModule[];
  overrides: NexusUserPermissionOverride[];
  roles: NexusRoleRecord[];
};

function useNexusUserAccessDirectory(
  accountId: string | undefined,
  canReadMembers: boolean,
) {
  const locale = useLocale();
  const text = accessPolicyText(locale);
  const [directory, setDirectory] = useState<UserAccessDirectory>();
  const [state, setState] = useState<"error" | "loading" | "ready">("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [version, setVersion] = useState(0);
  const latestRequest = useRef(0);
  /*
   * Account permissions as last answered by the server; basis for comparison when the next
   * adjustment is saved.
   */
  const storedPermissions = useRef<readonly AccountPermissionEntry[]>([]);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    Promise.all([
      listAllAccounts(),
      canReadMembers
        ? listAllMembers().catch(whenForbidden(undefined))
        : Promise.resolve(undefined),
      listRoles({ limit: 100 }).catch(whenForbidden(undefined)),
    ])
      .then(async ([accounts, members, roleResult]) => {
        const account = accounts.find(
          (candidate) => candidate.publicId === accountId,
        );
        const permissions = account
          ? (await getAccountPermissions(account.publicId)).permissions
          : [];
        if (request !== latestRequest.current) return;
        storedPermissions.current = permissions;
        const accountRoleId = account ? nexusAccountRoleId(account) : undefined;
        const inherited = permissions
          .filter((permission) => permission.isInherited)
          .map((permission) => permission.name);
        setDirectory({
          accounts: accounts.map((candidate) =>
            nexusAccountFromServer(locale, candidate, members !== undefined),
          ),
          members: members
            ? members.map(nexusMemberFromSummary)
            : accounts.flatMap(nexusLinkedMemberFromAccount),
          modules: permissionMatrixModules(locale, permissions),
          overrides: account
            ? overridesFromServer(account.publicId, permissions)
            : [],
          /*
           * Defaults are read from the account's own permission answer, so they stay correct for an
           * account with several roles.
           */
          roles: nexusAccountRoles(
            accountsText(locale),
            accounts,
            roleResult?.data.map((role) =>
              nexusRoleFromServer(locale, role, []),
            ),
            locale,
          ).map((role) =>
            role.id === accountRoleId
              ? { ...role, permissions: inherited }
              : role,
          ),
        });
        setVersion((current) => current + 1);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(
          apiErrorMessage(error, text.aksesKhususAkunBelumDapat, locale),
        );
        setState("error");
      });
  }, [accountId, canReadMembers, text.aksesKhususAkunBelumDapat, locale]);

  useLoadEffect(load);

  /** Sends only the permissions whose adjustment changed. */
  const saveOverrides = useCallback(
    async (
      targetAccountId: string,
      drafts: readonly NexusAccountOverrideDraft[],
    ) => {
      const desired = new Map(
        drafts.map((draft) => [draft.permissionId, draft.mode === "GRANT"]),
      );
      const changes = storedPermissions.current.flatMap((permission) => {
        const isGranted = desired.get(permission.name) ?? null;
        return isGranted === storedGrant(permission)
          ? []
          : [{ isGranted, permissionPublicId: permission.publicId }];
      });
      if (changes.length === 0) return;
      try {
        const stored = await overrideAccountPermissions(
          targetAccountId,
          changes,
        );
        storedPermissions.current = stored.permissions;
      } catch (error) {
        throw new Error(
          apiErrorMessage(error, text.aksesKhususBelumDapatDisimpan, locale),
        );
      }
    },
    [text.aksesKhususBelumDapatDisimpan, locale],
  );

  return {
    directory,
    errorMessage,
    retry: load,
    saveOverrides,
    state,
    version,
  };
}

type NexusUserAccessLiveProps = {
  canReadMembers: boolean;
  capabilities: NexusAdministrationCapabilities;
  initialAccountId?: string;
};

export function NexusUserAccessLive({
  canReadMembers,
  capabilities,
  initialAccountId,
}: NexusUserAccessLiveProps) {
  const text = accessPolicyText(useLocale());
  const { directory, errorMessage, retry, saveOverrides, state, version } =
    useNexusUserAccessDirectory(initialAccountId, canReadMembers);
  const { actor } = useNexusReviewSession();

  if (!directory) {
    return (
      <NexusWorkspacePage
        description={text.sesuaikanHakAksesSatuAkun}
        descriptionId="user-access-loading-description"
        title={text.aksesKhususPengguna}
        titleId="user-access-loading-title"
      >
        {state === "error" ? (
          <NexusWorkspaceState
            actions={
              <NexusWorkspaceButton onClick={retry} type="button">
                {text.cobaLagi}
              </NexusWorkspaceButton>
            }
            description={errorMessage ?? text.aksesKhususAkunBelumDapat}
            eyebrow={text.gagalMemuat}
            title={text.aksesKhususBelumDapatDimuat}
            tone="danger"
          />
        ) : (
          <NexusWorkspaceState
            description={text.akunPeranDanIzinAkun}
            eyebrow={text.memuat}
            title={text.memuatAksesKhusus}
          />
        )}
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusMemberSessionProvider
      initialRecords={directory.members}
      key={version}
    >
      <NexusAccessPolicySessionProvider
        initialOverrides={directory.overrides}
        initialRoles={directory.roles}
        isKnownPermission={acceptsEveryPermission}
      >
        <NexusAccountSessionProvider
          actor={actor}
          initialAccounts={directory.accounts}
        >
          <NexusUserAccess
            capabilities={capabilities}
            initialAccountId={initialAccountId}
            modules={directory.modules}
            onSaveOverrides={saveOverrides}
          />
        </NexusAccountSessionProvider>
      </NexusAccessPolicySessionProvider>
    </NexusMemberSessionProvider>
  );
}
