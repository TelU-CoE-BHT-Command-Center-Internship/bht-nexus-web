"use client";

import { type FormEvent, useMemo, useState } from "react";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { displayRecordId } from "@/components/workspace/workspace-format";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import type {
  NexusAccountMemberRelationship,
  NexusAdministrationMemberOption,
} from "@/shared/accounts/administration-content";
import type { NexusResolvedAdministrationRelationship } from "@/shared/accounts/administration-relationship";
import { administrationText } from "@/shared/accounts/administration-text";
import styles from "./administration.module.css";

type RelationshipChoice = "" | "linked" | "non-member";

type NexusAdministrationRelationshipDrawerProps = {
  availableMembers: readonly NexusAdministrationMemberOption[];
  /** The Members directory is readable, so accounts can be linked to members. */
  membersReadable?: boolean;
  onClose: () => void;
  onSave: (
    relationship: NexusAccountMemberRelationship,
  ) => Promise<void> | void;
  personName: string;
  relationship: NexusResolvedAdministrationRelationship;
};

export function NexusAdministrationRelationshipDrawer({
  availableMembers,
  membersReadable = true,
  onClose,
  onSave,
  personName,
  relationship,
}: NexusAdministrationRelationshipDrawerProps) {
  const locale = useLocale();
  const text = administrationText(locale);
  const initialDraft = useMemo(
    () => ({
      choice:
        relationship.kind === "LINKED"
          ? ("linked" as const)
          : relationship.kind === "NON_MEMBER"
            ? ("non-member" as const)
            : ("" as const),
      memberId: relationship.kind === "LINKED" ? relationship.member.id : "",
    }),
    [relationship],
  );
  const [choice, setChoice] = useState<RelationshipChoice>(initialDraft.choice);
  const [memberId, setMemberId] = useState(initialDraft.memberId);
  const [error, setError] = useState("");
  const [discardConfirmationOpen, setDiscardConfirmationOpen] = useState(false);
  const [pendingRelationship, setPendingRelationship] =
    useState<NexusAccountMemberRelationship | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const draftIsDirty =
    choice !== initialDraft.choice || memberId !== initialDraft.memberId;
  const selectedMember = availableMembers.find(
    (member) => member.id === memberId,
  );

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.buangDanKeluar,
    description: text.pilihanHubunganAkunYangBelum,
    isDirty: draftIsDirty,
    title: text.buangPerubahanHubungan,
  });

  function requestClose() {
    if (draftIsDirty) {
      setDiscardConfirmationOpen(true);
      return;
    }
    onClose();
  }

  function submitRelationship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice) {
      setError(text.pilihHubunganAkunYangBenar);
      return;
    }
    if (choice === "linked" && !selectedMember) {
      setError(text.pilihAnggotaYangInginDitautkan);
      return;
    }
    setError("");
    setPendingRelationship(
      choice === "linked" && selectedMember
        ? { kind: "LINKED", memberId: selectedMember.id }
        : { kind: "NON_MEMBER" },
    );
  }

  return (
    <>
      <NexusWorkspaceDrawer
        closeLabel={text.tutupPerubahanHubunganAnggota}
        description={text.tentukanApakahAkunDitautkanKe}
        eyebrow={text.hubunganAnggota}
        onClose={requestClose}
        title={fill(text.kelolaHubunganPersonname, { personName })}
      >
        <form
          className={styles.accessForm}
          noValidate
          onSubmit={submitRelationship}
        >
          {relationship.kind === "CONFLICT" ? (
            <NexusWorkspaceNotice tone="danger">
              {relationship.conflictingAccountId
                ? fill(
                    text.hubunganBertentanganDenganAkunConflictingaccountid,
                    { conflictingAccountId: relationship.conflictingAccountId },
                  )
                : text.catatanHubunganAkunBelumKonsisten}
            </NexusWorkspaceNotice>
          ) : (
            <NexusWorkspaceNotice>
              {text.perubahanIniTidakMengubahIdentitas}
            </NexusWorkspaceNotice>
          )}

          <NexusWorkspaceNotice>
            {text.informasiPribadiMilikAkunTetap}
          </NexusWorkspaceNotice>

          <fieldset className={styles.relationshipChoices}>
            <legend>{text.hubunganAkun}</legend>
            <label
              data-disabled={!membersReadable || undefined}
              data-selected={choice === "linked" || undefined}
            >
              <input
                checked={choice === "linked"}
                disabled={!membersReadable}
                name="relationshipChoice"
                onChange={() => {
                  setChoice("linked");
                  setError("");
                }}
                type="radio"
                value="linked"
              />
              <span>
                <strong>{text.hubungkanKeAnggota}</strong>
                <small>{text.pilihSatuProfilAnggotaYang}</small>
              </span>
            </label>
            <label data-selected={choice === "non-member" || undefined}>
              <input
                checked={choice === "non-member"}
                name="relationshipChoice"
                onChange={() => {
                  setChoice("non-member");
                  setMemberId("");
                  setError("");
                }}
                type="radio"
                value="non-member"
              />
              <span>
                <strong>{text.tetapkanSebagaiAkunNonAnggota}</strong>
                <small>{text.gunakanHanyaKetikaPemilikAkun}</small>
              </span>
            </label>
          </fieldset>

          {membersReadable ? null : (
            <NexusWorkspaceNotice>
              {text.akunAndaBelumBerwenangMembaca}
            </NexusWorkspaceNotice>
          )}

          {choice === "linked" && membersReadable ? (
            <NexusWorkspaceFormField
              locale={locale}
              error={error}
              hint={text.satuProfilAnggotaHanyaDapat}
              id="administration-relationship-member"
              label={text.anggota}
              name="memberId"
              onChange={(event) => {
                setMemberId(event.currentTarget.value);
                setError("");
              }}
              options={availableMembers.map((member) => ({
                label: `${member.name} — ${displayRecordId(member.id)}`,
                value: member.id,
              }))}
              required
              type="select"
              value={memberId}
              wide
            />
          ) : error ? (
            <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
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
              {isSaving ? pageText(locale).common.saving : text.tinjauPerubahan}
            </NexusWorkspaceButton>
          </footer>
        </form>
      </NexusWorkspaceDrawer>

      {pendingRelationship ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.kembali}
          confirmLabel={text.simpanHubungan}
          description={
            pendingRelationship.kind === "LINKED" && selectedMember
              ? fill(text.personnameAkanDitautkanKeName, {
                  personName,
                  name: selectedMember.name,
                })
              : fill(text.personnameAkanDitetapkanSebagaiAkun, { personName })
          }
          onCancel={() => setPendingRelationship(null)}
          onConfirm={() => {
            const relationshipToSave = pendingRelationship;
            setPendingRelationship(null);
            setIsSaving(true);
            Promise.resolve()
              .then(() => onSave(relationshipToSave))
              .catch((caughtError: unknown) => {
                setError(
                  caughtError instanceof Error
                    ? caughtError.message
                    : text.hubunganAkunTidakDapatDisimpan,
                );
                setIsSaving(false);
              });
          }}
          title={text.simpanPerubahanHubungan}
          tone="warning"
        />
      ) : null}

      {discardConfirmationOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.lanjutkanMengisi}
          confirmLabel={text.buangPerubahan}
          description={text.pilihanHubunganAkunYangBelum2}
          onCancel={() => setDiscardConfirmationOpen(false)}
          onConfirm={onClose}
          title={text.buangPerubahanHubungan}
        />
      ) : null}
    </>
  );
}
