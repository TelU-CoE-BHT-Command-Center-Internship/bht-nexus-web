"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import { useLocale } from "@/i18n/use-locale";
import {
  type NexusRoleRecord,
  nexusAssignableRoles,
} from "@/shared/access-policy/access-policy";
import { useNexusAccessPolicySession } from "@/shared/access-policy/access-policy-session";
import {
  type AccountSessionText,
  accountSessionText,
} from "@/shared/account-session/account-session-text";
import type {
  NexusAccountDirectoryRecord,
  NexusAccountInvitationInput,
  NexusAccountMemberRelationship,
  NexusAccountPersonalProfile,
  NexusAccountStatus,
} from "@/shared/accounts/account-directory";
import { nexusAccountRelationshipMemberId } from "@/shared/accounts/account-directory";

/**
 * Server store of the account directory. Every change is written to it first, then the directory is
 * refilled from the answer, so the page shows what was really stored.
 */
export type NexusAccountRemote = {
  /** Creates an account waiting for activation and returns its ID. */
  createInvitation: (input: NexusAccountInvitationInput) => Promise<string>;
  list: () => Promise<NexusAccountDirectoryRecord[]>;
  updateRelationship: (
    account: NexusAccountDirectoryRecord,
    relationship: NexusAccountMemberRelationship,
  ) => Promise<unknown>;
  updateRole: (
    account: NexusAccountDirectoryRecord,
    roleId: string,
  ) => Promise<unknown>;
  updateStatus: (
    account: NexusAccountDirectoryRecord,
    status: "ACTIVE" | "SUSPENDED",
  ) => Promise<unknown>;
};

type NexusAccountSessionValue = {
  accounts: NexusAccountDirectoryRecord[];
  /** Resending and cancelling an invitation are only available without a server store. */
  canManageInvitations: boolean;
  cancelInvitation: (accountId: string) => void;
  createInvitation: (
    input: NexusAccountInvitationInput,
  ) => Promise<NexusAccountDirectoryRecord>;
  currentAccountId?: string;
  refreshInvitation: (accountId: string) => void;
  restoreAccount: (accountId: string) => Promise<void>;
  suspendAccount: (accountId: string) => Promise<void>;
  updatePersonalProfile: (
    accountId: string,
    personalProfile: NexusAccountPersonalProfile,
  ) => void;
  updateRelationship: (
    accountId: string,
    relationship: NexusAccountMemberRelationship,
  ) => Promise<void>;
  updateRole: (accountId: string, roleId: string) => Promise<void>;
};

const NexusAccountSessionContext =
  createContext<NexusAccountSessionValue | null>(null);

function accountSequence(accounts: readonly NexusAccountDirectoryRecord[]) {
  return accounts.reduce((highest, account) => {
    const match = /^ACC-BHT-(\d+)$/.exec(account.id);
    return Math.max(highest, match ? Number(match[1]) : 0);
  }, 0);
}

function displayNameFromInvitation(
  text: AccountSessionText,
  input: NexusAccountInvitationInput,
) {
  if (input.displayName.trim()) return input.displayName.trim();
  const emailName = input.email.split("@")[0] ?? text.akunUndangan;
  return emailName
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function assertAssignableRole(
  text: AccountSessionText,
  roles: readonly NexusRoleRecord[],
  roleId: string,
) {
  if (!nexusAssignableRoles(roles).some((role) => role.id === roleId)) {
    throw new Error(text.peranYangDipilihTidakLagi);
  }
}

function updateAccountWithStatus(
  accounts: readonly NexusAccountDirectoryRecord[],
  accountId: string,
  expectedStatus: NexusAccountStatus,
  update: (account: NexusAccountDirectoryRecord) => NexusAccountDirectoryRecord,
) {
  return accounts.map((account) =>
    account.id === accountId && account.status === expectedStatus
      ? update(account)
      : account,
  );
}

export function NexusAccountSessionProvider({
  actor,
  children,
  initialAccounts,
  remote,
}: {
  /** Recorded as the actor of changes in this directory. */
  actor?: { id: string; name: string };
  children: ReactNode;
  initialAccounts: NexusAccountDirectoryRecord[];
  remote?: NexusAccountRemote;
}) {
  const locale = useLocale();
  const text = accountSessionText(locale);
  const [accounts, setAccounts] = useState(initialAccounts);
  /* Roles are referenced by ID from one shared access policy, not copied. */
  const { roles } = useNexusAccessPolicySession();
  const sequence = useRef(accountSequence(initialAccounts));
  const currentActorName = actor?.name ?? text.penggunaBhtNexus;
  const currentActorId = actor?.id;

  /**
   * Writes one change, then refills the directory, also when the change fails midway, so the list
   * never shows a state that only exists in the browser.
   */
  const writeToRemote = useCallback(
    async <Result,>(
      store: NexusAccountRemote,
      change: () => Promise<Result>,
    ): Promise<Result> => {
      try {
        return await change();
      } finally {
        await store
          .list()
          .then(setAccounts)
          .catch(() => undefined);
      }
    },
    [],
  );

  const accountById = useCallback(
    (accountId: string) => {
      const account = accounts.find((candidate) => candidate.id === accountId);
      if (!account) throw new Error(text.akunIniSudahTidakTersedia);
      return account;
    },
    [accounts, text.akunIniSudahTidakTersedia],
  );

  const createInvitation = useCallback(
    async (input: NexusAccountInvitationInput) => {
      const normalizedEmail = input.email.trim().toLocaleLowerCase("id-ID");
      if (
        accounts.some(
          (account) =>
            account.email.trim().toLocaleLowerCase("id-ID") === normalizedEmail,
        )
      ) {
        throw new Error(text.emailIniSudahDigunakanOleh);
      }
      assertAssignableRole(text, roles, input.roleId);

      const memberId = nexusAccountRelationshipMemberId(input.relationship);
      if (
        memberId &&
        accounts.some(
          (account) =>
            nexusAccountRelationshipMemberId(account.relationship) === memberId,
        )
      ) {
        throw new Error(text.anggotaIniSudahMempunyaiHubungan);
      }

      if (remote) {
        const accountId = await remote.createInvitation({
          ...input,
          displayName: displayNameFromInvitation(text, input),
          email: normalizedEmail,
        });
        const stored = await remote.list();
        setAccounts(stored);
        const created = stored.find((account) => account.id === accountId);
        if (!created) throw new Error(text.akunUndanganBelumDapatDibaca);
        return created;
      }

      const createdAt = formatAuditTimestamp(new Date(), locale);
      sequence.current += 1;
      const account: NexusAccountDirectoryRecord = {
        createdAt,
        createdBy: currentActorName,
        createdByActorId: currentActorId,
        displayName: displayNameFromInvitation(text, input),
        email: normalizedEmail,
        id: `ACC-BHT-${String(sequence.current).padStart(4, "0")}`,
        invitedAt: createdAt,
        lastInvitationAt: createdAt,
        relationship: { ...input.relationship },
        roleId: input.roleId,
        status: "INVITED",
        updatedAt: createdAt,
      };
      setAccounts((current) => [account, ...current]);
      return account;
    },
    [accounts, currentActorId, currentActorName, remote, roles, text, locale],
  );

  const updateRole = useCallback(
    async (accountId: string, roleId: string) => {
      assertAssignableRole(text, roles, roleId);
      if (remote) {
        const account = accountById(accountId);
        await writeToRemote(remote, () => remote.updateRole(account, roleId));
        return;
      }
      setAccounts((current) =>
        current.map((account) =>
          account.id === accountId
            ? {
                ...account,
                roleId,
                updatedAt: formatAuditTimestamp(new Date(), locale),
              }
            : account,
        ),
      );
    },
    [accountById, locale, remote, roles, writeToRemote, text],
  );

  const updateRelationship = useCallback(
    async (accountId: string, relationship: NexusAccountMemberRelationship) => {
      const memberId = nexusAccountRelationshipMemberId(relationship);
      if (
        memberId &&
        accounts.some(
          (account) =>
            account.id !== accountId &&
            nexusAccountRelationshipMemberId(account.relationship) === memberId,
        )
      ) {
        throw new Error(text.anggotaIniSudahMempunyaiHubungan2);
      }
      if (remote) {
        const account = accountById(accountId);
        await writeToRemote(remote, () =>
          remote.updateRelationship(account, relationship),
        );
        return;
      }
      setAccounts((current) =>
        current.map((account) =>
          account.id === accountId
            ? {
                ...account,
                relationship: { ...relationship },
                updatedAt: formatAuditTimestamp(new Date(), locale),
              }
            : account,
        ),
      );
    },
    [
      accountById,
      accounts,
      remote,
      writeToRemote,
      text.anggotaIniSudahMempunyaiHubungan2,
      locale,
    ],
  );

  const suspendAccount = useCallback(
    async (accountId: string) => {
      if (remote) {
        const account = accountById(accountId);
        await writeToRemote(remote, () =>
          remote.updateStatus(account, "SUSPENDED"),
        );
        return;
      }
      setAccounts((current) =>
        updateAccountWithStatus(current, accountId, "ACTIVE", (account) => ({
          ...account,
          status: "SUSPENDED",
          updatedAt: formatAuditTimestamp(new Date(), locale),
        })),
      );
    },
    [accountById, remote, writeToRemote, locale],
  );

  const restoreAccount = useCallback(
    async (accountId: string) => {
      if (remote) {
        const account = accountById(accountId);
        await writeToRemote(remote, () =>
          remote.updateStatus(account, "ACTIVE"),
        );
        return;
      }
      setAccounts((current) =>
        updateAccountWithStatus(current, accountId, "SUSPENDED", (account) => ({
          ...account,
          status: "ACTIVE",
          updatedAt: formatAuditTimestamp(new Date(), locale),
        })),
      );
    },
    [accountById, remote, writeToRemote, locale],
  );

  const refreshInvitation = useCallback(
    (accountId: string) => {
      const updatedAt = formatAuditTimestamp(new Date(), locale);
      setAccounts((current) =>
        updateAccountWithStatus(current, accountId, "INVITED", (account) => ({
          ...account,
          lastInvitationAt: updatedAt,
          updatedAt,
        })),
      );
    },
    [locale],
  );

  const cancelInvitation = useCallback((accountId: string) => {
    setAccounts((current) =>
      current.filter(
        (account) => account.id !== accountId || account.status !== "INVITED",
      ),
    );
  }, []);

  const updatePersonalProfile = useCallback(
    (accountId: string, personalProfile: NexusAccountPersonalProfile) => {
      setAccounts((current) =>
        current.map((account) =>
          account.id === accountId
            ? {
                ...account,
                personalProfile: { ...personalProfile },
                updatedAt: formatAuditTimestamp(new Date(), locale),
              }
            : account,
        ),
      );
    },
    [locale],
  );

  const value = useMemo(
    () => ({
      accounts,
      canManageInvitations: remote === undefined,
      cancelInvitation,
      createInvitation,
      currentAccountId: currentActorId,
      refreshInvitation,
      restoreAccount,
      suspendAccount,
      updatePersonalProfile,
      updateRelationship,
      updateRole,
    }),
    [
      accounts,
      cancelInvitation,
      createInvitation,
      currentActorId,
      refreshInvitation,
      restoreAccount,
      suspendAccount,
      updatePersonalProfile,
      updateRelationship,
      updateRole,
      remote,
    ],
  );

  return (
    <NexusAccountSessionContext.Provider value={value}>
      {children}
    </NexusAccountSessionContext.Provider>
  );
}

export function useNexusAccountSession() {
  const session = useContext(NexusAccountSessionContext);
  if (!session) {
    throw new Error(
      "useNexusAccountSession must be used inside NexusAccountSessionProvider",
    );
  }
  return session;
}

/** For shared surfaces also used by workspaces without an account directory. */
export function useNexusAccountSessionIfAvailable() {
  return useContext(NexusAccountSessionContext);
}
