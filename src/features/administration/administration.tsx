"use client";

import {
  ADMINISTRATION_PAGE_SIZE,
  ANNOUNCEMENT_VISIBLE_MS,
} from "@configs/limits";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  type NexusAdministrationCapabilities,
  nexusCanOpenRoleManagement,
} from "@/components/shell/workspace-access";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceToolbar,
} from "@/components/workspace/workspace-controls";
import {
  NexusWorkspaceButton,
  NexusWorkspaceEmptyState,
  NexusWorkspaceLinkButton,
  NexusWorkspaceResultMeta,
} from "@/components/workspace/workspace-elements";
import {
  displayRecordId,
  normalizeWorkspaceSearch,
  personInitials,
} from "@/components/workspace/workspace-format";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceCatalog,
  NexusWorkspaceMobileAction,
  NexusWorkspaceMobileCard,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableAction,
  NexusWorkspaceTableBadge,
} from "@/components/workspace/workspace-records";
import {
  type NexusSelectConfig,
  type NexusSelectOption,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { NexusWorkspaceTableSection } from "@/components/workspace/workspace-table";
import { fill } from "@/i18n/fill";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import {
  type NexusAccessSummaryModule,
  nexusAccessModules,
  nexusAccountOverrides,
  nexusAssignableRoles,
  nexusRoleHealth,
  resolveNexusRole,
} from "@/shared/access-policy/access-policy";
import { useNexusAccessPolicySession } from "@/shared/access-policy/access-policy-session";
import { useNexusAccountSession } from "@/shared/account-session/account-session";
import type {
  NexusAccountInvitationInput,
  NexusAccountMemberRelationship,
} from "@/shared/accounts/account-directory";
import { accountsText } from "@/shared/accounts/accounts-text";
import type {
  NexusAccountSpecialAccess,
  NexusAccountSpecialAccessReader,
  NexusAdministrationAccount,
  NexusAdministrationContent,
} from "@/shared/accounts/administration-content";
import { NexusAdministrationIcon } from "@/shared/accounts/administration-icons";
import {
  administrationRelationshipLabel,
  type NexusResolvedAdministrationRelationship,
  resolveAdministrationRelationship,
} from "@/shared/accounts/administration-relationship";
import {
  type AdministrationText,
  administrationText,
} from "@/shared/accounts/administration-text";
import { useNexusProfileDirectory } from "@/shared/accounts/current-profile";
import type { NexusProfileView } from "@/shared/accounts/profile-model";
import { useNexusMemberSession } from "@/shared/member-session/member-session";
import styles from "./administration.module.css";

const NexusAdministrationAccessDrawer = dynamic(() =>
  import("./administration-access-drawer").then(
    (module) => module.NexusAdministrationAccessDrawer,
  ),
);

const NexusAdministrationDetail = dynamic(() =>
  import("./administration-detail").then(
    (module) => module.NexusAdministrationDetail,
  ),
);

const NexusAdministrationInviteDrawer = dynamic(() =>
  import("./administration-invite-drawer").then(
    (module) => module.NexusAdministrationInviteDrawer,
  ),
);

const NexusAdministrationRelationshipDrawer = dynamic(() =>
  import("./administration-relationship-drawer").then(
    (module) => module.NexusAdministrationRelationshipDrawer,
  ),
);

export type NexusAdministrationProps = {
  /**
   * Module catalogue for the role coverage summary. An empty list means it is unreadable, so the
   * summary is not shown.
   */
  accessModules?: readonly NexusAccessSummaryModule[];
  canOpenMembers?: boolean;
  canOpenAudit?: boolean;
  capabilities: NexusAdministrationCapabilities;
  content: NexusAdministrationContent;
  hasInitialAccountContext: boolean;
  hasInitialInviteMemberContext: boolean;
  initialAccountId?: string;
  initialInviteMemberId?: string;
  /**
   * Without a readable Members directory the linkable members are unknown, so linking is explained
   * instead of offered with an empty list.
   */
  membersReadable?: boolean;
  specialAccess?: NexusAccountSpecialAccessReader;
};

type FilterId = "member" | "role" | "status";

/** Special access counts already read; otherwise treated as absent. */
function knownSpecialAccessCount(count: NexusAccountSpecialAccess) {
  return typeof count === "number" ? count : 0;
}

type PendingAccountAction = {
  accountId: string;
  kind: "cancel-invitation" | "suspend";
};

const columns = (
  text: AdministrationText,
): readonly NexusWorkspaceRecordColumn[] => [
  { id: "primary", label: text.pengguna, primary: true },
  { id: "member", label: text.hubunganAnggota },
  { id: "role", label: text.peran },
  { id: "status", label: text.status },
  { id: "action", label: text.aksi },
];

const statusConfig = (text: AdministrationText): NexusSelectConfig => ({
  defaultValue: "all",
  id: "status",
  label: text.filterStatusAkun,
  options: [
    { label: text.semuaStatus, value: "all" },
    { label: text.aktif, tone: "completed", value: "ACTIVE" },
    { label: text.menungguAktivasi, tone: "waiting", value: "INVITED" },
    { label: text.ditangguhkan, tone: "needs-fix", value: "SUSPENDED" },
  ],
});

const memberConfig = (text: AdministrationText): NexusSelectConfig => ({
  defaultValue: "all",
  id: "member",
  label: text.filterHubunganAnggota,
  options: [
    { label: text.semuaHubungan, value: "all" },
    { label: text.terhubungKeAnggota, tone: "completed", value: "LINKED" },
    { label: text.akunNonAnggota, tone: "neutral", value: "NON_MEMBER" },
    { label: text.belumDihubungkan, tone: "waiting", value: "UNLINKED" },
    { label: text.perluDiperiksa, tone: "needs-fix", value: "CONFLICT" },
  ],
});

function accountStatusTone(status: NexusAdministrationAccount["status"]) {
  if (status === "ACTIVE") return "success";
  if (status === "INVITED") return "waiting";
  return "danger";
}

function accountMatchesQuery(
  text: AdministrationText,
  account: NexusAdministrationAccount,
  relationship: NexusResolvedAdministrationRelationship,
  profile: NexusProfileView | undefined,
  query: string,
) {
  const member =
    relationship.kind === "LINKED" || relationship.kind === "CONFLICT"
      ? relationship.member
      : undefined;
  return normalizeWorkspaceSearch(
    [
      account.displayName,
      profile?.displayName,
      profile?.fullName,
      profile?.preferredName,
      account.email,
      account.id,
      administrationRelationshipLabel(text, relationship),
      member?.id,
      member?.name,
      member?.assignment,
    ]
      .filter(Boolean)
      .join(" "),
  ).includes(normalizeWorkspaceSearch(query));
}

function AccountRelationshipCell({
  relationship,
}: {
  relationship: NexusResolvedAdministrationRelationship;
}) {
  const locale = useLocale();
  const text = administrationText(locale);
  if (relationship.kind === "LINKED") {
    return (
      <span className={styles.memberCell} data-relationship="LINKED">
        <strong>{relationship.member.name}</strong>
        <small>
          {[
            displayRecordId(relationship.member.id),
            relationship.member.assignment,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </span>
    );
  }

  const copy = {
    CONFLICT: [text.perluDiperiksa, text.hubunganAkunTidakKonsisten],
    NON_MEMBER: [text.akunNonAnggota, text.tidakMemerlukanProfilAnggota],
    UNLINKED: [text.belumDihubungkan, text.hubunganBelumDitentukan],
  }[relationship.kind];

  return (
    <span className={styles.memberCell} data-relationship={relationship.kind}>
      <strong>{copy[0]}</strong>
      <small>{copy[1]}</small>
    </span>
  );
}

export function NexusAdministration({
  accessModules,
  canOpenAudit = false,
  canOpenMembers = true,
  capabilities,
  content,
  hasInitialAccountContext,
  hasInitialInviteMemberContext,
  initialAccountId,
  initialInviteMemberId,
  membersReadable = true,
  specialAccess,
}: NexusAdministrationProps) {
  const locale = useLocale();
  const text = administrationText(locale);
  const accessModuleList = accessModules ?? nexusAccessModules(locale);
  const router = useRouter();
  const {
    accounts,
    canManageInvitations,
    cancelInvitation: cancelAccountInvitation,
    currentAccountId,
    createInvitation: createAccountInvitation,
    refreshInvitation: refreshAccountInvitation,
    restoreAccount: restoreSessionAccount,
    suspendAccount: suspendSessionAccount,
    updateRelationship: setAccountRelationship,
    updateRole: setAccountRole,
  } = useNexusAccountSession();
  const { overrides, roles } = useNexusAccessPolicySession();
  const profilesByAccountId = useNexusProfileDirectory();
  const canOpenRoleManagement = nexusCanOpenRoleManagement(capabilities);
  const assignableRoles = useMemo(() => nexusAssignableRoles(roles), [roles]);
  const { records: memberRecords } = useNexusMemberSession();
  const memberDirectory = useMemo(
    () =>
      memberRecords.map((member) => ({
        assignment: member.coeAssignment,
        id: member.id,
        name: member.name,
      })),
    [memberRecords],
  );
  const initialAccountExists = accounts.some(
    (account) => account.id === initialAccountId,
  );
  const accountClaimingInitialMember = accounts.find(
    (account) =>
      (account.relationship.kind === "LINKED" ||
        account.relationship.kind === "CONFLICT") &&
      account.relationship.memberId === initialInviteMemberId,
  );
  const initialInviteMemberExists = memberDirectory.some(
    (member) => member.id === initialInviteMemberId,
  );
  const invalidAccountContext =
    hasInitialAccountContext && !initialAccountExists;
  const invalidInviteMemberContext =
    !hasInitialAccountContext &&
    hasInitialInviteMemberContext &&
    !initialInviteMemberExists;
  const invalidContextKey = invalidAccountContext
    ? `account:${initialAccountId ?? ""}`
    : invalidInviteMemberContext
      ? `invite-member:${initialInviteMemberId ?? ""}`
      : "";
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [filters, setFilters] = useState<Record<FilterId, string>>({
    member: "all",
    role: "all",
    status: "all",
  });
  const [openFilterId, setOpenFilterId] = useState<FilterId | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    initialAccountExists
      ? (initialAccountId ?? null)
      : !hasInitialAccountContext && initialInviteMemberExists
        ? (accountClaimingInitialMember?.id ?? null)
        : null,
  );
  const [inviteOpen, setInviteOpen] = useState(
    !hasInitialAccountContext &&
      initialInviteMemberExists &&
      !accountClaimingInitialMember,
  );
  const [inviteMemberId, setInviteMemberId] = useState(
    !hasInitialAccountContext &&
      initialInviteMemberExists &&
      !accountClaimingInitialMember
      ? initialInviteMemberId
      : undefined,
  );
  const [accessEditorAccountId, setAccessEditorAccountId] = useState<
    string | null
  >(null);
  const [relationshipEditorAccountId, setRelationshipEditorAccountId] =
    useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [pendingAccountAction, setPendingAccountAction] =
    useState<PendingAccountAction | null>(null);
  const [accountActionError, setAccountActionError] = useState<{
    accountId: string;
    message: string;
  } | null>(null);
  const [savingAccountId, setSavingAccountId] = useState<string | null>(null);
  const [dismissedInvalidContextKey, setDismissedInvalidContextKey] =
    useState("");

  useEffect(() => {
    if (!announcement) return;

    const timeoutId = window.setTimeout(
      () => setAnnouncement(""),
      ANNOUNCEMENT_VISIBLE_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [announcement]);

  const requestSpecialAccess = specialAccess?.request;
  useEffect(() => {
    if (selectedAccountId) requestSpecialAccess?.(selectedAccountId);
  }, [requestSpecialAccess, selectedAccountId]);

  const roleConfig = useMemo<NexusSelectConfig>(() => {
    const options: [NexusSelectOption, ...NexusSelectOption[]] = [
      { label: text.semuaPeran, value: "all" },
      ...roles.map((role) => ({
        label: role.label,
        value: role.id,
      })),
      { label: text.belumDitetapkan, tone: "neutral", value: "unassigned" },
      {
        label: text.peranPerluDitinjau,
        tone: "needs-fix",
        value: "unknown",
      },
    ];
    return {
      defaultValue: "all",
      id: "role",
      label: text.filterPeran,
      options,
    };
  }, [
    roles,
    text.belumDitetapkan,
    text.filterPeran,
    text.peranPerluDitinjau,
    text.semuaPeran,
  ]);

  const rolesByAccountId = useMemo(
    () =>
      new Map(
        accounts.map((account) => [
          account.id,
          resolveNexusRole(account.roleId, roles),
        ]),
      ),
    [accounts, roles],
  );

  const relationshipsByAccountId = useMemo(
    () =>
      new Map(
        accounts.map((account) => [
          account.id,
          resolveAdministrationRelationship(account, memberDirectory, accounts),
        ]),
      ),
    [accounts, memberDirectory],
  );

  const filteredAccounts = useMemo(
    () =>
      accounts.filter((account) => {
        const relationship = relationshipsByAccountId.get(account.id);
        const role = rolesByAccountId.get(account.id);
        if (!relationship || !role) return false;
        const matchesStatus =
          filters.status === "all" || account.status === filters.status;
        const matchesRole =
          filters.role === "all" ||
          (filters.role === "unassigned"
            ? role.kind === "UNASSIGNED"
            : filters.role === "unknown"
              ? role.kind === "UNKNOWN"
              : role.kind === "KNOWN" && role.role.id === filters.role);
        const matchesMember =
          filters.member === "all" || relationship.kind === filters.member;
        return (
          matchesStatus &&
          matchesRole &&
          matchesMember &&
          accountMatchesQuery(
            text,
            account,
            relationship,
            profilesByAccountId.get(account.id),
            deferredQuery,
          )
        );
      }),
    [
      accounts,
      deferredQuery,
      filters,
      profilesByAccountId,
      relationshipsByAccountId,
      rolesByAccountId,
      text,
    ],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAccounts.length / ADMINISTRATION_PAGE_SIZE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const visibleAccounts = filteredAccounts.slice(
    (safePage - 1) * ADMINISTRATION_PAGE_SIZE,
    safePage * ADMINISTRATION_PAGE_SIZE,
  );
  const selectedAccount = accounts.find(
    (account) => account.id === selectedAccountId,
  );
  const selectedProfile = selectedAccount
    ? profilesByAccountId.get(selectedAccount.id)
    : undefined;
  const accessEditorAccount = accounts.find(
    (account) => account.id === accessEditorAccountId,
  );
  const relationshipEditorAccount = accounts.find(
    (account) => account.id === relationshipEditorAccountId,
  );
  const pendingActionAccount = accounts.find(
    (account) => account.id === pendingAccountAction?.accountId,
  );
  const hasActiveFilters =
    Boolean(query) || Object.values(filters).some((value) => value !== "all");
  const availableMembers = memberDirectory.filter(
    (member) =>
      !accounts.some(
        (account) =>
          (account.relationship.kind === "LINKED" ||
            account.relationship.kind === "CONFLICT") &&
          account.relationship.memberId === member.id,
      ),
  );
  const relationshipEditorResolved = relationshipEditorAccount
    ? relationshipsByAccountId.get(relationshipEditorAccount.id)
    : undefined;
  const relationshipEditorMembers = relationshipEditorAccount
    ? memberDirectory.filter((member) => {
        const isCurrentResolvedMember =
          relationshipEditorResolved?.kind === "LINKED" &&
          relationshipEditorResolved.member.id === member.id;
        return (
          isCurrentResolvedMember ||
          !accounts.some(
            (account) =>
              account.id !== relationshipEditorAccount.id &&
              (account.relationship.kind === "LINKED" ||
                account.relationship.kind === "CONFLICT") &&
              account.relationship.memberId === member.id,
          )
        );
      })
    : [];

  if (
    dismissedInvalidContextKey !== invalidContextKey &&
    (invalidAccountContext || invalidInviteMemberContext)
  ) {
    const accountWasRequested = invalidAccountContext;
    return (
      <NexusWorkspacePage
        description={content.description}
        descriptionId="administration-invalid-context-description"
        title={content.title}
        titleId="administration-invalid-context-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceButton
              onClick={() => {
                setDismissedInvalidContextKey(invalidContextKey);
                router.replace(workspaceHref(locale, "administration"), {
                  scroll: false,
                });
              }}
              type="button"
            >
              {text.kembaliKeDaftarAkun}
            </NexusWorkspaceButton>
          }
          description={
            accountWasRequested
              ? text.akunPadaTautanIniSudah
              : text.profilAnggotaPadaTautanIni
          }
          eyebrow={text.konteksTautanTidakTersedia}
          title={
            accountWasRequested
              ? text.akunTidakDitemukan
              : text.anggotaUntukUndanganTidakDitemukan
          }
          tone="danger"
        />
      </NexusWorkspacePage>
    );
  }

  function resetFilters() {
    setQuery("");
    setFilters({ member: "all", role: "all", status: "all" });
    setCurrentPage(1);
    setOpenFilterId(null);
  }

  async function createInvitation(input: NexusAccountInvitationInput) {
    const account = await createAccountInvitation(input);
    setAnnouncement(
      fill(text.undanganAkunUntukEmailBerhasil, { email: input.email }),
    );
    resetFilters();
    return account.id;
  }

  /** Saves a status change of one account; a rejection is shown on that account's detail. */
  async function changeAccountStatus(
    account: NexusAdministrationAccount,
    change: (accountId: string) => Promise<void>,
    doneMessage: string,
    failureMessage: string,
  ) {
    setAccountActionError(null);
    setSavingAccountId(account.id);
    try {
      await change(account.id);
      setAnnouncement(doneMessage);
    } catch (caughtError) {
      setAccountActionError({
        accountId: account.id,
        message:
          caughtError instanceof Error ? caughtError.message : failureMessage,
      });
    } finally {
      setSavingAccountId(null);
    }
  }

  function suspendAccount(account: NexusAdministrationAccount) {
    void changeAccountStatus(
      account,
      suspendSessionAccount,
      fill(text.aksesValueDitangguhkan, {
        value:
          profilesByAccountId.get(account.id)?.displayName ??
          account.displayName,
      }),
      text.aksesAkunBelumDapatDitangguhkan,
    );
  }

  function restoreAccount(account: NexusAdministrationAccount) {
    void changeAccountStatus(
      account,
      restoreSessionAccount,
      fill(text.aksesValueDipulihkan, {
        value:
          profilesByAccountId.get(account.id)?.displayName ??
          account.displayName,
      }),
      text.aksesAkunBelumDapatDipulihkan,
    );
  }

  function refreshInvitation(account: NexusAdministrationAccount) {
    refreshAccountInvitation(account.id);
    setAnnouncement(
      fill(text.undanganUntukEmailDiperbarui, { email: account.email }),
    );
  }

  function cancelInvitation(account: NexusAdministrationAccount) {
    cancelAccountInvitation(account.id);
    setSelectedAccountId(null);
    if (hasInitialAccountContext && account.id === initialAccountId) {
      // Mark the `?account=` link context as done and clear the stale parameter, so a successful
      // action is not read as a broken link on the next render.
      setDismissedInvalidContextKey(`account:${account.id}`);
      router.replace(workspaceHref(locale, "administration"), {
        scroll: false,
      });
    }
    setAnnouncement(
      fill(text.undanganUntukEmailDibatalkanTidak, { email: account.email }),
    );
  }

  const rows = visibleAccounts.map((account) => {
    const profile = profilesByAccountId.get(account.id);
    const personName = profile?.displayName ?? account.displayName;
    const role = rolesByAccountId.get(account.id) ?? {
      kind: "UNASSIGNED" as const,
    };
    const relationship = relationshipsByAccountId.get(account.id) ?? {
      kind: "CONFLICT" as const,
    };
    const roleHealth = nexusRoleHealth(locale, role);
    const openDetail = () => setSelectedAccountId(account.id);
    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={fill(text.bukaDetailAkunPersonname, { personName })}
            onClick={openDetail}
          >
            {text.detail}
          </NexusWorkspaceTableAction>
        ),
        member: <AccountRelationshipCell relationship={relationship} />,
        primary: (
          <button
            className={styles.accountCell}
            onClick={openDetail}
            type="button"
          >
            <span aria-hidden="true">
              {profile?.initials ?? personInitials(personName)}
            </span>
            <span>
              <strong>{personName}</strong>
              <small>{account.email}</small>
            </span>
          </button>
        ),
        role: (
          <span className={styles.roleCell}>
            <NexusWorkspaceTableBadge tone={roleHealth.tone}>
              {roleHealth.label}
            </NexusWorkspaceTableBadge>
            {roleHealth.note ? <small>{roleHealth.note}</small> : null}
          </span>
        ),
        status: (
          <NexusWorkspaceTableBadge tone={accountStatusTone(account.status)}>
            {accountsText(locale).statusLabels[account.status]}
          </NexusWorkspaceTableBadge>
        ),
      },
      id: account.id,
      mobile: (
        <NexusWorkspaceMobileCard
          action={
            <NexusWorkspaceMobileAction
              label={fill(text.bukaDetailAkunPersonname, { personName })}
              onClick={openDetail}
            >
              {text.lihatDetail}
            </NexusWorkspaceMobileAction>
          }
          eyebrow={
            <>
              <span className={styles.mobileAccountId}>
                {displayRecordId(account.id)}
              </span>
              <NexusWorkspaceTableBadge
                tone={accountStatusTone(account.status)}
              >
                {accountsText(locale).statusLabels[account.status]}
              </NexusWorkspaceTableBadge>
            </>
          }
          meta={
            <dl>
              <div>
                <dt>{text.email}</dt>
                <dd>{account.email}</dd>
              </div>
              <div>
                <dt>{text.anggota}</dt>
                <dd>
                  {relationship.kind === "LINKED"
                    ? relationship.member.name
                    : administrationRelationshipLabel(text, relationship)}
                </dd>
              </div>
              <div>
                <dt>{text.peran}</dt>
                <dd>
                  {roleHealth.note
                    ? `${roleHealth.label} · ${roleHealth.note}`
                    : roleHealth.label}
                </dd>
              </div>
            </dl>
          }
          title={personName}
        />
      ),
    };
  });

  return (
    <NexusWorkspacePage
      actions={
        canOpenAudit ||
        canOpenRoleManagement ||
        capabilities.canInviteAccount ? (
          <div className={styles.headerActions}>
            {canOpenAudit ? (
              <NexusWorkspaceLinkButton
                href={workspaceHref(locale, "administration/denials")}
              >
                {text.penolakanAkses}
              </NexusWorkspaceLinkButton>
            ) : null}
            {canOpenRoleManagement ? (
              <NexusWorkspaceLinkButton
                href={workspaceHref(locale, "administration/roles")}
              >
                {text.peranAmpHakAkses}
              </NexusWorkspaceLinkButton>
            ) : null}
            {capabilities.canInviteAccount ? (
              <NexusWorkspaceButton
                className={styles.inviteButton}
                onClick={() => {
                  setInviteMemberId(undefined);
                  setInviteOpen(true);
                }}
                tone="primary"
                type="button"
              >
                <NexusAdministrationIcon name="plus" />
                {text.undangAkun}
              </NexusWorkspaceButton>
            ) : null}
          </div>
        ) : null
      }
      description={content.description}
      descriptionId="administration-description"
      title={content.title}
      titleId="administration-title"
    >
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <NexusAdministrationIcon name="account" />,
            id: "total-accounts",
            label: text.totalAkun,
            tone: "completed",
            unit: text.akunTerdaftar,
            value: accounts.length,
          },
          {
            icon: <NexusAdministrationIcon name="active" />,
            id: "active-accounts",
            label: text.aktif,
            tone: "completed",
            unit: text.akunBerstatusAktif,
            value: accounts.filter((account) => account.status === "ACTIVE")
              .length,
          },
          {
            icon: <NexusAdministrationIcon name="clock" />,
            id: "invited-accounts",
            label: text.menungguAktivasi,
            tone: "waiting",
            unit: text.akunBelumDiaktifkan,
            value: accounts.filter((account) => account.status === "INVITED")
              .length,
          },
        ]}
      />

      <NexusWorkspaceCatalog className={styles.catalog}>
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label={text.cariAkunBerdasarkanNamaAtau}
            name="administration-search"
            onValueChange={(value) => {
              setQuery(value);
              setCurrentPage(1);
            }}
            placeholder={text.cariNamaAtauEmail}
            value={query}
          />
          {[statusConfig(text), roleConfig, memberConfig(text)].map(
            (config) => (
              <NexusWorkspaceSelect
                config={config}
                isOpen={openFilterId === config.id}
                key={config.id}
                name={`administration-${config.id}`}
                onOpenChange={(isOpen) =>
                  setOpenFilterId(isOpen ? (config.id as FilterId) : null)
                }
                onValueChange={(value) => {
                  setFilters((current) => ({
                    ...current,
                    [config.id as FilterId]: value,
                  }));
                  setCurrentPage(1);
                }}
                placement="top-on-narrow"
                value={filters[config.id as FilterId]}
              />
            ),
          )}
        </NexusWorkspaceToolbar>

        <NexusWorkspaceResultMeta
          locale={locale}
          isUpdating={deferredQuery !== query}
          onResetFilters={hasActiveFilters ? resetFilters : undefined}
          resultLabel={fill(text.lengthAkunDitemukan, {
            length: filteredAccounts.length,
          })}
          updatingLabel={text.memperbaruiHasilPencarian}
        />

        <NexusWorkspaceTableSection
          guidance={text.pilihDetailUntukMeninjauHubungan}
          summary={fill(text.lengthDariLength2AkunSesuai, {
            length: filteredAccounts.length,
            length2: accounts.length,
          })}
          title={text.akunAkses2}
          titleId="administration-account-list-title"
        >
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={text.daftarAkunBhtNexusBeserta}
            columns={columns(text)}
            empty={
              accounts.length === 0 ? (
                <div className={styles.emptyAccounts}>
                  <span aria-hidden="true">
                    <NexusAdministrationIcon name="account" />
                  </span>
                  <strong>{text.belumAdaAkun}</strong>
                  <p>{text.undangAkunPertamaUntukMulai}</p>
                  {capabilities.canInviteAccount ? (
                    <NexusWorkspaceButton
                      onClick={() => {
                        setInviteMemberId(undefined);
                        setInviteOpen(true);
                      }}
                      tone="primary"
                      type="button"
                    >
                      {text.undangAkunPertama}
                    </NexusWorkspaceButton>
                  ) : null}
                </div>
              ) : (
                <NexusWorkspaceEmptyState
                  locale={locale}
                  description={text.ubahKataKunciAtauFilter}
                  onResetFilters={resetFilters}
                  title={text.tidakAdaAkunYangCocok}
                />
              )
            }
            isLoading={deferredQuery !== query}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filteredAccounts.length}
                navigationLabel={text.navigasiHalamanAkun}
                nextPageLabel={text.halamanAkunBerikutnya}
                onPageChange={setCurrentPage}
                pageLabel={text.halaman}
                pageSizeValue={String(ADMINISTRATION_PAGE_SIZE)}
                previousPageLabel={text.halamanAkunSebelumnya}
                rangePrefix={text.showing}
                totalUnit={text.akun}
              />
            }
            rows={rows}
          />
        </NexusWorkspaceTableSection>
      </NexusWorkspaceCatalog>

      {selectedAccount && selectedProfile ? (
        <NexusAdministrationDetail
          accessModules={accessModuleList}
          account={selectedAccount}
          actionError={
            accountActionError?.accountId === selectedAccount.id
              ? accountActionError.message
              : undefined
          }
          canOpenMembers={canOpenMembers}
          capabilities={capabilities}
          invitationActionsAvailable={canManageInvitations}
          isActionPending={savingAccountId === selectedAccount.id}
          isOwnAccount={selectedAccount.id === currentAccountId}
          onCancelInvitation={() =>
            setPendingAccountAction({
              accountId: selectedAccount.id,
              kind: "cancel-invitation",
            })
          }
          onClose={() => setSelectedAccountId(null)}
          onEditAccess={() => {
            setSelectedAccountId(null);
            setAccessEditorAccountId(selectedAccount.id);
          }}
          onEditRelationship={() => {
            setSelectedAccountId(null);
            setRelationshipEditorAccountId(selectedAccount.id);
          }}
          onManageSpecialAccess={() =>
            router.push(
              `${workspaceHref(locale, "administration/access")}?account=${encodeURIComponent(selectedAccount.id)}`,
            )
          }
          onRefreshInvitation={() => refreshInvitation(selectedAccount)}
          onRestore={() => restoreAccount(selectedAccount)}
          onSuspend={() =>
            setPendingAccountAction({
              accountId: selectedAccount.id,
              kind: "suspend",
            })
          }
          profile={selectedProfile}
          relationship={
            relationshipsByAccountId.get(selectedAccount.id) ?? {
              kind: "CONFLICT",
            }
          }
          role={
            rolesByAccountId.get(selectedAccount.id) ?? {
              kind: "UNASSIGNED",
            }
          }
          specialAccessCount={
            specialAccess
              ? specialAccess.countFor(selectedAccount.id)
              : nexusAccountOverrides(overrides, selectedAccount.id).length
          }
        />
      ) : null}

      {inviteOpen ? (
        <NexusAdministrationInviteDrawer
          accessModules={accessModuleList}
          accountEmails={accounts.map((account) => account.email)}
          availableMembers={availableMembers}
          initialMemberId={inviteMemberId}
          membersReadable={membersReadable}
          onClose={() => setInviteOpen(false)}
          onInvite={createInvitation}
          onViewAccount={(accountId) => {
            setInviteOpen(false);
            setSelectedAccountId(accountId);
          }}
          roles={assignableRoles}
        />
      ) : null}

      {accessEditorAccount ? (
        <NexusAdministrationAccessDrawer
          accessModules={accessModuleList}
          account={accessEditorAccount}
          allRoles={roles}
          personName={
            profilesByAccountId.get(accessEditorAccount.id)?.displayName ??
            accessEditorAccount.displayName
          }
          onClose={() => setAccessEditorAccountId(null)}
          onSave={async (roleId) => {
            await setAccountRole(accessEditorAccount.id, roleId);
            setAccessEditorAccountId(null);
            setSelectedAccountId(accessEditorAccount.id);
            setAnnouncement(
              fill(text.peranValueDiperbarui, {
                value:
                  profilesByAccountId.get(accessEditorAccount.id)
                    ?.displayName ?? accessEditorAccount.displayName,
              }),
            );
          }}
          roles={assignableRoles}
          specialAccessCount={
            specialAccess
              ? knownSpecialAccessCount(
                  specialAccess.countFor(accessEditorAccount.id),
                )
              : nexusAccountOverrides(overrides, accessEditorAccount.id).length
          }
        />
      ) : null}

      {relationshipEditorAccount && relationshipEditorResolved ? (
        <NexusAdministrationRelationshipDrawer
          availableMembers={relationshipEditorMembers}
          membersReadable={membersReadable}
          personName={
            profilesByAccountId.get(relationshipEditorAccount.id)
              ?.displayName ?? relationshipEditorAccount.displayName
          }
          onClose={() => setRelationshipEditorAccountId(null)}
          onSave={async (relationship: NexusAccountMemberRelationship) => {
            await setAccountRelationship(
              relationshipEditorAccount.id,
              relationship,
            );
            setRelationshipEditorAccountId(null);
            setSelectedAccountId(relationshipEditorAccount.id);
            setAnnouncement(
              fill(text.hubunganAnggotaValueDiperbarui, {
                value:
                  profilesByAccountId.get(relationshipEditorAccount.id)
                    ?.displayName ?? relationshipEditorAccount.displayName,
              }),
            );
          }}
          relationship={relationshipEditorResolved}
        />
      ) : null}

      {pendingAccountAction && pendingActionAccount ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.kembali}
          confirmLabel={
            pendingAccountAction.kind === "suspend"
              ? text.tangguhkanAkses
              : text.batalkanUndangan
          }
          description={
            pendingAccountAction.kind === "suspend"
              ? fill(text.valueTidakDapatMasukSampai, {
                  value:
                    profilesByAccountId.get(pendingActionAccount.id)
                      ?.displayName ?? pendingActionAccount.displayName,
                })
              : fill(text.undanganUntukEmailAkanDibatalkan, {
                  email: pendingActionAccount.email,
                })
          }
          onCancel={() => setPendingAccountAction(null)}
          onConfirm={() => {
            if (pendingAccountAction.kind === "suspend") {
              suspendAccount(pendingActionAccount);
            } else {
              cancelInvitation(pendingActionAccount);
            }
            setPendingAccountAction(null);
          }}
          title={
            pendingAccountAction.kind === "suspend"
              ? text.tangguhkanAksesAkun
              : text.batalkanUndanganAkun
          }
          tone="danger"
        />
      ) : null}

      <output aria-live="polite" className={styles.announcement}>
        {announcement}
      </output>
    </NexusWorkspacePage>
  );
}
