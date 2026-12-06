"use client";

import { ANNOUNCEMENT_VISIBLE_MS } from "@configs/limits";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DashboardShellIcon } from "@/components/shell/dashboard-shell-icons";
import type { NexusAdministrationCapabilities } from "@/components/shell/workspace-access";
import { NexusWorkspaceBreadcrumb } from "@/components/workspace/workspace-breadcrumb";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceTabs,
} from "@/components/workspace/workspace-controls";
import {
  NexusWorkspaceButton,
  NexusWorkspaceEmptyState,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import {
  displayRecordId,
  normalizeWorkspaceSearch,
} from "@/components/workspace/workspace-format";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceMobileAction,
  NexusWorkspaceMobileCard,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableAction,
  NexusWorkspaceTableBadge,
} from "@/components/workspace/workspace-records";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import {
  useNexusWorkspaceNavigation,
  useNexusWorkspaceUnsavedChanges,
} from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { workspaceHref } from "@/i18n/nexus-routes";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import type { NexusPermissionId } from "@/shared/access-policy/access-policy";
import type { NexusRoleDraftInput } from "@/shared/access-policy/access-policy-session";
import {
  type AccessPolicyText,
  accessPolicyText,
} from "@/shared/access-policy/access-policy-text";
import { NexusPermissionMatrix } from "@/shared/access-policy/permission-matrix";
import styles from "@/shared/access-policy/role-management.module.css";
import {
  type NexusPermissionMatrixModule,
  type NexusServerRoleRecord,
  useNexusServerRoles,
} from "@/shared/access-policy/role-server";
import type { NexusAccountStatus } from "@/shared/accounts/account-directory";
import { nexusAccountRoleIds } from "@/shared/accounts/account-server";
import {
  nexusAccountSpecialAccessLabel,
  useNexusAccountSpecialAccess,
} from "@/shared/accounts/account-special-access";
import { accountsText } from "@/shared/accounts/accounts-text";
import {
  administrationRelationshipLabel,
  resolveAdministrationRelationship,
} from "@/shared/accounts/administration-relationship";
import { administrationText } from "@/shared/accounts/administration-text";

const NexusRoleFormDrawer = dynamic(() =>
  import("@/shared/access-policy/role-form-drawer").then(
    (module) => module.NexusRoleFormDrawer,
  ),
);

type NexusRoleManagementProps = {
  canReadMembers: boolean;
  capabilities: NexusAdministrationCapabilities;
  hasInitialRoleContext: boolean;
  initialRoleId?: string;
};

type RoleDraft = {
  description: string;
  label: string;
  permissions: readonly NexusPermissionId[];
};

type RoleFormDrawerState = {
  duplicateRoleId?: string;
};

type PendingRoleAction =
  | { kind: "add-role" }
  | { kind: "duplicate-role"; roleId: string }
  | { kind: "select-role"; roleId: string };

type PendingDialog =
  | { kind: "assigned-role"; count: number }
  | { kind: "deactivate" }
  | { kind: "discard"; nextAction: PendingRoleAction }
  | { kind: "restore" }
  /* No count when this account may not read the account list. */
  | { accountCount?: number; kind: "save" };

const userColumns = (
  text: AccessPolicyText,
): readonly NexusWorkspaceRecordColumn[] => [
  { id: "primary", label: text.pengguna, primary: true },
  { id: "member", label: text.hubunganAnggota },
  { id: "status", label: text.statusAkun },
  { id: "special", label: text.aksesKhusus },
  { id: "action", label: text.aksi },
];

function accountStatusTone(status: NexusAccountStatus) {
  if (status === "ACTIVE") return "success";
  if (status === "INVITED") return "waiting";
  return "danger";
}

/* The edited description is the stored one, not the placeholder shown while the role has none. */
function draftFromRole(role: NexusServerRoleRecord): RoleDraft {
  return {
    description: role.storedDescription,
    label: role.label,
    permissions: [...role.permissions],
  };
}

function samePermissions(first: readonly string[], second: readonly string[]) {
  if (first.length !== second.length) return false;
  const known = new Set(first);
  return second.every((permission) => known.has(permission));
}

function permissionChangeSummary(
  before: readonly string[],
  after: readonly string[],
) {
  const previous = new Set(before);
  const next = new Set(after);
  const added = after.filter((permission) => !previous.has(permission)).length;
  const removed = before.filter((permission) => !next.has(permission)).length;
  return { added, removed };
}

function roleAccessSummary(
  text: AccessPolicyText,
  permissions: readonly NexusPermissionId[],
  modules: readonly NexusPermissionMatrixModule[],
) {
  const granted = new Set(permissions);
  if (granted.size === 0) return [text.belumAdaHakAksesYang];
  const modulesWith = (actions: readonly string[]) =>
    modules.filter((module) =>
      module.permissions.some(
        (permission) =>
          actions.includes(permission.action) && granted.has(permission.id),
      ),
    ).length;
  const viewable = modulesWith(["view"]);
  const editable = modulesWith(["create", "update"]);
  const decisions = modulesWith(["review", "approve", "manage"]);
  return [
    fill(text.dapatMembukaViewableDariLength, {
      viewable,
      length: modules.length,
    }),
    editable > 0
      ? fill(text.dapatMengisiAtauMemperbaruiData, { editable })
      : text.tidakDapatMengubahData,
    decisions > 0
      ? fill(text.memegangKewenanganTinjauanPersetujuanAtau, { decisions })
      : text.tidakMemegangKewenanganTinjauanAtau,
  ];
}

export function NexusRoleManagement({
  canReadMembers,
  capabilities,
  hasInitialRoleContext,
  initialRoleId,
}: NexusRoleManagementProps) {
  const locale = useLocale();
  const text = accessPolicyText(locale);
  const router = useRouter();
  const navigate = useNexusWorkspaceNavigation();
  const directory = useNexusServerRoles({ canReadMembers });
  const { accounts, members, modules, roles } = directory;
  const specialAccess = useNexusAccountSpecialAccess(
    capabilities.canManageUserOverrides,
  );

  const initialRoleExists = roles.some((role) => role.id === initialRoleId);
  const [chosenRoleId, setChosenRoleId] = useState<string>();
  const selectedRoleId =
    chosenRoleId ?? (initialRoleExists ? initialRoleId : roles[0]?.id) ?? "";
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("matrix");
  const [draft, setDraft] = useState<RoleDraft | null>(null);
  const [pendingDialog, setPendingDialog] = useState<PendingDialog | null>(
    null,
  );
  const [formDrawer, setFormDrawer] = useState<RoleFormDrawerState | null>(
    null,
  );
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [dismissedInvalidRoleId, setDismissedInvalidRoleId] = useState("");

  useEffect(() => {
    if (!announcement) return;
    const timeoutId = window.setTimeout(
      () => setAnnouncement(""),
      ANNOUNCEMENT_VISIBLE_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [announcement]);

  const selectedRole = roles.find((role) => role.id === selectedRoleId);
  const activeDraft = selectedRole
    ? (draft ?? draftFromRole(selectedRole))
    : null;
  const grantedPermissions = useMemo(
    () => new Set(activeDraft?.permissions ?? []),
    [activeDraft],
  );
  const hasUnsavedDetails = Boolean(
    selectedRole &&
      activeDraft &&
      (activeDraft.label !== selectedRole.label ||
        activeDraft.description !== selectedRole.storedDescription),
  );
  const hasUnsavedPermissions = Boolean(
    selectedRole &&
      activeDraft &&
      !samePermissions(activeDraft.permissions, selectedRole.permissions),
  );
  const isDirty = hasUnsavedDetails || hasUnsavedPermissions;

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.buangDanKeluar,
    description: text.perubahanPeranYangBelumDisimpan,
    isDirty,
    title: text.buangPerubahanPeran,
  });

  /*
   * Without the account list, the number of users is unknown and never shown as zero. An account
   * with several roles counts under each.
   */
  const accountsKnown = accounts !== undefined;
  const accountsByRole = useMemo(
    () =>
      (accounts ?? []).filter((account) =>
        nexusAccountRoleIds(account).includes(selectedRoleId),
      ),
    [accounts, selectedRoleId],
  );
  const roleUsage = useMemo(() => {
    const usage = new Map<string, number>();
    for (const account of accounts ?? []) {
      for (const roleId of nexusAccountRoleIds(account)) {
        usage.set(roleId, (usage.get(roleId) ?? 0) + 1);
      }
    }
    return usage;
  }, [accounts]);
  const memberDirectory = useMemo(
    () =>
      members.map((member) => ({
        assignment: member.coeAssignment,
        id: member.id,
        name: member.name,
      })),
    [members],
  );

  const requestSpecialAccess = specialAccess.request;
  useEffect(() => {
    if (activeTab !== "users") return;
    for (const account of accountsByRole) requestSpecialAccess(account.id);
  }, [accountsByRole, activeTab, requestSpecialAccess]);

  const filteredRoles = useMemo(() => {
    const normalized = normalizeWorkspaceSearch(query);
    if (!normalized) return roles;
    return roles.filter((role) =>
      normalizeWorkspaceSearch(`${role.label} ${role.description}`).includes(
        normalized,
      ),
    );
  }, [query, roles]);

  if (directory.state !== "ready") {
    return (
      <NexusWorkspacePage
        description={text.aturHakAksesBawaanUntuk}
        descriptionId="role-management-description"
        title={text.peranHakAkses}
        titleId="role-management-title"
      >
        <NexusWorkspaceBreadcrumb
          locale={locale}
          current={text.peranHakAkses}
          onNavigate={navigate}
          trail={[
            {
              href: workspaceHref(locale, "administration"),
              label: text.administrasi,
            },
          ]}
        />
        {directory.state === "error" ? (
          <NexusWorkspaceState
            actions={
              <NexusWorkspaceButton onClick={directory.retry} type="button">
                {text.cobaLagi}
              </NexusWorkspaceButton>
            }
            description={directory.errorMessage ?? text.peranDanHakAksesBelum}
            eyebrow={text.gagalMemuat}
            title={text.peranHakAksesBelumDapat}
            tone="danger"
          />
        ) : (
          <NexusWorkspaceState
            description={text.peranKatalogIzinDanHak}
            eyebrow={text.memuat}
            title={text.memuatPeranDanHakAkses}
          />
        )}
      </NexusWorkspacePage>
    );
  }

  const invalidRoleContext =
    hasInitialRoleContext &&
    !initialRoleExists &&
    dismissedInvalidRoleId !== (initialRoleId ?? "");

  if (invalidRoleContext) {
    return (
      <NexusWorkspacePage
        description={text.aturHakAksesBawaanUntuk}
        descriptionId="role-management-invalid-description"
        title={text.peranHakAkses}
        titleId="role-management-invalid-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceButton
              onClick={() => {
                setDismissedInvalidRoleId(initialRoleId ?? "");
                router.replace(workspaceHref(locale, "administration/roles"), {
                  scroll: false,
                });
              }}
              type="button"
            >
              {text.kembaliKeDaftarPeran}
            </NexusWorkspaceButton>
          }
          description={text.peranPadaTautanIniSudah}
          eyebrow={text.konteksTautanTidakTersedia}
          title={text.peranTidakDitemukan}
          tone="danger"
        />
      </NexusWorkspacePage>
    );
  }

  function updateDraft(update: Partial<RoleDraft>) {
    if (!selectedRole) return;
    setDraft((current) => ({
      ...(current ?? draftFromRole(selectedRole)),
      ...update,
    }));
  }

  function togglePermission(
    permissionId: NexusPermissionId,
    isGranted: boolean,
  ) {
    if (!activeDraft) return;
    updateDraft({
      permissions: isGranted
        ? [...activeDraft.permissions, permissionId]
        : activeDraft.permissions.filter(
            (permission) => permission !== permissionId,
          ),
    });
  }

  function selectRole(roleId: string) {
    if (roleId === selectedRoleId) return;
    if (isDirty) {
      setPendingDialog({
        kind: "discard",
        nextAction: { kind: "select-role", roleId },
      });
      return;
    }
    setChosenRoleId(roleId);
    setDraft(null);
    setActionError("");
    setActiveTab("matrix");
  }

  function requestRoleForm(nextForm: RoleFormDrawerState) {
    if (isDirty) {
      setPendingDialog({
        kind: "discard",
        nextAction: nextForm.duplicateRoleId
          ? { kind: "duplicate-role", roleId: nextForm.duplicateRoleId }
          : { kind: "add-role" },
      });
      return;
    }
    setFormDrawer(nextForm);
  }

  function proceedAfterDiscard(nextAction: PendingRoleAction) {
    setDraft(null);
    setActionError("");
    if (nextAction.kind === "select-role") {
      setChosenRoleId(nextAction.roleId);
      setActiveTab("matrix");
      return;
    }
    setFormDrawer(
      nextAction.kind === "duplicate-role"
        ? { duplicateRoleId: nextAction.roleId }
        : {},
    );
  }

  function reportActionError(message: string) {
    setActionError(message);
    setAnnouncement(message);
  }

  async function applyDraft() {
    if (!selectedRole || !activeDraft || isSaving) return;
    const changes = permissionChangeSummary(
      selectedRole.permissions,
      activeDraft.permissions,
    );
    setIsSaving(true);
    setActionError("");
    const error = await directory.saveRole(selectedRole, activeDraft);
    setIsSaving(false);
    if (error) {
      reportActionError(error);
      return;
    }
    setDraft(null);
    setAnnouncement(
      changes.added || changes.removed
        ? `Hak akses ${activeDraft.label} disimpan: ${changes.added} izin ditambahkan, ${changes.removed} izin dicabut.`
        : fill(text.perubahanPeranLabelDisimpan, { label: activeDraft.label }),
    );
  }

  function requestSave() {
    if (!selectedRole || !activeDraft) return;
    if (!hasUnsavedPermissions) {
      void applyDraft();
      return;
    }
    if (!accountsKnown) {
      setPendingDialog({ kind: "save" });
      return;
    }
    if (accountsByRole.length > 0) {
      setPendingDialog({ accountCount: accountsByRole.length, kind: "save" });
      return;
    }
    void applyDraft();
  }

  async function submitRoleForm(input: NexusRoleDraftInput) {
    const result = await directory.createRole(input);
    if (result.error || !result.role) {
      return result.error ?? text.peranTidakDapatDibuat;
    }
    setFormDrawer(null);
    setChosenRoleId(result.role.id);
    setDraft(null);
    setActionError("");
    setActiveTab("matrix");
    setQuery("");
    setAnnouncement(
      fill(text.peranLabelDibuatAturHak, { label: result.role.label }),
    );
    return undefined;
  }

  function requestDeactivate() {
    if (!selectedRole) return;
    if (accountsByRole.length > 0) {
      setPendingDialog({ count: accountsByRole.length, kind: "assigned-role" });
      return;
    }
    setPendingDialog({ kind: "deactivate" });
  }

  async function deactivateSelectedRole() {
    if (!selectedRole || isSaving) return;
    const role = selectedRole;
    setIsSaving(true);
    setActionError("");
    const error = await directory.deactivateRole(role);
    setIsSaving(false);
    if (error) {
      setDraft(null);
      reportActionError(error);
      return;
    }
    setChosenRoleId(undefined);
    setDraft(null);
    setAnnouncement(fill(text.peranLabelDinonaktifkan, { label: role.label }));
  }

  async function restoreSelectedRole() {
    if (!selectedRole || isSaving) return;
    const role = selectedRole;
    const keptDetails = hasUnsavedDetails ? activeDraft : null;
    setIsSaving(true);
    setActionError("");
    const result = await directory.restoreRole(role);
    setIsSaving(false);
    if (result.error || !result.permissions) {
      reportActionError(result.error ?? text.hakAksesPeranTidakDapat);
      return;
    }
    setDraft(
      keptDetails
        ? { ...keptDetails, permissions: [...result.permissions] }
        : null,
    );
    setAnnouncement(
      keptDetails
        ? fill(text.hakAksesLabelDipulihkanKe, { label: role.label })
        : fill(text.hakAksesLabelDipulihkanKe2, { label: role.label }),
    );
  }

  const tabs = [
    { id: "matrix", label: text.matriksHakAkses },
    {
      ...(accountsKnown ? { count: accountsByRole.length } : {}),
      id: "users",
      label: text.pengguna,
    },
    { id: "info", label: text.informasi },
  ];

  const canEditPermissions = capabilities.canManageRolePermissions;
  const canEditDetails = capabilities.canManageRoles;
  const isDefaultRole = Boolean(selectedRole && selectedRole.kind === "SYSTEM");
  const canRestoreSelectedRole =
    capabilities.canRestoreRoleDefaults && isDefaultRole;
  const canManageSelectedRoleLifecycle =
    capabilities.canManageRoles && !isDefaultRole;
  const hasSecondaryActions =
    capabilities.canManageRoles || canRestoreSelectedRole;
  const discardDescription =
    pendingDialog?.kind === "discard"
      ? pendingDialog.nextAction.kind === "duplicate-role"
        ? fill(text.duplikasiMemakaiVersiValueYang, {
            value: selectedRole?.label ?? "peran",
          })
        : pendingDialog.nextAction.kind === "add-role"
          ? text.perubahanPeranYangBelumDisimpan2
          : text.perubahanPeranYangBelumDisimpan22
      : "";
  const restoreDescription = [
    fill(text.hakAksesPeranValueKembali, {
      value: selectedRole?.label ?? "ini",
    }),
    accountsByRole.length > 0
      ? fill(text.lengthAkunMemakaiPeranIni, { length: accountsByRole.length })
      : "",
    text.aksesKhususPadaMasingMasing,
    hasUnsavedPermissions ? text.perubahanHakAksesYangBelum : "",
    hasUnsavedDetails ? text.perubahanNamaAtauDeskripsiTetap : "",
  ]
    .filter(Boolean)
    .join(" ");
  const duplicateSource = formDrawer?.duplicateRoleId
    ? roles.find((role) => role.id === formDrawer.duplicateRoleId)
    : undefined;

  const userRows = accountsByRole.map((account) => {
    const personName = account.displayName;
    const relationship = resolveAdministrationRelationship(
      account,
      memberDirectory,
      accounts ?? [],
    );
    const relationshipLabel = administrationRelationshipLabel(
      administrationText(locale),
      relationship,
    );
    const specialAccessCount = specialAccess.countFor(account.id);
    const specialAccessLabel = nexusAccountSpecialAccessLabel(
      accountsText(locale),
      specialAccessCount,
    );
    const openAccount = () =>
      navigate(
        `${workspaceHref(locale, "administration")}?account=${encodeURIComponent(account.id)}`,
      );

    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={fill(text.bukaAkunPersonname, { personName })}
            onClick={openAccount}
          >
            {text.bukaAkun}
          </NexusWorkspaceTableAction>
        ),
        member: (
          <span className={styles.userMember}>
            <strong>
              {relationship.kind === "LINKED"
                ? relationship.member.name
                : relationshipLabel}
            </strong>
            <small>
              {relationship.kind === "LINKED"
                ? relationship.member.assignment || relationshipLabel
                : relationship.kind === "NON_MEMBER"
                  ? text.tidakMemerlukanProfilAnggota
                  : text.hubunganBelumDitentukan}
            </small>
          </span>
        ),
        primary: (
          <span className={styles.userIdentity}>
            <strong>{personName}</strong>
            <small>{account.email}</small>
          </span>
        ),
        special: (
          <NexusWorkspaceTableBadge
            tone={
              typeof specialAccessCount === "number" && specialAccessCount > 0
                ? "info"
                : "neutral"
            }
          >
            {specialAccessLabel}
          </NexusWorkspaceTableBadge>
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
              label={fill(text.bukaAkunPersonname, { personName })}
              onClick={openAccount}
            >
              {text.bukaAkun}
            </NexusWorkspaceMobileAction>
          }
          eyebrow={
            <>
              <span className={styles.userAccountId} title={account.id}>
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
                    : relationshipLabel}
                </dd>
              </div>
              <div>
                <dt>{text.aksesKhusus2}</dt>
                <dd>{specialAccessLabel}</dd>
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
      description={text.aturHakAksesBawaanUntuk}
      descriptionId="role-management-description"
      title={text.peranHakAkses}
      titleId="role-management-title"
    >
      <NexusWorkspaceBreadcrumb
        locale={locale}
        current={text.peranHakAkses}
        onNavigate={navigate}
        trail={[
          {
            href: workspaceHref(locale, "administration"),
            label: text.administrasi,
          },
        ]}
      />

      <div className={styles.workspace}>
        <aside className={styles.rolePanel}>
          <header className={styles.rolePanelHeader}>
            <h3>{text.daftarPeran}</h3>
            {capabilities.canManageRoles ? (
              <button
                aria-label={text.tambahPeranBaru}
                className={styles.addRoleButton}
                onClick={() => requestRoleForm({})}
                type="button"
              >
                <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
                  <path d="M12 4.5v15M4.5 12h15" />
                </svg>
              </button>
            ) : null}
          </header>

          <NexusWorkspaceSearch
            label={text.cariPeranBerdasarkanNamaAtau}
            name="role-search"
            onValueChange={setQuery}
            placeholder={text.cariPeran}
            value={query}
          />

          {filteredRoles.length === 0 ? (
            <div className={styles.rolePanelEmpty}>
              <strong>{text.tidakAdaPeranYangCocok}</strong>
              <p>{text.ubahKataKunciUntukMelihat}</p>
              <NexusWorkspaceButton onClick={() => setQuery("")} type="button">
                {text.hapusPencarian}
              </NexusWorkspaceButton>
            </div>
          ) : (
            <ul className={styles.roleList}>
              {filteredRoles.map((role) => (
                <li key={role.id}>
                  <button
                    aria-current={
                      role.id === selectedRoleId ? "true" : undefined
                    }
                    className={styles.roleListItem}
                    data-selected={role.id === selectedRoleId}
                    onClick={() => selectRole(role.id)}
                    type="button"
                  >
                    <span className={styles.roleListIcon} aria-hidden="true">
                      <DashboardShellIcon name="members" />
                    </span>
                    <span className={styles.roleListCopy}>
                      <strong>{role.label}</strong>
                      <small>{role.description}</small>
                    </span>
                    {accountsKnown ? (
                      <span className={styles.roleListMeta}>
                        <span className={styles.roleListCount}>
                          {roleUsage.get(role.id) ?? 0}
                          <span className={styles.visuallyHidden}>
                            {fill(text.akunMemakaiPeranLabel, {
                              label: role.label,
                            })}
                          </span>
                        </span>
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className={styles.rolePanelNote}>
            <strong>{text.tentangHakAksesBawaan}</strong>
            <p>{text.hakAksesBawaanBerlakuUntuk}</p>
          </div>
        </aside>

        <section className={styles.roleDetail}>
          {selectedRole && activeDraft ? (
            <>
              <header className={styles.roleDetailHeader}>
                <span aria-hidden="true" className={styles.roleDetailIcon}>
                  <DashboardShellIcon name="administration" />
                </span>
                <div className={styles.roleDetailCopy}>
                  <span>{text.peranTerpilih}</span>
                  <h3>{selectedRole.label}</h3>
                  <p>{selectedRole.description}</p>
                </div>
                <div className={styles.roleDetailBadges}>
                  <span
                    className={styles.roleStatus}
                    data-status={selectedRole.status}
                  >
                    {text.aktif}
                  </span>
                  <span className={styles.roleKind}>
                    {selectedRole.kind === "SYSTEM"
                      ? text.peranBawaan
                      : text.customRole}
                  </span>
                </div>
              </header>

              {actionError ? (
                <NexusWorkspaceNotice tone="danger">
                  {actionError}
                </NexusWorkspaceNotice>
              ) : null}

              <NexusWorkspaceTabs
                activeId={activeTab}
                label={text.bagianRincianPeran}
                onActiveChange={setActiveTab}
                panelId="role-detail-panel"
                tabs={tabs}
              />

              <div className={styles.roleDetailPanel} id="role-detail-panel">
                {activeTab === "matrix" ? (
                  <>
                    <p className={styles.matrixGuidance}>
                      {text.nyalakanIzinYangDibutuhkanPeran}
                    </p>
                    <NexusPermissionMatrix
                      granted={grantedPermissions}
                      isReadOnly={!canEditPermissions || isSaving}
                      modules={modules}
                      onToggle={togglePermission}
                      roleLabel={selectedRole.label}
                    />
                  </>
                ) : null}

                {activeTab === "users" && accountsKnown ? (
                  <NexusWorkspaceRecordTable
                    locale={locale}
                    caption={fill(text.akunYangMemakaiPeranLabel, {
                      label: selectedRole.label,
                    })}
                    columns={userColumns(text)}
                    empty={
                      <NexusWorkspaceEmptyState
                        locale={locale}
                        actions={
                          <NexusWorkspaceButton
                            onClick={() =>
                              navigate(workspaceHref(locale, "administration"))
                            }
                            type="button"
                          >
                            {text.bukaDaftarAkun}
                          </NexusWorkspaceButton>
                        }
                        description={text.peranIniDapatDipilihKetika}
                        title={text.belumAdaAkunPadaPeran}
                      />
                    }
                    pagination={null}
                    rows={userRows}
                  />
                ) : null}

                {activeTab === "users" && !accountsKnown ? (
                  <NexusWorkspaceEmptyState
                    locale={locale}
                    description={fill(text.akunAndaBelumBerwenangMembaca, {
                      label: selectedRole.label,
                    })}
                    title={text.daftarAkunTidakDapatDibaca}
                  />
                ) : null}

                {activeTab === "info" ? (
                  <div className={styles.infoPanel}>
                    <dl className={styles.infoGrid}>
                      <div>
                        <dt>{text.jenisPeran}</dt>
                        <dd>
                          {selectedRole.kind === "SYSTEM"
                            ? "Bawaan BHT Nexus"
                            : "Dibuat administrator"}
                        </dd>
                      </div>
                      <div>
                        <dt>{text.status}</dt>
                        <dd>{text.aktifDanDapatDipilih}</dd>
                      </div>
                      <div>
                        <dt>{text.akunPadaPeranIni}</dt>
                        <dd>
                          {accountsKnown
                            ? fill(text.lengthAkun, {
                                length: accountsByRole.length,
                              })
                            : text.tidakDapatDibacaAkunAnda}
                        </dd>
                      </div>
                      <div>
                        <dt>{text.hakAksesAktif}</dt>
                        <dd>
                          {fill(text.lengthIzinPadaLength2Modul, {
                            length: selectedRole.permissions.length,
                            length2: modules.length,
                          })}
                        </dd>
                      </div>
                    </dl>

                    <ul className={styles.infoSummary}>
                      {roleAccessSummary(
                        text,
                        selectedRole.permissions,
                        modules,
                      ).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <div className={styles.infoForm}>
                      <label
                        className={styles.infoField}
                        htmlFor="role-detail-label"
                      >
                        <span>{text.namaPeran}</span>
                        <input
                          disabled={!canEditDetails || isSaving}
                          id="role-detail-label"
                          name="roleLabel"
                          onChange={(event) =>
                            updateDraft({ label: event.currentTarget.value })
                          }
                          type="text"
                          value={activeDraft.label}
                        />
                      </label>
                      <label
                        className={styles.infoField}
                        htmlFor="role-detail-description"
                      >
                        <span>{text.deskripsi}</span>
                        <textarea
                          disabled={!canEditDetails || isSaving}
                          id="role-detail-description"
                          name="roleDescription"
                          onChange={(event) =>
                            updateDraft({
                              description: event.currentTarget.value,
                            })
                          }
                          placeholder={text.belumAdaDeskripsi}
                          rows={3}
                          value={activeDraft.description}
                        />
                      </label>
                      <p className={styles.infoHint}>
                        {text.mengubahNamaPeranTidakMemutus}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              <footer className={styles.roleActions}>
                <div className={styles.roleActionsPrimary}>
                  {capabilities.canManageRoles ||
                  capabilities.canManageRolePermissions ? (
                    <NexusWorkspaceButton
                      disabled={
                        !isDirty || isSaving || !activeDraft.label.trim()
                      }
                      onClick={requestSave}
                      tone="primary"
                      type="button"
                    >
                      {isSaving ? "Menyimpan…" : text.simpanPerubahan}
                    </NexusWorkspaceButton>
                  ) : null}
                  {isDirty ? (
                    <span className={styles.dirtyHint}>
                      {text.adaPerubahanYangBelumDisimpan}
                    </span>
                  ) : null}
                </div>
                {hasSecondaryActions ? (
                  <div className={styles.roleActionsSecondary}>
                    {capabilities.canManageRoles ? (
                      <NexusWorkspaceButton
                        disabled={isSaving}
                        onClick={() =>
                          requestRoleForm({ duplicateRoleId: selectedRole.id })
                        }
                        type="button"
                      >
                        {text.duplikasiPeran}
                      </NexusWorkspaceButton>
                    ) : null}
                    {canRestoreSelectedRole ? (
                      <NexusWorkspaceButton
                        disabled={isSaving}
                        onClick={() => setPendingDialog({ kind: "restore" })}
                        type="button"
                      >
                        {text.pulihkanKeDefault}
                      </NexusWorkspaceButton>
                    ) : null}
                    {canManageSelectedRoleLifecycle ? (
                      <NexusWorkspaceButton
                        disabled={isSaving}
                        onClick={requestDeactivate}
                        tone="danger"
                        type="button"
                      >
                        {text.nonaktifkanPeran}
                      </NexusWorkspaceButton>
                    ) : null}
                  </div>
                ) : null}
              </footer>
            </>
          ) : (
            <NexusWorkspaceState
              description={text.pilihSalahSatuPeranPada}
              eyebrow={text.belumAdaPeranTerpilih}
              framed={false}
              title={text.pilihPeranLebihDahulu}
            />
          )}
        </section>
      </div>

      {formDrawer ? (
        <NexusRoleFormDrawer
          {...(duplicateSource
            ? {
                duplicateSource: {
                  ...duplicateSource,
                  description: duplicateSource.storedDescription,
                },
              }
            : {})}
          onClose={() => setFormDrawer(null)}
          onSubmit={submitRoleForm}
          roles={roles}
        />
      ) : null}

      {pendingDialog?.kind === "save" && selectedRole ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.periksaLagi}
          confirmLabel={text.simpanHakAkses}
          description={
            pendingDialog.accountCount === undefined
              ? fill(text.perubahanHakAksesBerlakuUntuk, {
                  label: selectedRole.label,
                })
              : fill(text.accountcountAkunMemakaiPeranLabel, {
                  accountCount: pendingDialog.accountCount,
                  label: selectedRole.label,
                })
          }
          onCancel={() => setPendingDialog(null)}
          onConfirm={() => {
            setPendingDialog(null);
            void applyDraft();
          }}
          title={text.simpanPerubahanHakAksesPeran}
          tone="warning"
        />
      ) : null}

      {pendingDialog?.kind === "restore" && selectedRole ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.batal}
          confirmLabel={text.pulihkanHakAkses}
          description={restoreDescription}
          onCancel={() => setPendingDialog(null)}
          onConfirm={() => {
            setPendingDialog(null);
            void restoreSelectedRole();
          }}
          title={text.pulihkanHakAksesKeBawaan}
          tone="warning"
        />
      ) : null}

      {pendingDialog?.kind === "deactivate" && selectedRole ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.batal}
          confirmLabel={text.nonaktifkanPeran}
          description={fill(text.peranLabelDikeluarkanDariDaftar, {
            label: selectedRole.label,
            value: isDirty ? ` ${text.unsavedRoleChangesDiscarded}` : "",
          })}
          onCancel={() => setPendingDialog(null)}
          onConfirm={() => {
            setPendingDialog(null);
            void deactivateSelectedRole();
          }}
          title={text.nonaktifkanPeranIni}
          tone="danger"
        />
      ) : null}

      {pendingDialog?.kind === "assigned-role" && selectedRole ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.kembali}
          confirmLabel={text.lihatPengguna}
          description={fill(text.countAkunMasihMemakaiPeran, {
            count: pendingDialog.count,
            label: selectedRole.label,
          })}
          onCancel={() => setPendingDialog(null)}
          onConfirm={() => {
            setPendingDialog(null);
            setActiveTab("users");
          }}
          title={text.peranMasihDigunakan}
          tone="warning"
        />
      ) : null}

      {pendingDialog?.kind === "discard" ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={pageText(locale).common.continueEditing}
          confirmLabel={pageText(locale).common.discardChanges}
          description={discardDescription}
          onCancel={() => setPendingDialog(null)}
          onConfirm={() => {
            const target = pendingDialog;
            setPendingDialog(null);
            proceedAfterDiscard(target.nextAction);
          }}
          title={text.buangPerubahanPeran}
          tone="warning"
        />
      ) : null}

      <output aria-live="polite" className={styles.announcement}>
        {announcement}
      </output>
    </NexusWorkspacePage>
  );
}
