"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useLocale } from "@/i18n/use-locale";
import { listAllAccounts } from "@/lib/api-accounts";
import { apiErrorMessage, whenForbidden } from "@/lib/api-client";
import { listAllMembers } from "@/lib/api-members";
import { listPermissions } from "@/lib/api-permissions";
import { listRoles } from "@/lib/api-roles";
import { useLoadEffect } from "@/lib/use-load-effect";
import type { NexusRoleRecord } from "@/shared/access-policy/access-policy";
import { NexusAccessPolicySessionProvider } from "@/shared/access-policy/access-policy-session";
import {
  type NexusPermissionMatrixModule,
  nexusRoleFromServer,
  nexusServerRoleGrants,
  nexusSortServerRoles,
  permissionMatrixModules,
} from "@/shared/access-policy/role-server";
import { NexusAccountSessionProvider } from "@/shared/account-session/account-session";
import type { NexusAccountDirectoryRecord } from "@/shared/accounts/account-directory";
import {
  nexusAccountFromServer,
  nexusAccountRemote,
  nexusAccountRoles,
  nexusLinkedMemberFromAccount,
} from "@/shared/accounts/account-server";
import { useNexusAccountSpecialAccess } from "@/shared/accounts/account-special-access";
import { accountsText } from "@/shared/accounts/accounts-text";
import { administrationText } from "@/shared/accounts/administration-text";
import { NexusMemberSessionProvider } from "@/shared/member-session/member-session";
import { nexusMemberFromSummary } from "@/shared/members/member-server";
import type { NexusMemberRecord } from "@/shared/members/members-content";
import { useNexusReviewSession } from "@/shared/review-session/review-session";
import {
  NexusAdministration,
  type NexusAdministrationProps,
} from "./administration";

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
          roles: nexusAccountRoles(
            accountsText(locale),
            accounts,
            catalogue,
            locale,
          ),
        });
        setVersion((current) => current + 1);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(
          apiErrorMessage(error, text.daftarAkunBelumDapatDimuat, locale),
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
