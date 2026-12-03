"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import type { NexusRoleRecord } from "@/features/access-policy/access-policy";
import { NexusAccessPolicySessionProvider } from "@/features/access-policy/access-policy-session";
import {
  type NexusPermissionMatrixModule,
  nexusRoleFromServer,
  nexusServerRoleGrants,
  nexusSortServerRoles,
  permissionMatrixModules,
} from "@/features/access-policy/role-server";
import { NexusAccountSessionProvider } from "@/features/account-session/account-session";
import type { NexusAccountDirectoryRecord } from "@/features/accounts/account-directory";
import {
  nexusAccountFromServer,
  nexusAccountRemote,
  nexusAccountRoles,
  nexusLinkedMemberFromAccount,
} from "@/features/accounts/account-server";
import { useNexusAccountSpecialAccess } from "@/features/accounts/account-special-access";
import { accountsText } from "@/features/accounts/accounts-text";
import {
  NexusAdministration,
  type NexusAdministrationProps,
} from "@/features/administration/administration";
import { administrationText } from "@/features/administration/administration-text";
import { NexusMemberSessionProvider } from "@/features/member-session/member-session";
import { nexusMemberFromSummary } from "@/features/members/member-server";
import type { NexusMemberRecord } from "@/features/members/members-content";
import { useNexusReviewSession } from "@/features/review-session/review-session";
import { useLocale } from "@/i18n/use-locale";
import { listAllAccounts } from "@/lib/api-accounts";
import { apiErrorMessage, whenForbidden } from "@/lib/api-client";
import { listAllMembers } from "@/lib/api-members";
import { listPermissions } from "@/lib/api-permissions";
import { listRoles } from "@/lib/api-roles";
import { useLoadEffect } from "@/lib/use-load-effect";

/**
 * Administration page on real accounts. Accounts, roles and member relations are read from the
 * server and fill the page session, so the page looks and behaves the same.
 */

type AccountDirectory = {
  accessModules?: NexusPermissionMatrixModule[];
  accounts: NexusAccountDirectoryRecord[];
  members: NexusMemberRecord[];
  membersKnown: boolean;
  roles: NexusRoleRecord[];
};

function useNexusAccountDirectory(canReadMembers: boolean) {
  const locale = useLocale();
  const text = administrationText(locale);
  const [directory, setDirectory] = useState<AccountDirectory>();
  const [state, setState] = useState<"error" | "loading" | "ready">("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [version, setVersion] = useState(0);
  const latestRequest = useRef(0);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    Promise.all([
      listAllAccounts(),
      listRoles({ limit: 100 }).catch(whenForbidden(undefined)),
      listPermissions({ limit: 100 }).catch(whenForbidden(undefined)),
      canReadMembers
        ? listAllMembers().catch(whenForbidden(undefined))
        : Promise.resolve(undefined),
    ])
      .then(async ([accounts, roleResult, permissionResult, members]) => {
        const catalogue = roleResult
          ? await Promise.all(
              nexusSortServerRoles(roleResult.data).map(async (role) =>
                nexusRoleFromServer(
                  locale,
                  role,
                  await nexusServerRoleGrants(role.publicId).catch(
                    whenForbidden([]),
                  ),
                ),
              ),
            )
          : undefined;
        if (request !== latestRequest.current) return;
        setDirectory({
          accessModules:
            roleResult && permissionResult
              ? permissionMatrixModules(locale, permissionResult.data)
              : undefined,
          accounts: accounts.map((account) =>
            nexusAccountFromServer(locale, account, members !== undefined),
          ),
          members: members
            ? members.map(nexusMemberFromSummary)
            : accounts.flatMap(nexusLinkedMemberFromAccount),
          membersKnown: members !== undefined,
          roles: nexusAccountRoles(accountsText(locale), accounts, catalogue),
        });
        setVersion((current) => current + 1);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(
          apiErrorMessage(error, text.daftarAkunBelumDapatDimuat),
        );
        setState("error");
      });
  }, [canReadMembers, locale, text.daftarAkunBelumDapatDimuat]);

  useLoadEffect(load);

  return { directory, errorMessage, retry: load, state, version };
}

type NexusAdministrationLiveProps = Omit<
  NexusAdministrationProps,
  "accessModules" | "membersReadable" | "specialAccess"
> & {
  canReadMembers: boolean;
};

export function NexusAdministrationLive({
  canReadMembers,
  ...props
}: NexusAdministrationLiveProps) {
  const locale = useLocale();
  const text = administrationText(locale);
  const { directory, errorMessage, retry, state, version } =
    useNexusAccountDirectory(canReadMembers);
  const specialAccess = useNexusAccountSpecialAccess(
    props.capabilities.canManageUserOverrides,
  );
  const { actor } = useNexusReviewSession();
  const membersKnown = directory?.membersKnown ?? false;
  const remote = useMemo(
    () => nexusAccountRemote(locale, membersKnown),
    [membersKnown, locale],
  );

  if (!directory) {
    return (
      <NexusWorkspacePage
        description={props.content.description}
        descriptionId="administration-loading-description"
        title={props.content.title}
        titleId="administration-loading-title"
      >
        {state === "error" ? (
          <NexusWorkspaceState
            actions={
              <NexusWorkspaceButton onClick={retry} type="button">
                {text.cobaLagi}
              </NexusWorkspaceButton>
            }
            description={errorMessage ?? text.daftarAkunBelumDapatDimuat}
            eyebrow={text.gagalMemuat}
            title={text.daftarAkunBelumDapatDimuat2}
            tone="danger"
          />
        ) : (
          <NexusWorkspaceState
            description={text.akunPeranDanHubunganAnggota}
            eyebrow={text.memuat}
            title={text.memuatDaftarAkun}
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
        initialOverrides={[]}
        initialRoles={directory.roles}
      >
        <NexusAccountSessionProvider
          actor={actor}
          initialAccounts={directory.accounts}
          remote={remote}
        >
          <NexusAdministration
            {...props}
            accessModules={directory.accessModules ?? []}
            membersReadable={directory.membersKnown}
            specialAccess={specialAccess}
          />
        </NexusAccountSessionProvider>
      </NexusAccessPolicySessionProvider>
    </NexusMemberSessionProvider>
  );
}
