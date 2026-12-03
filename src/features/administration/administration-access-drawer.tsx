"use client";

import { type FormEvent, useState } from "react";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import {
  type NexusAccessSummaryModule,
  nexusRoleAccessSummary,
  nexusRoleHasUsableBaseline,
  resolveNexusRole,
} from "@/features/access-policy/access-policy";
import styles from "@/features/administration/administration.module.css";
import type {
  NexusAdministrationAccount,
  NexusAdministrationRole,
} from "@/features/administration/administration-content";
import { administrationText } from "@/features/administration/administration-text";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";

type NexusAdministrationAccessDrawerProps = {
  /** Module catalogue for the role coverage summary; empty when unreadable. */
  accessModules: readonly NexusAccessSummaryModule[];
  account: NexusAdministrationAccount;
  allRoles: readonly NexusAdministrationRole[];
  onClose: () => void;
  onSave: (roleId: string) => Promise<void> | void;
  personName: string;
  roles: readonly NexusAdministrationRole[];
  specialAccessCount: number;
};

export function NexusAdministrationAccessDrawer({
  accessModules,
  account,
  allRoles,
  onClose,
  onSave,
  personName,
  roles,
  specialAccessCount,
}: NexusAdministrationAccessDrawerProps) {
  const locale = useLocale();
  const text = administrationText(locale);
  const initialRole = resolveNexusRole(account.roleId, allRoles);
  const roleIsAssignable =
    initialRole.kind === "KNOWN" &&
    roles.some((role) => role.id === initialRole.role.id);
  const [roleId, setRoleId] = useState(
    roleIsAssignable && initialRole.kind === "KNOWN" ? initialRole.role.id : "",
  );
  const [isDiscardConfirmationOpen, setIsDiscardConfirmationOpen] =
    useState(false);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const selectedRole = roles.find((role) => role.id === roleId);
  const roleWillChange = Boolean(
    selectedRole &&
      (initialRole.kind !== "KNOWN" || selectedRole.id !== initialRole.role.id),
  );
  const initialRoleId =
    roleIsAssignable && initialRole.kind === "KNOWN" ? initialRole.role.id : "";
  const isDirty = roleId !== initialRoleId;

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.buangDanKeluar,
    description: text.peranYangBaruDipilihBelum,
    isDirty,
    title: text.buangPerubahanPeranAkun,
  });

  function requestClose() {
    if (isDirty) {
      setIsDiscardConfirmationOpen(true);
      return;
    }
    onClose();
  }

  async function submitAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    if (!selectedRole) {
      setError(text.pilihPeranYangMasihBerlaku);
      return;
    }
    setIsSaving(true);
    try {
      await onSave(selectedRole.id);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : text.peranAkunTidakDapatDisimpan,
      );
      setIsSaving(false);
    }
  }

  return (
    <>
      <NexusWorkspaceDrawer
        closeLabel={text.tutupPerubahanAkses}
        description={text.tetapkanSatuPeranUtamaSesuai}
        eyebrow={text.peranHakAkses}
        onClose={requestClose}
        title={fill(text.ubahAksesPersonname, { personName })}
      >
        <form className={styles.accessForm} noValidate onSubmit={submitAccess}>
          {initialRole.kind === "UNASSIGNED" ? (
            <NexusWorkspaceNotice tone="danger">
              {text.akunIniBelumMemilikiPeran}
            </NexusWorkspaceNotice>
          ) : initialRole.kind === "UNKNOWN" ? (
            <NexusWorkspaceNotice tone="danger">
              {text.peranYangTersimpanTidakLagi}
            </NexusWorkspaceNotice>
          ) : initialRole.kind === "KNOWN" && !roleIsAssignable ? (
            <NexusWorkspaceNotice tone="danger">
              {text.peran} {initialRole.role.label}{" "}
              {text.sudahDinonaktifkanDanTidakDapat}
            </NexusWorkspaceNotice>
          ) : (
            <NexusWorkspaceNotice>
              {text.mengubahPeranTidakMengubahIdentitas}
            </NexusWorkspaceNotice>
          )}

          <NexusWorkspaceFormField
            locale={locale}
            error={error}
            id="administration-edit-role"
            label={text.peran}
            name="roleId"
            onChange={(event) => {
              setRoleId(event.currentTarget.value);
              setError("");
            }}
            options={roles.map((role) => ({
              label: role.label,
              value: role.id,
            }))}
            required
            type="select"
            value={roleId}
            wide
          />

          {selectedRole ? (
            <section className={styles.rolePreview}>
              <span>{text.cakupanPeran}</span>
              <h3>{selectedRole.label}</h3>
              <p>{selectedRole.description}</p>
              {accessModules.length > 0 ? (
                <ul>
                  {nexusRoleAccessSummary(
                    locale,
                    selectedRole,
                    accessModules,
                  ).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {specialAccessCount > 0 ? (
            <NexusWorkspaceNotice tone={roleWillChange ? "danger" : "info"}>
              {text.akunIniMemiliki} {specialAccessCount}{" "}
              {text.penyesuaianAksesKhususPenyesuaianTetap}
              {roleWillChange
                ? text.danDihitungUlangTerhadapPeran
                : nexusRoleHasUsableBaseline(initialRole)
                  ? text.danTetapDihitungTerhadapPeran
                  : text.danAkanDihitungKembaliSetelah}
            </NexusWorkspaceNotice>
          ) : null}

          <footer className={styles.drawerFooter}>
            <NexusWorkspaceButton
              disabled={isSaving}
              onClick={requestClose}
              type="button"
            >
              {text.batal}
            </NexusWorkspaceButton>
            <NexusWorkspaceButton
              disabled={isSaving}
              tone="primary"
              type="submit"
            >
              {isSaving ? "Menyimpan…" : text.simpanPerubahan}
            </NexusWorkspaceButton>
          </footer>
        </form>
      </NexusWorkspaceDrawer>

      {isDiscardConfirmationOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel="Lanjutkan menyunting"
          confirmLabel="Buang perubahan"
          description={text.peranYangBaruDipilihBelum2}
          onCancel={() => setIsDiscardConfirmationOpen(false)}
          onConfirm={() => {
            setIsDiscardConfirmationOpen(false);
            onClose();
          }}
          title={text.buangPerubahanPeranAkun}
          tone="warning"
        />
      ) : null}
    </>
  );
}
