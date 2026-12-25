"use client";

import { ANNOUNCEMENT_VISIBLE_MS } from "@configs/limits";
import { useEffect, useMemo, useState } from "react";
import { DashboardShellIcon } from "@/components/shell/dashboard-shell-icons";
import {
  type NexusAdministrationCapabilities,
  nexusCanOpenRoleManagement,
} from "@/components/shell/workspace-access";
import { NexusWorkspaceBreadcrumb } from "@/components/workspace/workspace-breadcrumb";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import {
  displayRecordId,
  personInitials,
} from "@/components/workspace/workspace-format";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import {
  useNexusWorkspaceNavigation,
  useNexusWorkspaceUnsavedChanges,
} from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { workspaceHref } from "@/i18n/nexus-routes";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import {
  type NexusPermissionId,
  type NexusPermissionMode,
  nexusAccessModules,
  nexusAccountOverrides,
  nexusEffectiveAccess,
  nexusRoleHasUsableBaseline,
  resolveNexusRole,
} from "@/shared/access-policy/access-policy";
import {
  type NexusAccountOverrideDraft,
  useNexusAccessPolicySession,
} from "@/shared/access-policy/access-policy-session";
import {
  type AccessPolicyText,
  accessPolicyText,
} from "@/shared/access-policy/access-policy-text";
import { NexusAccessStateBadge } from "@/shared/access-policy/access-state";
import type { NexusPermissionMatrixModule } from "@/shared/access-policy/role-server";
import styles from "@/shared/access-policy/user-access.module.css";
import { useNexusAccountSession } from "@/shared/account-session/account-session";
import { accountsText } from "@/shared/accounts/accounts-text";
import {
  administrationRelationshipLabel,
  resolveAdministrationRelationship,
} from "@/shared/accounts/administration-relationship";
import { administrationText } from "@/shared/accounts/administration-text";
import { useNexusProfileDirectory } from "@/shared/accounts/current-profile";
import { useNexusMemberSession } from "@/shared/member-session/member-session";

type NexusUserAccessProps = {
  capabilities: NexusAdministrationCapabilities;
  initialAccountId?: string;
  modules?: readonly NexusPermissionMatrixModule[];
  /**
   * Server store of the special access. When provided, a new adjustment applies on the page after
   * the server accepts it.
   */
  onSaveOverrides?: (
    accountId: string,
    drafts: readonly NexusAccountOverrideDraft[],
  ) => Promise<void>;
};

type PendingDialog = { kind: "reset" };

type AccessFilterId = "active" | "adjusted" | "all" | "inactive";

const modeOptions = (
  text: AccessPolicyText,
): readonly {
  hint: string;
  label: string;
  value: NexusPermissionMode;
}[] => [
  { hint: text.mengikutiPeran, label: text.ikutiPeran, value: "INHERIT" },
  { hint: text.tambahanKhususAkunIni, label: text.tambahkan, value: "GRANT" },
  { hint: text.dibatasiKhususAkunIni, label: text.batasi, value: "DENY" },
];

function ChevronIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

export function NexusUserAccess({
  capabilities,
  initialAccountId,
  modules,
  onSaveOverrides,
}: NexusUserAccessProps) {
  const locale = useLocale();
  const text = accessPolicyText(locale);
  const moduleList = modules ?? nexusAccessModules(locale);
  const navigate = useNexusWorkspaceNavigation();
  const { overrides, replaceAccountOverrides, roles } =
    useNexusAccessPolicySession();
  const { accounts } = useNexusAccountSession();
  const profilesByAccountId = useNexusProfileDirectory();
  const { records: memberRecords } = useNexusMemberSession();
  const [draft, setDraft] = useState<Record<string, NexusPermissionMode>>({});
  const [pendingDialog, setPendingDialog] = useState<PendingDialog | null>(
    null,
  );
  const [announcement, setAnnouncement] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [filter, setFilter] = useState<AccessFilterId>("all");
  const [openModules, setOpenModules] = useState<string[] | null>(null);

  const account = accounts.find(
    (candidate) => candidate.id === initialAccountId,
  );
  const profile = account ? profilesByAccountId.get(account.id) : undefined;
  const personName =
    profile?.displayName ?? account?.displayName ?? text.pengguna;
  const storedModes = useMemo(() => {
    const modes: Record<string, NexusPermissionMode> = {};
    if (!account) return modes;
    for (const override of nexusAccountOverrides(overrides, account.id)) {
      modes[override.permissionId] = override.mode;
    }
    return modes;
  }, [account, overrides]);

  const memberDirectory = useMemo(
    () =>
      memberRecords.map((member) => ({
        assignment: member.coeAssignment,
        id: member.id,
        name: member.name,
      })),
    [memberRecords],
  );

  useEffect(() => {
    if (!announcement) return;
    const timeoutId = window.setTimeout(
      () => setAnnouncement(""),
      ANNOUNCEMENT_VISIBLE_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [announcement]);

  const role = resolveNexusRole(account?.roleId, roles);
  const hasUsableRoleBaseline = nexusRoleHasUsableBaseline(role);
  const roleGrants = useMemo(
    () =>
      new Set(
        hasUsableRoleBaseline && role.kind === "KNOWN"
          ? role.role.permissions
          : [],
      ),
    [hasUsableRoleBaseline, role],
  );

  function modeFor(permissionId: NexusPermissionId): NexusPermissionMode {
    return draft[permissionId] ?? storedModes[permissionId] ?? "INHERIT";
  }

  const groups = moduleList.map((module) => {
    const rows = module.permissions.map((permission) => {
      const mode = modeFor(permission.id);
      const baseline = roleGrants.has(permission.id);
      return {
        baseline,
        effective: nexusEffectiveAccess(hasUsableRoleBaseline, baseline, mode),
        label: text.actions[permission.action].label,
        mode,
        name: `${module.label} — ${text.actions[permission.action].label}`,
        permissionId: permission.id,
      };
    });
    return { module, rows };
  });

  const allRows = groups.flatMap((group) => group.rows);
  const adjustedCount = allRows.filter((row) => row.mode !== "INHERIT").length;
  const grantedCount = allRows.filter((row) => row.mode === "GRANT").length;
  const deniedCount = allRows.filter((row) => row.mode === "DENY").length;
  const effectiveCount = allRows.filter((row) => row.effective === true).length;
  const inactiveCount = allRows.filter((row) => row.effective === false).length;

  const isDirty = Object.entries(draft).some(
    ([permissionId, mode]) => (storedModes[permissionId] ?? "INHERIT") !== mode,
  );

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.buangDanKeluar,
    description: text.perubahanHakAksesYangBelum2,
    isDirty: Boolean(account) && isDirty,
    title: text.buangPerubahanHakAkses,
  });

  const filterCounts: Record<AccessFilterId, number> = {
    active: effectiveCount,
    adjusted: adjustedCount,
    all: allRows.length,
    inactive: inactiveCount,
  };

  const visibleGroups = groups
    .map((group) => ({
      module: group.module,
      rows: group.rows.filter((row) =>
        filter === "adjusted"
          ? row.mode !== "INHERIT"
          : filter === "active"
            ? row.effective === true
            : filter === "inactive"
              ? row.effective === false
              : true,
      ),
      total: group.rows.length,
    }))
    .filter((group) => group.rows.length > 0);

  const adjustedModuleIds = groups
    .filter((group) => group.rows.some((row) => row.mode !== "INHERIT"))
    .map((group) => group.module.id);
  const fallbackOpenModules =
    adjustedModuleIds.length > 0
      ? adjustedModuleIds
      : visibleGroups.slice(0, 1).map((group) => group.module.id);
  const expandedModules = openModules ?? fallbackOpenModules;
  const allExpanded =
    visibleGroups.length > 0 &&
    visibleGroups.every((group) => expandedModules.includes(group.module.id));

  if (!account) {
    return (
      <NexusWorkspacePage
        description={text.sesuaikanHakAksesSatuAkun}
        descriptionId="user-access-not-found-description"
        title={text.aksesKhususPengguna}
        titleId="user-access-not-found-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceButton
              onClick={() => navigate(workspaceHref(locale, "administration"))}
              type="button"
            >
              {text.kembaliKeDaftarAkun}
            </NexusWorkspaceButton>
          }
          description={text.akunPadaTautanIniSudah}
          eyebrow={text.konteksTautanTidakTersedia}
          title={text.akunTidakDitemukan}
          tone="danger"
        />
      </NexusWorkspacePage>
    );
  }

  const relationship = resolveAdministrationRelationship(
    account,
    memberDirectory,
    accounts,
  );
  const roleLabel =
    role.kind === "KNOWN"
      ? role.role.label
      : role.kind === "UNKNOWN"
        ? text.roleNeedsReview
        : text.roleUnassigned;
  const canEdit = capabilities.canManageUserOverrides && hasUsableRoleBaseline;
  /*
   * Role assignment and the Roles page belong to other capabilities, so their actions are only
   * offered when that authority exists.
   */
  const canAssignAccountRole = capabilities.canManageAccess;
  const canOpenRoleManagement = nexusCanOpenRoleManagement(capabilities);

  function toggleModule(moduleId: string) {
    setOpenModules(
      expandedModules.includes(moduleId)
        ? expandedModules.filter((id) => id !== moduleId)
        : [...expandedModules, moduleId],
    );
  }

  function applyFilter(next: AccessFilterId) {
    setFilter(next);
    setOpenModules(
      next === "all"
        ? null
        : groups
            .filter((group) =>
              group.rows.some((row) =>
                next === "adjusted"
                  ? row.mode !== "INHERIT"
                  : next === "active"
                    ? row.effective === true
                    : row.effective === false,
              ),
            )
            .map((group) => group.module.id),
    );
  }

  /** Saves all adjustments of the account; an empty list means back to the role. */
  async function storeOverrides(
    accountId: string,
    drafts: readonly NexusAccountOverrideDraft[],
  ) {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError("");
    try {
      await onSaveOverrides?.(accountId, drafts);
      replaceAccountOverrides(accountId, drafts);
      setDraft({});
      setAnnouncement(
        drafts.length === 0
          ? fill(text.aksesPersonnameKembaliMengikutiPeran, { personName })
          : fill(text.aksesKhususPersonnameDisimpan, {
              count: drafts.length,
              personName,
            }),
      );
    } catch (caughtError) {
      setSaveError(
        caughtError instanceof Error
          ? caughtError.message
          : text.aksesKhususBelumDapatDisimpan,
      );
    } finally {
      setIsSaving(false);
    }
  }

  function saveOverrides() {
    if (!account || !canEdit) return;
    const drafts: NexusAccountOverrideDraft[] = [];
    for (const row of allRows) {
      if (row.mode === "INHERIT") continue;
      drafts.push({ mode: row.mode, permissionId: row.permissionId });
    }
    void storeOverrides(account.id, drafts);
  }

  return (
    <NexusWorkspacePage
      description={text.sesuaikanHakAksesSatuAkun}
      descriptionId="user-access-description"
      title={text.aksesKhususPengguna}
      titleId="user-access-title"
    >
      <NexusWorkspaceBreadcrumb
        locale={locale}
        current={text.aksesKhususPengguna}
        onNavigate={navigate}
        trail={[
          {
            href: workspaceHref(locale, "administration"),
            label: text.administrasi,
          },
        ]}
      />

      <div className={styles.overview}>
        <section className={styles.identityCard}>
          <div className={styles.identityHead}>
            <span aria-hidden="true" className={styles.identityAvatar}>
              {profile?.initials ?? personInitials(personName)}
            </span>
            <div className={styles.identityCopy}>
              <h3>{personName}</h3>
              <p>{account.email}</p>
              <small title={account.id}>{displayRecordId(account.id)}</small>
            </div>
            <span
              className={styles.identityStatus}
              data-status={account.status}
            >
              {accountsText(locale).statusLabels[account.status]}
            </span>
          </div>
          <dl className={styles.identityMeta}>
            <div>
              <dt>{text.peran2}</dt>
              <dd>
                <strong data-unknown={role.kind !== "KNOWN"}>
                  {roleLabel}
                </strong>
                {role.kind === "KNOWN" && canOpenRoleManagement ? (
                  <button
                    className={styles.identityLink}
                    onClick={() =>
                      navigate(
                        `${workspaceHref(locale, "administration/roles")}?role=${encodeURIComponent(role.role.id)}`,
                      )
                    }
                    type="button"
                  >
                    {text.lihatHakAksesPeran}
                  </button>
                ) : null}
              </dd>
            </div>
            <div>
              <dt>{text.hubunganAnggota2}</dt>
              <dd>
                <strong>
                  {relationship.kind === "LINKED"
                    ? relationship.member.name
                    : administrationRelationshipLabel(
                        administrationText(locale),
                        relationship,
                      )}
                </strong>
                {relationship.kind === "LINKED" ? (
                  <small>{relationship.member.assignment}</small>
                ) : null}
              </dd>
            </div>
            <div>
              <dt>{text.akunDiperbarui}</dt>
              <dd>
                <strong>{account.updatedAt}</strong>
              </dd>
            </div>
          </dl>
        </section>

        <section className={styles.summaryCard}>
          <header>
            <h3>{text.ringkasanAkses}</h3>
            <p>
              {hasUsableRoleBaseline
                ? fill(text.aksesDasarMengikutiPeranRolelabel, { roleLabel })
                : text.hasilAksesBelumDapatDihitung}
            </p>
          </header>
          <dl className={styles.summaryStats}>
            <div data-tone="effective">
              <dt>
                {hasUsableRoleBaseline ? text.izinAktif : text.hasilAkses}
              </dt>
              <dd>
                {hasUsableRoleBaseline ? (
                  <>
                    {effectiveCount}
                    <span className={styles.summaryUnit}>
                      {fill(text.dariLength, { length: allRows.length })}
                    </span>
                  </>
                ) : (
                  <span className={styles.summaryUnit}>
                    {text.belumDapatDihitung}
                  </span>
                )}
              </dd>
            </div>
            <div data-tone="adjusted">
              <dt>{text.penyesuaian}</dt>
              <dd>{adjustedCount}</dd>
            </div>
            <div data-tone="grant">
              <dt>{text.tambahan}</dt>
              <dd>{grantedCount}</dd>
            </div>
            <div data-tone="deny">
              <dt>{text.dibatasi}</dt>
              <dd>{deniedCount}</dd>
            </div>
          </dl>
        </section>
      </div>

      {hasUsableRoleBaseline ? null : (
        <div className={styles.roleWarning}>
          <NexusWorkspaceNotice tone="danger">
            {role.kind === "UNKNOWN"
              ? text.peranYangTersimpanPadaAkun
              : role.kind === "KNOWN"
                ? fill(text.peranLabelSudahNonaktifDan, {
                    label: role.role.label,
                  })
                : text.akunIniBelumMempunyaiPeran}{" "}
            {text.penyesuaianYangSudahTersimpanTetap}
            {canAssignAccountRole ? null : text.peranAktifPerluDitetapkanOleh}
          </NexusWorkspaceNotice>
          {canAssignAccountRole ? (
            <NexusWorkspaceButton
              onClick={() =>
                navigate(
                  `${workspaceHref(locale, "administration")}?account=${encodeURIComponent(account.id)}`,
                )
              }
              type="button"
            >
              {text.tetapkanPeranAkun}
            </NexusWorkspaceButton>
          ) : null}
        </div>
      )}

      <section
        className={styles.matrixCard}
        data-unresolved={!hasUsableRoleBaseline || undefined}
      >
        <header className={styles.matrixToolbar}>
          <fieldset className={styles.filterGroup}>
            <legend className={styles.visuallyHidden}>
              {text.saringDaftarIzin}
            </legend>
            {(
              [
                { id: "all", label: text.semuaIzin },
                { id: "adjusted", label: text.penyesuaian },
                ...(hasUsableRoleBaseline
                  ? ([
                      { id: "active", label: text.aktif },
                      { id: "inactive", label: text.nonaktif },
                    ] as const)
                  : []),
              ] as const
            ).map((option) => (
              <button
                aria-pressed={filter === option.id}
                className={styles.filterChip}
                key={option.id}
                onClick={() => applyFilter(option.id)}
                type="button"
              >
                {option.label}
                <span>{filterCounts[option.id]}</span>
              </button>
            ))}
          </fieldset>
          <button
            className={styles.expandToggle}
            onClick={() =>
              setOpenModules(
                allExpanded
                  ? []
                  : visibleGroups.map((group) => group.module.id),
              )
            }
            type="button"
          >
            {allExpanded ? text.tutupSemuaModul : text.bukaSemuaModul}
          </button>
        </header>

        {visibleGroups.length === 0 ? (
          <div className={styles.matrixEmpty}>
            <strong>{text.tidakAdaIzinPadaSaringan}</strong>
            <p>{text.pilihSaringanLainUntukMelihat}</p>
            <NexusWorkspaceButton
              onClick={() => applyFilter("all")}
              type="button"
            >
              {text.tampilkanSemuaIzin}
            </NexusWorkspaceButton>
          </div>
        ) : (
          <>
            <div aria-hidden="true" className={styles.columnHeader}>
              <span>{text.izin}</span>
              <span>{text.dariPeran}</span>
              <span>{text.penyesuaianAkun}</span>
              <span>{text.hasilAkhir}</span>
            </div>

            <div className={styles.moduleList}>
              {visibleGroups.map((group) => {
                const isOpen = expandedModules.includes(group.module.id);
                const moduleAdjusted = group.rows.filter(
                  (row) => row.mode !== "INHERIT",
                ).length;
                const moduleActive = group.rows.filter(
                  (row) => row.effective === true,
                ).length;
                const panelId = `access-module-${group.module.id}`;
                return (
                  <div className={styles.moduleSection} key={group.module.id}>
                    <button
                      aria-controls={panelId}
                      aria-expanded={isOpen}
                      className={styles.moduleHeader}
                      onClick={() => toggleModule(group.module.id)}
                      type="button"
                    >
                      <span aria-hidden="true" className={styles.moduleIcon}>
                        <DashboardShellIcon name={group.module.icon} />
                      </span>
                      <span className={styles.moduleCopy}>
                        <strong>{group.module.label}</strong>
                        <small>{group.module.description}</small>
                      </span>
                      <span className={styles.moduleMeta}>
                        <span className={styles.moduleCount}>
                          {hasUsableRoleBaseline
                            ? fill(text.jumlahAktif, {
                                active: moduleActive,
                                total: group.rows.length,
                              })
                            : text.belumDapatDihitung}
                        </span>
                        {moduleAdjusted > 0 ? (
                          <span className={styles.moduleAdjusted}>
                            {fill(text.jumlahPenyesuaian, {
                              count: moduleAdjusted,
                            })}
                          </span>
                        ) : null}
                      </span>
                      <span aria-hidden="true" className={styles.moduleChevron}>
                        <ChevronIcon />
                      </span>
                    </button>

                    <div
                      className={styles.moduleRows}
                      data-open={isOpen}
                      id={panelId}
                    >
                      {group.rows.map((row) => (
                        <div
                          className={styles.permissionRow}
                          data-mode={row.mode}
                          key={row.permissionId}
                        >
                          <span className={styles.permissionLabel}>
                            {row.label}
                          </span>
                          <span className={styles.baselineCell}>
                            <small>{text.dariPeran}</small>
                            <NexusAccessStateBadge
                              size="small"
                              state={
                                hasUsableRoleBaseline
                                  ? row.baseline
                                    ? "ACTIVE"
                                    : "INACTIVE"
                                  : "UNRESOLVED"
                              }
                            />
                          </span>
                          <span
                            aria-label={fill(text.penyesuaianName, {
                              name: row.name,
                            })}
                            className={styles.modeControl}
                            role="radiogroup"
                          >
                            {modeOptions(text).map((option) => (
                              <label
                                className={styles.modeOption}
                                data-mode={option.value}
                                data-selected={row.mode === option.value}
                                key={option.value}
                              >
                                <input
                                  checked={row.mode === option.value}
                                  disabled={!canEdit || isSaving}
                                  name={`mode-${row.permissionId}`}
                                  onChange={() =>
                                    setDraft((current) => ({
                                      ...current,
                                      [row.permissionId]: option.value,
                                    }))
                                  }
                                  type="radio"
                                  value={option.value}
                                />
                                <span aria-hidden="true">{option.label}</span>
                                <span className={styles.visuallyHidden}>
                                  {`${row.name}: ${option.hint}`}
                                </span>
                              </label>
                            ))}
                          </span>
                          <span className={styles.effectiveCell}>
                            <small>{text.hasilAkhir}</small>
                            <NexusAccessStateBadge
                              state={
                                row.effective === null
                                  ? "UNRESOLVED"
                                  : row.effective
                                    ? "ACTIVE"
                                    : "INACTIVE"
                              }
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {saveError ? (
        <div className={styles.saveError} role="alert">
          <NexusWorkspaceNotice tone="danger">{saveError}</NexusWorkspaceNotice>
        </div>
      ) : null}

      {canEdit ? (
        <footer className={styles.actionBar}>
          <div className={styles.actionsMeta}>
            <strong>
              {fill(text.jumlahPenyesuaianAktif, { count: adjustedCount })}
            </strong>
            <span data-dirty={isDirty}>
              {isDirty
                ? text.adaPerubahanYangBelumDisimpan
                : text.semuaPerubahanTersimpan}
            </span>
          </div>
          <div className={styles.actionsButtons}>
            <NexusWorkspaceButton
              disabled={adjustedCount === 0 || isSaving}
              onClick={() => setPendingDialog({ kind: "reset" })}
              type="button"
            >
              {text.resetKePeran}
            </NexusWorkspaceButton>
            <NexusWorkspaceButton
              disabled={!isDirty || isSaving}
              onClick={saveOverrides}
              tone="primary"
              type="button"
            >
              {isSaving ? pageText(locale).common.saving : text.simpanPerubahan}
            </NexusWorkspaceButton>
          </div>
        </footer>
      ) : null}

      {pendingDialog?.kind === "reset" ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.batal}
          confirmLabel={text.resetKePeran}
          description={text.aksesKhususPenggunaAkanDihapus}
          onCancel={() => setPendingDialog(null)}
          onConfirm={() => {
            setPendingDialog(null);
            void storeOverrides(account.id, []);
          }}
          title={text.hapusSeluruhAksesKhususAkun}
          tone="warning"
        />
      ) : null}

      <output aria-live="polite" className={styles.announcement}>
        {announcement}
      </output>
    </NexusWorkspacePage>
  );
}
