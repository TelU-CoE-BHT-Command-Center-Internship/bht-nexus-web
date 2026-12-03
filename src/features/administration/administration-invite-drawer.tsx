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
import {
  type NexusAccessSummaryModule,
  nexusRoleAccessSummary,
} from "@/features/access-policy/access-policy";
import type { NexusAccountInvitationInput } from "@/features/accounts/account-directory";
import styles from "@/features/administration/administration.module.css";
import type {
  NexusAdministrationMemberOption,
  NexusAdministrationRole,
} from "@/features/administration/administration-content";
import { NexusAdministrationIcon } from "@/features/administration/administration-icons";
import {
  type AdministrationText,
  administrationText,
} from "@/features/administration/administration-text";
import { useLocale } from "@/i18n/use-locale";

type NexusAdministrationInviteDrawerProps = {
  /** Module catalogue for the role coverage summary; empty when unreadable. */
  accessModules: readonly NexusAccessSummaryModule[];
  accountEmails: readonly string[];
  availableMembers: readonly NexusAdministrationMemberOption[];
  initialMemberId?: string;
  /** The Members directory is readable, so accounts can be linked to members. */
  membersReadable?: boolean;
  onClose: () => void;
  onInvite: (input: NexusAccountInvitationInput) => Promise<string> | string;
  onViewAccount: (accountId: string) => void;
  roles: readonly NexusAdministrationRole[];
};

type InviteDraft = {
  displayName: string;
  email: string;
  memberChoice: "" | "no" | "yes";
  memberId: string;
  roleId: string;
};

type InviteErrors = Partial<Record<keyof InviteDraft | "submit", string>>;

type CreatedInvitationSummary = {
  member?: NexusAdministrationMemberOption;
  role: NexusAdministrationRole;
};

const initialDraft: InviteDraft = {
  displayName: "",
  email: "",
  memberChoice: "",
  memberId: "",
  roleId: "",
};

const workflowLabels = (text: AdministrationText) => [
  text.stepIdentity,
  text.hubunganAnggota,
  text.peran,
  text.stepReview,
];

function normalizedEmail(value: string) {
  return value.trim().toLocaleLowerCase("id-ID");
}

export function NexusAdministrationInviteDrawer({
  accessModules,
  accountEmails,
  availableMembers,
  initialMemberId,
  membersReadable = true,
  onClose,
  onInvite,
  onViewAccount,
  roles,
}: NexusAdministrationInviteDrawerProps) {
  const locale = useLocale();
  const text = administrationText(locale);
  const initialMember = availableMembers.find(
    (member) => member.id === initialMemberId,
  );
  const startingDraft = useMemo(
    () =>
      initialMember
        ? {
            ...initialDraft,
            displayName: initialMember.name,
            memberChoice: "yes" as const,
            memberId: initialMember.id,
          }
        : initialDraft,
    [initialMember],
  );
  const [draft, setDraft] = useState(startingDraft);
  const [errors, setErrors] = useState<InviteErrors>({});
  const [step, setStep] = useState(1);
  const [createdAccountId, setCreatedAccountId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [discardConfirmationOpen, setDiscardConfirmationOpen] = useState(false);
  const [createdSummary, setCreatedSummary] =
    useState<CreatedInvitationSummary | null>(null);
  const selectedMember = availableMembers.find(
    (member) => member.id === draft.memberId,
  );
  const selectedRole = roles.find((role) => role.id === draft.roleId);
  const normalizedAccountEmails = useMemo(
    () => accountEmails.map(normalizedEmail),
    [accountEmails],
  );
  const workflow = workflowLabels(text).map((label, index) => ({
    active: !createdAccountId && step === index + 1,
    complete: Boolean(createdAccountId) || step > index + 1,
    label,
    number: index + 1,
  }));
  const draftIsDirty = Object.entries(draft).some(
    ([field, value]) =>
      value !== startingDraft[field as keyof typeof startingDraft],
  );

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.buangDanKeluar,
    description: text.identitasHubunganAnggotaDanPeran,
    isDirty: draftIsDirty && !createdAccountId,
    title: text.buangDraftUndangan,
  });

  function requestClose() {
    if (!createdAccountId && draftIsDirty) {
      setDiscardConfirmationOpen(true);
      return;
    }
    onClose();
  }

  function updateDraft<Field extends keyof InviteDraft>(
    field: Field,
    value: InviteDraft[Field],
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({
      ...current,
      [field]: undefined,
      submit: undefined,
    }));
  }

  function validateStep(currentStep: number) {
    const nextErrors: InviteErrors = {};

    if (currentStep === 1) {
      const email = normalizedEmail(draft.email);
      if (!email) {
        nextErrors.email = text.emailUntukMasukWajibDiisi;
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        nextErrors.email = text.gunakanAlamatEmailYangValid;
      } else if (normalizedAccountEmails.includes(email)) {
        nextErrors.email = text.emailIniSudahDigunakanOleh;
      }
    }

    if (currentStep === 2) {
      if (!draft.memberChoice) {
        nextErrors.memberChoice = text.pilihApakahAkunIniPerlu;
      } else if (draft.memberChoice === "yes" && !draft.memberId) {
        nextErrors.memberId = text.pilihAnggotaYangInginDitautkan;
      }
    }

    if (currentStep === 3 && !draft.roleId) {
      nextErrors.roleId = text.pilihPeranUntukAkunIni;
    }

    setErrors(nextErrors);
    const firstField = Object.keys(nextErrors)[0];
    if (firstField) {
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`[name="${firstField}"]`)?.focus(),
      );
    }
    return Object.keys(nextErrors).length === 0;
  }

  function advance() {
    if (!validateStep(step)) return;
    setStep((current) => Math.min(current + 1, 4));
  }

  async function submitInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    if (step < 4) {
      advance();
      return;
    }

    if (!selectedRole) {
      setErrors({ submit: text.peranTidakLagiTersediaPilih });
      setStep(3);
      return;
    }

    let accountId = "";
    setIsSubmitting(true);
    try {
      accountId = await onInvite({
        displayName: draft.displayName.trim(),
        email: normalizedEmail(draft.email),
        relationship:
          draft.memberChoice === "yes" && selectedMember
            ? { kind: "LINKED", memberId: selectedMember.id }
            : { kind: "NON_MEMBER" },
        roleId: selectedRole.id,
      });
    } catch (caughtError) {
      setErrors({
        submit:
          caughtError instanceof Error
            ? caughtError.message
            : text.undanganTidakDapatDibuat,
      });
      return;
    } finally {
      setIsSubmitting(false);
    }
    setCreatedSummary({
      member: draft.memberChoice === "yes" ? selectedMember : undefined,
      role: selectedRole,
    });
    setCreatedAccountId(accountId);
  }

  return (
    <>
      <NexusWorkspaceDrawer
        closeLabel={text.tutupPembuatanUndanganAkun}
        description={
          createdAccountId
            ? text.akunMenungguAktivasiDanRinciannya
            : text.isiIdentitasAkunTentukanHubungan
        }
        eyebrow={text.akunAkses}
        onClose={requestClose}
        steps={workflow}
        title={createdAccountId ? "Undangan dibuat" : text.buatUndanganAkun}
      >
        {createdAccountId ? (
          <section aria-live="polite" className={styles.inviteSuccess}>
            <span aria-hidden="true">
              <NexusAdministrationIcon name="email" />
            </span>
            <h3>{text.akunMenungguAktivasi}</h3>
            <p>
              {text.undanganUntuk}{" "}
              <strong>{normalizedEmail(draft.email)}</strong>{" "}
              {text.telahDibuatStatusAkunSekarang}{" "}
              <strong>{text.menungguAktivasi}</strong>.
            </p>
            <div className={styles.successSummary}>
              <span>
                <small>{text.hubunganAnggota2}</small>
                <strong>
                  {createdSummary?.member
                    ? `${createdSummary.member.name} · ${displayRecordId(createdSummary.member.id)}`
                    : text.tidakDihubungkanKeAnggota}
                </strong>
              </span>
              <span>
                <small>{text.peran}</small>
                <strong>{createdSummary?.role.label}</strong>
              </span>
            </div>
            <NexusWorkspaceNotice tone="success">
              {text.akunMenungguProsesAktivasiSebelum}
            </NexusWorkspaceNotice>
            <footer className={styles.drawerFooter}>
              <NexusWorkspaceButton onClick={requestClose} type="button">
                {text.tutup}
              </NexusWorkspaceButton>
              <NexusWorkspaceButton
                onClick={() => onViewAccount(createdAccountId)}
                tone="primary"
                type="button"
              >
                {text.lihatAkun}
              </NexusWorkspaceButton>
            </footer>
          </section>
        ) : (
          <form
            className={styles.inviteForm}
            noValidate
            onSubmit={submitInvitation}
          >
            {step === 1 ? (
              <section className={styles.formStep}>
                <header>
                  <span>01</span>
                  <div>
                    <h3>{text.identitasAkun}</h3>
                    <p>{text.emailWajibDanMenjadiIdentitas}</p>
                  </div>
                </header>
                <div className={styles.formGrid}>
                  <NexusWorkspaceFormField
                    locale={locale}
                    error={errors.email}
                    hint={text.alamatIniDigunakanSebagaiIdentitas}
                    id="administration-invite-email"
                    label={text.email}
                    name="email"
                    onChange={(event) =>
                      updateDraft("email", event.currentTarget.value)
                    }
                    placeholder={text.namaExampleOrg}
                    required
                    type="email"
                    value={draft.email}
                    wide
                  />
                  <NexusWorkspaceFormField
                    locale={locale}
                    hint={text.opsionalDapatDiperbaruiSaatIdentitas}
                    id="administration-invite-display-name"
                    label={text.namaTampilan}
                    name="displayName"
                    onChange={(event) =>
                      updateDraft("displayName", event.currentTarget.value)
                    }
                    placeholder={text.namaPengguna}
                    type="text"
                    value={draft.displayName}
                    wide
                  />
                </div>
              </section>
            ) : null}

            {step === 2 ? (
              <section className={styles.formStep}>
                <header>
                  <span>02</span>
                  <div>
                    <h3>{text.hubunganAnggota}</h3>
                    <p>{text.pilihanIniHarusEksplisitSistem}</p>
                  </div>
                </header>
                <fieldset className={styles.relationshipChoices}>
                  <legend>{text.apakahAkunIniMilikAnggota}</legend>
                  <label
                    data-disabled={!membersReadable || undefined}
                    data-selected={draft.memberChoice === "yes" || undefined}
                  >
                    <input
                      checked={draft.memberChoice === "yes"}
                      disabled={!membersReadable}
                      name="memberChoice"
                      onChange={() => updateDraft("memberChoice", "yes")}
                      type="radio"
                      value="yes"
                    />
                    <span>
                      <strong>{text.yaHubungkanKeAnggota}</strong>
                      <small>{text.pilihSatuProfilAnggotaYang}</small>
                    </span>
                  </label>
                  <label
                    data-selected={draft.memberChoice === "no" || undefined}
                  >
                    <input
                      checked={draft.memberChoice === "no"}
                      name="memberChoice"
                      onChange={() => {
                        updateDraft("memberChoice", "no");
                        updateDraft("memberId", "");
                      }}
                      type="radio"
                      value="no"
                    />
                    <span>
                      <strong>{text.tidakIniAkunNonAnggota}</strong>
                      <small>{text.validUntukOperatorReviewerAdmin}</small>
                    </span>
                  </label>
                  {errors.memberChoice ? (
                    <small className={styles.fieldError}>
                      {errors.memberChoice}
                    </small>
                  ) : null}
                </fieldset>
                {membersReadable ? null : (
                  <NexusWorkspaceNotice>
                    {text.akunAndaBelumBerwenangMembaca}
                  </NexusWorkspaceNotice>
                )}

                {draft.memberChoice === "yes" ? (
                  <NexusWorkspaceFormField
                    locale={locale}
                    error={errors.memberId}
                    hint={text.hanyaProfilTanpaAkunYang}
                    id="administration-invite-member"
                    label={text.anggota}
                    name="memberId"
                    onChange={(event) =>
                      updateDraft("memberId", event.currentTarget.value)
                    }
                    options={availableMembers.map((member) => ({
                      label: `${member.name} — ${displayRecordId(member.id)}`,
                      value: member.id,
                    }))}
                    required
                    type="select"
                    value={draft.memberId}
                    wide
                  />
                ) : null}
              </section>
            ) : null}

            {step === 3 ? (
              <section className={styles.formStep}>
                <header>
                  <span>03</span>
                  <div>
                    <h3>{text.peran}</h3>
                    <p>{text.pilihSatuPeranUtamaSesuai}</p>
                  </div>
                </header>
                <NexusWorkspaceFormField
                  locale={locale}
                  error={errors.roleId}
                  id="administration-invite-role"
                  label={text.peran}
                  name="roleId"
                  onChange={(event) =>
                    updateDraft("roleId", event.currentTarget.value)
                  }
                  options={roles.map((role) => ({
                    label: role.label,
                    value: role.id,
                  }))}
                  required
                  type="select"
                  value={draft.roleId}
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
              </section>
            ) : null}

            {step === 4 ? (
              <section className={styles.formStep}>
                <header>
                  <span>04</span>
                  <div>
                    <h3>{text.tinjauUndangan}</h3>
                    <p>{text.pastikanIdentitasHubunganAnggotaDan}</p>
                  </div>
                </header>
                <dl className={styles.reviewList}>
                  <div>
                    <dt>{text.email}</dt>
                    <dd>{normalizedEmail(draft.email)}</dd>
                  </div>
                  <div>
                    <dt>{text.namaTampilan}</dt>
                    <dd>{draft.displayName.trim() || text.belumDiisi}</dd>
                  </div>
                  <div>
                    <dt>{text.hubunganAnggota2}</dt>
                    <dd>
                      {selectedMember
                        ? `${selectedMember.name} · ${displayRecordId(selectedMember.id)}`
                        : text.tidakDihubungkanKeAnggota}
                    </dd>
                  </div>
                  <div>
                    <dt>{text.peran}</dt>
                    <dd>{selectedRole?.label ?? text.belumDipilih}</dd>
                  </div>
                </dl>
                <NexusWorkspaceNotice>
                  {text.adminTidakMenetapkanKataSandi}
                </NexusWorkspaceNotice>
                {errors.submit ? (
                  <NexusWorkspaceNotice tone="danger">
                    {errors.submit}
                  </NexusWorkspaceNotice>
                ) : null}
              </section>
            ) : null}

            <footer className={styles.drawerFooter}>
              <NexusWorkspaceButton
                disabled={isSubmitting}
                onClick={() =>
                  step === 1 ? requestClose() : setStep(step - 1)
                }
                type="button"
              >
                {step === 1 ? text.batal : text.kembali}
              </NexusWorkspaceButton>
              <NexusWorkspaceButton
                disabled={isSubmitting}
                tone="primary"
                type="submit"
              >
                {step < 4
                  ? "Lanjutkan"
                  : isSubmitting
                    ? "Membuat undangan…"
                    : "Buat undangan"}
              </NexusWorkspaceButton>
            </footer>
          </form>
        )}
      </NexusWorkspaceDrawer>

      {discardConfirmationOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel="Lanjutkan mengisi"
          confirmLabel="Buang draft"
          description={text.identitasHubunganAnggotaDanPeran2}
          onCancel={() => setDiscardConfirmationOpen(false)}
          onConfirm={() => {
            setDiscardConfirmationOpen(false);
            onClose();
          }}
          title={text.buangDraftUndangan}
        />
      ) : null}
    </>
  );
}
