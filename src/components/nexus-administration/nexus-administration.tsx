"use client";

import { ADMINISTRATION_PAGE_SIZE } from "@configs/limits";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  type NexusAccessSummaryModule,
  nexusAccessModules,
  nexusAccountOverrides,
  nexusAssignableRoles,
  nexusRoleHealth,
  resolveNexusRole,
} from "@/components/nexus-access-policy/nexus-access-policy";
import { useNexusAccessPolicySession } from "@/components/nexus-access-policy/nexus-access-policy-session";
import { useNexusAccountSession } from "@/components/nexus-account-session/nexus-account-session";
import type {
  NexusAccountInvitationInput,
  NexusAccountMemberRelationship,
} from "@/components/nexus-accounts/nexus-account-directory";
import styles from "@/components/nexus-administration/nexus-administration.module.css";
import {
  accountStatusLabels,
  type NexusAccountSpecialAccess,
  type NexusAccountSpecialAccessReader,
  type NexusAdministrationAccount,
  type NexusAdministrationContent,
} from "@/components/nexus-administration/nexus-administration-content";
import { NexusAdministrationIcon } from "@/components/nexus-administration/nexus-administration-icons";
import {
  administrationRelationshipLabel,
  type NexusResolvedAdministrationRelationship,
  resolveAdministrationRelationship,
} from "@/components/nexus-administration/nexus-administration-relationship";
import {
  type NexusAdministrationCapabilities,
  nexusCanOpenRoleManagement,
} from "@/components/nexus-dashboard-shell/nexus-workspace-access";
import { useNexusMemberSession } from "@/components/nexus-member-session/nexus-member-session";
import { useNexusProfileDirectory } from "@/components/nexus-profile/nexus-current-profile";
import type { NexusProfileView } from "@/components/nexus-profile/nexus-profile-model";
import { NexusTablePagination } from "@/components/nexus-workspace-ui/nexus-table-pagination";
import { NexusWorkspaceConfirmDialog } from "@/components/nexus-workspace-ui/nexus-workspace-confirm-dialog";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceToolbar,
} from "@/components/nexus-workspace-ui/nexus-workspace-controls";
import {
  NexusWorkspaceButton,
  NexusWorkspaceEmptyState,
  NexusWorkspaceLinkButton,
  NexusWorkspaceResultMeta,
} from "@/components/nexus-workspace-ui/nexus-workspace-elements";
import {
  displayRecordId,
  normalizeWorkspaceSearch,
  personInitials,
} from "@/components/nexus-workspace-ui/nexus-workspace-format";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/nexus-workspace-ui/nexus-workspace-page";
import {
  NexusWorkspaceCatalog,
  NexusWorkspaceMobileAction,
  NexusWorkspaceMobileCard,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableAction,
  NexusWorkspaceTableBadge,
} from "@/components/nexus-workspace-ui/nexus-workspace-records";
import {
  type NexusSelectConfig,
  type NexusSelectOption,
  NexusWorkspaceSelect,
} from "@/components/nexus-workspace-ui/nexus-workspace-select";
import { NexusWorkspaceState } from "@/components/nexus-workspace-ui/nexus-workspace-state";
import { NexusWorkspaceTableSection } from "@/components/nexus-workspace-ui/nexus-workspace-table";

const NexusAdministrationAccessDrawer = dynamic(() =>
  import(
    "@/components/nexus-administration/nexus-administration-access-drawer"
  ).then((module) => module.NexusAdministrationAccessDrawer),
);

const NexusAdministrationDetail = dynamic(() =>
  import("@/components/nexus-administration/nexus-administration-detail").then(
    (module) => module.NexusAdministrationDetail,
  ),
);

const NexusAdministrationInviteDrawer = dynamic(() =>
  import(
    "@/components/nexus-administration/nexus-administration-invite-drawer"
  ).then((module) => module.NexusAdministrationInviteDrawer),
);

const NexusAdministrationRelationshipDrawer = dynamic(() =>
  import(
    "@/components/nexus-administration/nexus-administration-relationship-drawer"
  ).then((module) => module.NexusAdministrationRelationshipDrawer),
);

export type NexusAdministrationProps = {
  /**
   * Katalog modul untuk ringkasan cakupan peran. Daftar kosong berarti
   * katalognya tidak terbaca, sehingga ringkasan tidak ditampilkan.
   */
  accessModules?: readonly NexusAccessSummaryModule[];
  /** Direktori Anggota dapat dibuka akun ini. */
  canOpenMembers?: boolean;
  /** Catatan penolakan akses dapat dibuka akun ini. */
  canOpenAudit?: boolean;
  capabilities: NexusAdministrationCapabilities;
  content: NexusAdministrationContent;
  hasInitialAccountContext: boolean;
  hasInitialInviteMemberContext: boolean;
  initialAccountId?: string;
  initialInviteMemberId?: string;
  /**
   * Direktori Anggota terbaca oleh akun ini. Tanpa itu daftar anggota yang
   * dapat ditautkan tidak diketahui, sehingga penautan dijelaskan, bukan
   * ditawarkan dengan daftar kosong.
   */
  membersReadable?: boolean;
  /** Akses khusus per akun bila jumlahnya dibaca terpisah dari sesi. */
  specialAccess?: NexusAccountSpecialAccessReader;
};

type FilterId = "member" | "role" | "status";

/** Jumlah akses khusus yang sudah terbaca; selain itu dianggap belum ada. */
function knownSpecialAccessCount(count: NexusAccountSpecialAccess) {
  return typeof count === "number" ? count : 0;
}

type PendingAccountAction = {
  accountId: string;
  kind: "cancel-invitation" | "suspend";
};

const columns: readonly NexusWorkspaceRecordColumn[] = [
  { id: "primary", label: "Pengguna", primary: true },
  { id: "member", label: "Hubungan Anggota" },
  { id: "role", label: "Peran" },
  { id: "status", label: "Status" },
  { id: "action", label: "Aksi" },
];

const statusConfig: NexusSelectConfig = {
  defaultValue: "all",
  id: "status",
  label: "Filter status akun",
  options: [
    { label: "Semua status", value: "all" },
    { label: "Aktif", tone: "completed", value: "ACTIVE" },
    { label: "Menunggu aktivasi", tone: "waiting", value: "INVITED" },
    { label: "Ditangguhkan", tone: "needs-fix", value: "SUSPENDED" },
  ],
};

const memberConfig: NexusSelectConfig = {
  defaultValue: "all",
  id: "member",
  label: "Filter hubungan anggota",
  options: [
    { label: "Semua hubungan", value: "all" },
    { label: "Terhubung ke anggota", tone: "completed", value: "LINKED" },
    { label: "Akun non-anggota", tone: "neutral", value: "NON_MEMBER" },
    { label: "Belum dihubungkan", tone: "waiting", value: "UNLINKED" },
    { label: "Perlu diperiksa", tone: "needs-fix", value: "CONFLICT" },
  ],
};

function accountStatusTone(status: NexusAdministrationAccount["status"]) {
  if (status === "ACTIVE") return "success";
  if (status === "INVITED") return "waiting";
  return "danger";
}

function accountMatchesQuery(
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
      administrationRelationshipLabel(relationship),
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
    CONFLICT: ["Perlu diperiksa", "Hubungan akun tidak konsisten"],
    NON_MEMBER: ["Akun non-anggota", "Tidak memerlukan profil anggota"],
    UNLINKED: ["Belum dihubungkan", "Hubungan belum ditentukan"],
  }[relationship.kind];

  return (
    <span className={styles.memberCell} data-relationship={relationship.kind}>
      <strong>{copy[0]}</strong>
      <small>{copy[1]}</small>
    </span>
  );
}

export function NexusAdministration({
  accessModules = nexusAccessModules,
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

    const timeoutId = window.setTimeout(() => setAnnouncement(""), 4500);
    return () => window.clearTimeout(timeoutId);
  }, [announcement]);

  const requestSpecialAccess = specialAccess?.request;
  useEffect(() => {
    if (selectedAccountId) requestSpecialAccess?.(selectedAccountId);
  }, [requestSpecialAccess, selectedAccountId]);

  const roleConfig = useMemo<NexusSelectConfig>(() => {
    const options: [NexusSelectOption, ...NexusSelectOption[]] = [
      { label: "Semua peran", value: "all" },
      ...roles.map((role) => ({
        label: role.label,
        value: role.id,
      })),
      { label: "Belum ditetapkan", tone: "neutral", value: "unassigned" },
      {
        label: "Peran perlu ditinjau",
        tone: "needs-fix",
        value: "unknown",
      },
    ];
    return {
      defaultValue: "all",
      id: "role",
      label: "Filter peran",
      options,
    };
  }, [roles]);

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
                router.replace("/nexus/administrasi", { scroll: false });
              }}
              type="button"
            >
              Kembali ke daftar akun
            </NexusWorkspaceButton>
          }
          description={
            accountWasRequested
              ? "Akun pada tautan ini sudah tidak tersedia atau ID-nya tidak dikenali."
              : "Profil anggota pada tautan ini sudah tidak tersedia atau ID-nya tidak dikenali."
          }
          eyebrow="Konteks tautan tidak tersedia"
          title={
            accountWasRequested
              ? "Akun tidak ditemukan"
              : "Anggota untuk undangan tidak ditemukan"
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
    setAnnouncement(`Undangan akun untuk ${input.email} berhasil dibuat.`);
    resetFilters();
    return account.id;
  }

  /** Menyimpan perubahan status satu akun; penolakan tampil pada detail akun itu. */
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
      `Akses ${profilesByAccountId.get(account.id)?.displayName ?? account.displayName} ditangguhkan.`,
      "Akses akun belum dapat ditangguhkan.",
    );
  }

  function restoreAccount(account: NexusAdministrationAccount) {
    void changeAccountStatus(
      account,
      restoreSessionAccount,
      `Akses ${profilesByAccountId.get(account.id)?.displayName ?? account.displayName} dipulihkan.`,
      "Akses akun belum dapat dipulihkan.",
    );
  }

  function refreshInvitation(account: NexusAdministrationAccount) {
    refreshAccountInvitation(account.id);
    setAnnouncement(`Undangan untuk ${account.email} diperbarui.`);
  }

  function cancelInvitation(account: NexusAdministrationAccount) {
    cancelAccountInvitation(account.id);
    setSelectedAccountId(null);
    if (hasInitialAccountContext && account.id === initialAccountId) {
      // Undangan yang dibatalkan adalah akun yang dirujuk tautan ?account=.
      // Tandai konteks tautan sebagai selesai lalu bersihkan parameter yang kini
      // usang, supaya tindakan yang berhasil tidak terbaca sebagai tautan rusak
      // pada render berikutnya.
      setDismissedInvalidContextKey(`account:${account.id}`);
      router.replace("/nexus/administrasi", { scroll: false });
    }
    setAnnouncement(
      `Undangan untuk ${account.email} dibatalkan. Tidak ada akun aktif yang dihapus.`,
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
    const roleHealth = nexusRoleHealth(role);
    const openDetail = () => setSelectedAccountId(account.id);
    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={`Buka detail akun ${personName}`}
            onClick={openDetail}
          >
            Detail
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
            {accountStatusLabels[account.status]}
          </NexusWorkspaceTableBadge>
        ),
      },
      id: account.id,
      mobile: (
        <NexusWorkspaceMobileCard
          action={
            <NexusWorkspaceMobileAction
              label={`Buka detail akun ${personName}`}
              onClick={openDetail}
            >
              Lihat detail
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
                {accountStatusLabels[account.status]}
              </NexusWorkspaceTableBadge>
            </>
          }
          meta={
            <dl>
              <div>
                <dt>Email</dt>
                <dd>{account.email}</dd>
              </div>
              <div>
                <dt>Anggota</dt>
                <dd>
                  {relationship.kind === "LINKED"
                    ? relationship.member.name
                    : administrationRelationshipLabel(relationship)}
                </dd>
              </div>
              <div>
                <dt>Peran</dt>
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
              <NexusWorkspaceLinkButton href="/nexus/administrasi/audit">
                Penolakan Akses
              </NexusWorkspaceLinkButton>
            ) : null}
            {canOpenRoleManagement ? (
              <NexusWorkspaceLinkButton href="/nexus/administrasi/peran">
                Peran &amp; Hak Akses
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
                Undang akun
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
        metrics={[
          {
            icon: <NexusAdministrationIcon name="account" />,
            id: "total-accounts",
            label: "Total akun",
            tone: "completed",
            unit: "akun terdaftar",
            value: accounts.length,
          },
          {
            icon: <NexusAdministrationIcon name="active" />,
            id: "active-accounts",
            label: "Aktif",
            tone: "completed",
            unit: "akun berstatus aktif",
            value: accounts.filter((account) => account.status === "ACTIVE")
              .length,
          },
          {
            icon: <NexusAdministrationIcon name="clock" />,
            id: "invited-accounts",
            label: "Menunggu aktivasi",
            tone: "waiting",
            unit: "akun belum diaktifkan",
            value: accounts.filter((account) => account.status === "INVITED")
              .length,
          },
        ]}
      />

      <NexusWorkspaceCatalog className={styles.catalog}>
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label="Cari akun berdasarkan nama atau email"
            name="administration-search"
            onValueChange={(value) => {
              setQuery(value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama atau email"
            value={query}
          />
          {[statusConfig, roleConfig, memberConfig].map((config) => (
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
          ))}
        </NexusWorkspaceToolbar>

        <NexusWorkspaceResultMeta
          isUpdating={deferredQuery !== query}
          onResetFilters={hasActiveFilters ? resetFilters : undefined}
          resultLabel={`${filteredAccounts.length} akun ditemukan`}
          updatingLabel="Memperbarui hasil pencarian"
        />

        <NexusWorkspaceTableSection
          guidance="Pilih Detail untuk meninjau hubungan anggota, peran, dan tindakan sesuai status akun."
          summary={`${filteredAccounts.length} dari ${accounts.length} akun sesuai pencarian dan filter.`}
          title="Akun & akses"
          titleId="administration-account-list-title"
        >
          <NexusWorkspaceRecordTable
            caption="Daftar akun BHT Nexus beserta hubungan anggota, peran, status, dan tindakan yang tersedia"
            columns={columns}
            empty={
              accounts.length === 0 ? (
                <div className={styles.emptyAccounts}>
                  <span aria-hidden="true">
                    <NexusAdministrationIcon name="account" />
                  </span>
                  <strong>Belum ada akun</strong>
                  <p>
                    Undang akun pertama untuk mulai memberikan akses BHT Nexus.
                  </p>
                  {capabilities.canInviteAccount ? (
                    <NexusWorkspaceButton
                      onClick={() => {
                        setInviteMemberId(undefined);
                        setInviteOpen(true);
                      }}
                      tone="primary"
                      type="button"
                    >
                      Undang akun pertama
                    </NexusWorkspaceButton>
                  ) : null}
                </div>
              ) : (
                <NexusWorkspaceEmptyState
                  description="Ubah kata kunci atau filter untuk melihat akun lainnya."
                  onResetFilters={resetFilters}
                  title="Tidak ada akun yang cocok"
                />
              )
            }
            isLoading={deferredQuery !== query}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filteredAccounts.length}
                navigationLabel="Navigasi halaman akun"
                nextPageLabel="Halaman akun berikutnya"
                onPageChange={setCurrentPage}
                pageLabel="Halaman"
                pageSizeValue={String(ADMINISTRATION_PAGE_SIZE)}
                previousPageLabel="Halaman akun sebelumnya"
                rangePrefix="Menampilkan"
                totalUnit="akun"
              />
            }
            rows={rows}
          />
        </NexusWorkspaceTableSection>
      </NexusWorkspaceCatalog>

      {selectedAccount && selectedProfile ? (
        <NexusAdministrationDetail
          accessModules={accessModules}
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
              `/nexus/administrasi/akses?account=${encodeURIComponent(selectedAccount.id)}`,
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
          accessModules={accessModules}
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
          accessModules={accessModules}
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
              `Peran ${profilesByAccountId.get(accessEditorAccount.id)?.displayName ?? accessEditorAccount.displayName} diperbarui.`,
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
              `Hubungan anggota ${profilesByAccountId.get(relationshipEditorAccount.id)?.displayName ?? relationshipEditorAccount.displayName} diperbarui.`,
            );
          }}
          relationship={relationshipEditorResolved}
        />
      ) : null}

      {pendingAccountAction && pendingActionAccount ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel="Kembali"
          confirmLabel={
            pendingAccountAction.kind === "suspend"
              ? "Tangguhkan akses"
              : "Batalkan undangan"
          }
          description={
            pendingAccountAction.kind === "suspend"
              ? `${profilesByAccountId.get(pendingActionAccount.id)?.displayName ?? pendingActionAccount.displayName} tidak dapat masuk sampai akses dipulihkan.`
              : `Undangan untuk ${pendingActionAccount.email} akan dibatalkan dan akun yang belum aktif dihapus dari daftar.`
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
              ? "Tangguhkan akses akun?"
              : "Batalkan undangan akun?"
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
