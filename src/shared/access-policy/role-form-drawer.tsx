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
import { fill } from "@/i18n/fill";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import type { NexusRoleRecord } from "@/shared/access-policy/access-policy";
import type { NexusRoleDraftInput } from "@/shared/access-policy/access-policy-session";
import { accessPolicyText } from "@/shared/access-policy/access-policy-text";
import styles from "@/shared/access-policy/role-management.module.css";

type NexusRoleFormDrawerProps = {
  duplicateSource?: NexusRoleRecord;
  onClose: () => void;
  /** Saves the role; returns a message when the service rejects it. */
  onSubmit: (input: NexusRoleDraftInput) => Promise<string | undefined>;
  roles: readonly NexusRoleRecord[];
};

type RoleDraft = {
  copyFromRoleId: string;
  description: string;
  label: string;
};

const BLANK_SOURCE = "blank";

export function NexusRoleFormDrawer({
  duplicateSource,
  onClose,
  onSubmit,
  roles,
}: NexusRoleFormDrawerProps) {
  const locale = useLocale();
  const text = accessPolicyText(locale);
  const startingDraft: RoleDraft = duplicateSource
    ? {
        copyFromRoleId: duplicateSource.id,
        description: duplicateSource.description,
        label: fill(text.salinanLabel, { label: duplicateSource.label }),
      }
    : { copyFromRoleId: BLANK_SOURCE, description: "", label: "" };
  const [draft, setDraft] = useState(startingDraft);
  const [error, setError] = useState("");
  const [discardConfirmationOpen, setDiscardConfirmationOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const draftIsDirty = (Object.keys(startingDraft) as (keyof RoleDraft)[]).some(
    (field) => draft[field] !== startingDraft[field],
  );
  const sourceRole = roles.find((role) => role.id === draft.copyFromRoleId);

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.buangDanKeluar,
    description: duplicateSource
      ? text.isianDuplikasiPeranBelumDisimpan
      : text.isianPeranBaruBelumDisimpan,
    isDirty: draftIsDirty,
    title: duplicateSource
      ? text.buangIsianDuplikasiPeran
      : text.buangIsianPeranBaru,
  });

  function requestClose() {
    if (draftIsDirty) {
      setDiscardConfirmationOpen(true);
      return;
    }
    onClose();
  }

  async function submitRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    if (!draft.label.trim()) {
      setError(text.namaPeranWajibDiisi);
      return;
    }
    setIsSubmitting(true);
    const submitError = await onSubmit({
      ...(sourceRole ? { copyFromRoleId: sourceRole.id } : {}),
      description: draft.description,
      label: draft.label,
    });
    setIsSubmitting(false);
    if (submitError) setError(submitError);
  }

  return (
    <>
      <NexusWorkspaceDrawer
        closeLabel={
          duplicateSource ? text.tutupDuplikasiPeran : text.tutupTambahPeran
        }
        description={
          duplicateSource
            ? text.salinanMemakaiHakAksesBawaan
            : text.peranBaruMenampungHakAkses
        }
        eyebrow={text.peranHakAkses}
        onClose={requestClose}
        title={duplicateSource ? text.duplikasiPeran : text.tambahPeran}
      >
        <form className={styles.roleForm} noValidate onSubmit={submitRole}>
          {duplicateSource ? (
            <NexusWorkspaceNotice>
              {text.salinanDariPeran} {duplicateSource.label}
              {text.beriNamaYangBerbedaSupaya}
            </NexusWorkspaceNotice>
          ) : null}

          <NexusWorkspaceFormField
            locale={locale}
            error={error}
            hint={text.namaPeranTampilPadaDaftar}
            id="role-form-label"
            label={text.namaPeran}
            name="label"
            onChange={(event) => {
              const label = event.currentTarget.value;
              setDraft((current) => ({ ...current, label }));
              setError("");
            }}
            placeholder={text.contohOperatorData}
            required
            type="text"
            value={draft.label}
            wide
          />

          <NexusWorkspaceFormField
            locale={locale}
            hint={text.jelaskanTanggungJawabPeranIni}
            id="role-form-description"
            label={text.deskripsi}
            name="description"
            onChange={(event) => {
              const description = event.currentTarget.value;
              setDraft((current) => ({ ...current, description }));
            }}
            placeholder={text.contohMengelolaKandidatDataDan}
            type="textarea"
            value={draft.description}
            wide
          />

          {duplicateSource ? null : (
            <NexusWorkspaceFormField
              locale={locale}
              hint={text.hakAksesBawaanTetapDapat}
              id="role-form-source"
              label={text.mulaiDari}
              name="copyFromRoleId"
              onChange={(event) => {
                const copyFromRoleId = event.currentTarget.value;
                setDraft((current) => ({ ...current, copyFromRoleId }));
              }}
              options={[
                { label: text.peranKosong, value: BLANK_SOURCE },
                ...roles.map((role) => ({
                  label: fill(text.salinHakAksesDariLabel, {
                    label: role.label,
                  }),
                  value: role.id,
                })),
              ]}
              type="select"
              value={draft.copyFromRoleId}
              wide
            />
          )}

          <footer className={styles.drawerFooter}>
            <NexusWorkspaceButton onClick={requestClose} type="button">
              {text.batal}
            </NexusWorkspaceButton>
            <NexusWorkspaceButton
              disabled={isSubmitting}
              tone="primary"
              type="submit"
            >
              {isSubmitting
                ? pageText(locale).common.saving
                : duplicateSource
                  ? text.duplikasiPeran
                  : text.tambahPeran}
            </NexusWorkspaceButton>
          </footer>
        </form>
      </NexusWorkspaceDrawer>

      {discardConfirmationOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.lanjutkanMengisi}
          confirmLabel={text.buangIsian}
          description={text.isianPeranYangBelumDisimpan}
          onCancel={() => setDiscardConfirmationOpen(false)}
          onConfirm={() => {
            setDiscardConfirmationOpen(false);
            onClose();
          }}
          title={text.buangIsianPeran}
          tone="warning"
        />
      ) : null}
    </>
  );
}
