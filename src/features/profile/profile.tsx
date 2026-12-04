"use client";

import { ANNOUNCEMENT_VISIBLE_MS } from "@configs/limits";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useEffect,
  useState,
} from "react";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import { nexusRoleHealth } from "@/features/access-policy/access-policy";
import { accountsText } from "@/features/accounts/accounts-text";
import { NexusAcademicIdentifierValue } from "@/features/members/member-academic";
import {
  createEditDraft,
  type MemberProfileDraft,
  type MemberProfileErrors,
  validateMemberProfile,
} from "@/features/members/members-model";
import { membersText } from "@/features/members/members-text";
import styles from "@/features/profile/profile.module.css";
import {
  type NexusPasswordDraft,
  type NexusPasswordErrors,
  NexusProfileAcademicEditor,
  NexusProfileExpertiseEditor,
  NexusProfileMemberEditor,
  NexusProfilePasswordEditor,
  NexusProfilePersonalEditor,
  type NexusProfilePhotoChange,
} from "@/features/profile/profile-editors";
import { NexusProfileIcon } from "@/features/profile/profile-icons";
import {
  createNexusProfileDraft,
  type NexusProfileDraft,
  type NexusProfileErrors,
  type NexusProfileField,
  type NexusProfileView,
  nexusProfileDraftIsDirty,
  validateNexusProfileDraft,
} from "@/features/profile/profile-model";
import {
  nexusSelfAcademicFields,
  useNexusSessionProfile,
} from "@/features/profile/profile-server";
import { type ProfileText, profileText } from "@/features/profile/profile-text";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { changePassword } from "@/lib/api-auth";
import { ApiRequestError, apiErrorKind } from "@/lib/api-client";
import { getMyOriginalPhoto } from "@/lib/api-profile";

export type NexusProfileContent = {
  description: string;
  title: string;
};

type NexusProfileProps = {
  content: NexusProfileContent;
};

type MemberEditorKind = "academic" | "expertise" | "member";

type MemberEditorState = {
  initialValue: MemberProfileDraft;
  kind: MemberEditorKind;
  value: MemberProfileDraft;
};

type PersonalEditorState = {
  initialValue: NexusProfileDraft;
  value: NexusProfileDraft;
};

/**
 * Field order follows the form layout so focus goes to the first problem field that is read first.
 */
const memberEditorFields: Record<
  MemberEditorKind,
  readonly (keyof MemberProfileDraft)[]
> = {
  academic: [
    "sintaId",
    "orcid",
    "googleScholar",
    "scopusAuthorId",
    "researcherId",
  ],
  expertise: ["primaryExpertise", "secondaryExpertise"],
  member: ["office", "publicProfile"],
};

/*
 * Fields the account owner can save follow the service: account personal information (full name,
 * phone number, summary) and the SINTA, Scopus and Google Scholar identifiers on the linked member.
 * Other fields stay as information until the service provides storage.
 */
/** Personal information fields saved on the member profile. */
const memberOnlyPersonalFields: ReadonlySet<NexusProfileField> = new Set([
  "alternateEmail",
  "institutionalEmail",
  "preferredName",
]);

/**
 * Moves focus to the first invalid control. The control is already in the document when validation
 * runs, so focus need not wait for the next animation frame.
 */
function focusInvalidField(field?: string) {
  if (!field) return;
  document.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
}

const emptyPasswordDraft: NexusPasswordDraft = {
  confirmPassword: "",
  currentPassword: "",
  newPassword: "",
};

/** Change-password error message from the sign-in service's response code. */
function passwordChangeError(
  text: ProfileText,
  error: unknown,
): {
  field?: keyof NexusPasswordDraft;
  message: string;
} {
  const code = error instanceof ApiRequestError ? error.code : "";
  if (code === "INVALID_PASSWORD") {
    return { field: "currentPassword", message: text.kataSandiSaatIniSalah };
  }
  if (code === "PASSWORD_TOO_SHORT") {
    return {
      field: "newPassword",
      message: text.kataSandiBaruMinimal8,
    };
  }
  if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
    return {
      message: text.akunIniBelumMemilikiKata,
    };
  }
  const kind = apiErrorKind(error);
  if (kind === "rate-limited") {
    return {
      message: text.terlaluBanyakPercobaanTungguBeberapa,
    };
  }
  if (kind === "unauthenticated") {
    return { message: text.sesiAndaBerakhirMasukKembali };
  }
  if (kind === "unavailable") {
    return {
      message: text.layananBhtNexusBelumDapat,
    };
  }
  return { message: text.kataSandiBelumDapatDiganti };
}

function displayValue(text: ProfileText, value: string) {
  return value.trim() || text.belumTercatat;
}

function displayDate(text: ProfileText, value?: string) {
  if (!value) return text.belumTercatat;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

function accountStatusTone(status: NexusProfileView["account"]["status"]) {
  if (status === "ACTIVE") return "positive";
  if (status === "INVITED") return "warning";
  return "danger";
}

function membershipStatusLabel(status: "active" | "inactive" | "on_leave") {
  if (status === "active") return "Aktif";
  if (status === "on_leave") return "Cuti";
  return "Nonaktif";
}

function InfoItem({
  children,
  label,
  wide = false,
}: {
  children: ReactNode;
  label: string;
  wide?: boolean;
}) {
  return (
    <div data-wide={wide || undefined}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * The edit button on every card uses the same short text, so its accessible name must state the
 * section being edited to stay distinguishable.
 */
function EditAction({
  onClick,
  section,
}: {
  onClick: () => void;
  section: string;
}) {
  const locale = useLocale();
  const text = profileText(locale);
  return (
    <NexusWorkspaceButton
      aria-label={fill(text.ubahSection, { section })}
      className={styles.editAction}
      onClick={onClick}
      type="button"
    >
      <NexusProfileIcon name="pencil" />
      <span className={styles.editActionLabel}>{text.ubah}</span>
    </NexusWorkspaceButton>
  );
}

export function NexusProfile({ content }: NexusProfileProps) {
  const locale = useLocale();
  const text = profileText(locale);
  const router = useRouter();
  const session = useNexusSessionProfile();
  const profile = session.profile;
  const [personalEditor, setPersonalEditor] =
    useState<PersonalEditorState | null>(null);
  const [personalErrors, setPersonalErrors] = useState<NexusProfileErrors>({});
  const [memberEditor, setMemberEditor] = useState<MemberEditorState | null>(
    null,
  );
  const [memberErrors, setMemberErrors] = useState<MemberProfileErrors>({});
  const [discardConfirmationOpen, setDiscardConfirmationOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [passwordDraft, setPasswordDraft] = useState<NexusPasswordDraft | null>(
    null,
  );
  const [passwordErrors, setPasswordErrors] = useState<NexusPasswordErrors>({});

  const isPersonalDirty = personalEditor
    ? nexusProfileDraftIsDirty(
        personalEditor.value,
        personalEditor.initialValue,
      )
    : false;
  const isMemberDirty = memberEditor
    ? JSON.stringify(memberEditor.value) !==
      JSON.stringify(memberEditor.initialValue)
    : false;
  const isPasswordDirty = passwordDraft
    ? Object.values(passwordDraft).some((value) => value.length > 0)
    : false;

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: "Buang perubahan",
    description: text.perubahanPadaProfilBelumDisimpan,
    isDirty: isPersonalDirty || isMemberDirty || isPasswordDirty,
    title: text.buangPerubahanProfil,
  });

  useEffect(() => {
    if (!announcement) return;
    const timeoutId = window.setTimeout(
      () => setAnnouncement(""),
      ANNOUNCEMENT_VISIBLE_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [announcement]);

  if (!profile && session.state === "loading") {
    return (
      <NexusWorkspacePage
        description={content.description}
        descriptionId="profile-loading-description"
        title={content.title}
        titleId="profile-loading-title"
      >
        <div className={styles.layout}>
          <div aria-busy="true" className={styles.shell}>
            <h3 className={styles.shellTitle}>{text.profilBhtNexus}</h3>
            <div className={styles.cards}>
              <section className={styles.card}>
                <p className={styles.loadingCopy}>{text.memuatProfilAnda}</p>
              </section>
            </div>
          </div>
        </div>
      </NexusWorkspacePage>
    );
  }

  if (!profile) {
    return (
      <NexusWorkspacePage
        description={content.description}
        descriptionId="profile-unavailable-description"
        title={content.title}
        titleId="profile-unavailable-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceButton onClick={session.retry} type="button">
              {text.cobaLagi}
            </NexusWorkspaceButton>
          }
          description={session.errorMessage ?? text.profilAndaBelumDapatDimuat}
          eyebrow={text.gagalMemuat}
          title={text.profilBelumDapatDitampilkan}
          tone="danger"
        />
      </NexusWorkspacePage>
    );
  }

  const currentProfile = profile;
  const { account, relationship } = currentProfile;
  const linkedMember =
    relationship.kind === "LINKED" ? relationship.member : undefined;
  const roleHealth = nexusRoleHealth(locale, currentProfile.role);

  function openPersonalEditor() {
    const value = createNexusProfileDraft(currentProfile);
    setPersonalErrors({});
    setSaveError("");
    setPersonalEditor({ initialValue: value, value });
  }

  function closePersonalEditor() {
    setDiscardConfirmationOpen(false);
    setPersonalErrors({});
    setSaveError("");
    setPersonalEditor(null);
  }

  function openMemberEditor(kind: MemberEditorKind) {
    if (!linkedMember) return;
    const value = createEditDraft(linkedMember);
    setMemberErrors({});
    setSaveError("");
    setMemberEditor({ initialValue: value, kind, value });
  }

  function closeMemberEditor() {
    setDiscardConfirmationOpen(false);
    setMemberErrors({});
    setSaveError("");
    setMemberEditor(null);
  }

  function requestCloseEditors() {
    if (isPersonalDirty || isMemberDirty || isPasswordDirty) {
      setDiscardConfirmationOpen(true);
      return;
    }
    if (personalEditor) closePersonalEditor();
    if (memberEditor) closeMemberEditor();
    if (passwordDraft) closePasswordEditor();
  }

  function openPasswordEditor() {
    setPasswordErrors({});
    setSaveError("");
    setPasswordDraft(emptyPasswordDraft);
  }

  function closePasswordEditor() {
    setDiscardConfirmationOpen(false);
    setPasswordErrors({});
    setSaveError("");
    setPasswordDraft(null);
  }

  function changePasswordDraft(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const field = event.currentTarget.name as keyof NexusPasswordDraft;
    const value = event.currentTarget.value;
    setPasswordDraft((current) =>
      current ? { ...current, [field]: value } : current,
    );
    setPasswordErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submitPasswordEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordDraft || isSaving) return;
    const errors: NexusPasswordErrors = {};
    if (!passwordDraft.currentPassword) {
      errors.currentPassword = text.isiKataSandiSaatIni;
    }
    if (passwordDraft.newPassword.length < 8) {
      errors.newPassword = text.kataSandiBaruMinimal8;
    } else if (passwordDraft.newPassword === passwordDraft.currentPassword) {
      errors.newPassword = text.kataSandiBaruHarusBerbeda;
    }
    if (passwordDraft.confirmPassword !== passwordDraft.newPassword) {
      errors.confirmPassword = text.keduaKataSandiBaruBelum;
    }
    const firstInvalid = (
      Object.keys(errors) as (keyof NexusPasswordDraft)[]
    )[0];
    if (firstInvalid) {
      setPasswordErrors(errors);
      focusInvalidField(firstInvalid);
      return;
    }
    setIsSaving(true);
    setSaveError("");
    try {
      await changePassword({
        currentPassword: passwordDraft.currentPassword,
        newPassword: passwordDraft.newPassword,
      });
      setIsSaving(false);
      setPasswordDraft(null);
      setPasswordErrors({});
      setAnnouncement(text.kataSandiBerhasilDigantiSesi);
    } catch (error) {
      setIsSaving(false);
      const failure = passwordChangeError(text, error);
      if (failure.field) {
        setPasswordErrors({ [failure.field]: failure.message });
      } else {
        setSaveError(failure.message);
      }
    }
  }

  function changePersonalDraft(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const field = event.currentTarget.name as keyof NexusProfileDraft;
    const value = event.currentTarget.value;
    setPersonalEditor((current) =>
      current
        ? { ...current, value: { ...current.value, [field]: value } }
        : current,
    );
    setPersonalErrors((current) => ({ ...current, [field]: undefined }));
  }

  function changePersonalPhoto({
    avatarSrc,
    originalSrc,
    position,
  }: NexusProfilePhotoChange) {
    setPersonalEditor((current) =>
      current
        ? {
            ...current,
            value: {
              ...current.value,
              avatarOriginalSrc: originalSrc,
              avatarPosition: position,
              avatarSrc,
            },
          }
        : current,
    );
  }

  async function submitPersonalEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!personalEditor || isSaving) return;
    const errors: NexusProfileErrors = {};
    for (const [field, message] of Object.entries(
      validateNexusProfileDraft(text, personalEditor.value, {
        includeInstitutionalEmail: Boolean(linkedMember),
      }),
    ) as [NexusProfileField, string | undefined][]) {
      if (message && (linkedMember || !memberOnlyPersonalFields.has(field))) {
        errors[field] = message;
      }
    }
    if (Object.keys(errors).length > 0) {
      setPersonalErrors(errors);
      focusInvalidField(Object.keys(errors)[0]);
      return;
    }

    setIsSaving(true);
    setSaveError("");
    const result = await session.saveAccountProfile(personalEditor.value);
    setIsSaving(false);
    if (result?.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
      setPersonalErrors(result.fieldErrors);
      focusInvalidField(Object.keys(result.fieldErrors)[0]);
      return;
    }
    if (result?.message) {
      setSaveError(result.message);
      return;
    }
    setPersonalEditor(null);
    setPersonalErrors({});
    setAnnouncement(text.informasiPribadiBerhasilDiperbarui);
    /* Name in the header identity is re-read from the server. */
    router.refresh();
  }

  function changeMemberDraft(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const field = event.currentTarget.name as keyof MemberProfileDraft;
    const value = event.currentTarget.value;
    setMemberEditor((current) =>
      current
        ? { ...current, value: { ...current.value, [field]: value } }
        : current,
    );
    setMemberErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submitMemberEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!memberEditor || !linkedMember || isSaving) {
      return;
    }
    const allErrors = validateMemberProfile(
      membersText(locale),
      memberEditor.value,
      [],
      linkedMember.id,
    );
    const ownedFields =
      memberEditor.kind === "academic"
        ? memberEditorFields.academic.filter((field) =>
            (nexusSelfAcademicFields as readonly string[]).includes(field),
          )
        : memberEditorFields[memberEditor.kind];
    const errors: MemberProfileErrors = {};
    for (const field of ownedFields) {
      const message = allErrors[field];
      if (message) errors[field] = message;
    }
    if (Object.keys(errors).length > 0) {
      setMemberErrors(errors);
      focusInvalidField(ownedFields.find((field) => errors[field]));
      return;
    }

    setIsSaving(true);
    setSaveError("");
    const result =
      memberEditor.kind === "academic"
        ? await session.saveAcademicIdentifiers(
            memberEditor.value,
            linkedMember.id,
          )
        : await session.saveMemberProfile(
            memberEditor.value,
            memberEditor.kind,
          );
    setIsSaving(false);
    if (result?.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
      const fieldErrors = result.fieldErrors;
      setMemberErrors(fieldErrors);
      focusInvalidField(ownedFields.find((field) => fieldErrors[field]));
      return;
    }
    if (result?.message) {
      setSaveError(result.message);
      return;
    }
    setMemberEditor(null);
    setMemberErrors({});
    setAnnouncement(text.profilBerhasilDiperbarui);
    router.refresh();
  }

  const missingLabels = profile.missingRequiredFields.map(
    (field) => text.requiredFieldLabels[field],
  );

  return (
    <NexusWorkspacePage
      description={content.description}
      descriptionId="profile-page-description"
      title={content.title}
      titleId="profile-page-title"
    >
      <div className={styles.layout}>
        {missingLabels.length > 0 ? (
          <section className={styles.notice}>
            <span aria-hidden="true" className={styles.noticeIcon}>
              <NexusProfileIcon name="alert" />
            </span>
            <div className={styles.noticeCopy}>
              <strong>{text.profilBelumLengkap}</strong>
              <p>
                {missingLabels.length === 1
                  ? fill(text.valueBelumDiisi, { value: missingLabels[0] })
                  : fill(text.valueBelumDiisi, {
                      value: missingLabels.join(text.dan),
                    })}{" "}
                {text.lengkapiAgarRekanCoeDapat}
              </p>
            </div>
            <NexusWorkspaceButton
              className={styles.cardAction}
              onClick={openPersonalEditor}
              tone="primary"
              type="button"
            >
              {text.lengkapiProfil}
            </NexusWorkspaceButton>
          </section>
        ) : null}

        <div className={styles.shell}>
          <h3 className={styles.shellTitle}>{text.profilBhtNexus}</h3>
          <div className={styles.cards}>
            <section className={styles.card}>
              <div className={styles.hero}>
                <div className={styles.heroIdentity}>
                  <span className={styles.avatar}>
                    {profile.avatarSrc ? (
                      <Image
                        alt={`Foto ${profile.displayName}`}
                        fill
                        sizes="80px"
                        src={profile.avatarSrc}
                        style={{
                          objectPosition: `${profile.avatarPosition.x}% ${profile.avatarPosition.y}%`,
                        }}
                        unoptimized={typeof profile.avatarSrc === "string"}
                      />
                    ) : (
                      profile.initials
                    )}
                  </span>
                  <div className={styles.heroCopy}>
                    <h4>{displayValue(text, profile.fullName)}</h4>
                    <p className={styles.heroMeta}>
                      <span>{roleHealth.label}</span>
                      <span aria-hidden="true" className={styles.heroDivider} />
                      <span>{text.relationshipLabels[relationship.kind]}</span>
                    </p>
                  </div>
                </div>
                <EditAction
                  onClick={openPersonalEditor}
                  section="informasi pribadi"
                />
              </div>

              <dl className={styles.infoGrid}>
                <InfoItem label={text.namaLengkap}>
                  {displayValue(text, profile.fullName)}
                </InfoItem>
                {linkedMember ? (
                  <InfoItem label={text.namaPanggilan}>
                    {displayValue(text, profile.preferredName)}
                  </InfoItem>
                ) : null}
                <InfoItem label={text.nomorHp}>
                  {displayValue(text, profile.phone)}
                </InfoItem>
                {linkedMember ? (
                  <>
                    <InfoItem label={text.emailAlternatif}>
                      {displayValue(text, profile.alternateEmail)}
                    </InfoItem>
                    <InfoItem label={text.emailInstitusiPersonal}>
                      {displayValue(text, profile.institutionalEmail)}
                    </InfoItem>
                  </>
                ) : null}
                <InfoItem label={text.ringkasanProfil} wide>
                  {displayValue(text, profile.biography)}
                </InfoItem>
              </dl>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHead}>
                <div>
                  <h4>{text.akunBhtNexus}</h4>
                  <p>{text.emailMasukPeranDanStatus}</p>
                </div>
              </div>
              <dl className={styles.infoGrid} data-columns="2">
                <InfoItem label={text.emailMasuk}>{account.email}</InfoItem>
                <InfoItem label={text.peran}>
                  {roleHealth.label}
                  {roleHealth.note ? (
                    <span className={styles.badge} data-tone="danger">
                      {roleHealth.note}
                    </span>
                  ) : null}
                </InfoItem>
                <InfoItem label={text.statusAkun}>
                  <span
                    className={styles.badge}
                    data-tone={accountStatusTone(account.status)}
                  >
                    {accountsText(locale).statusLabels[account.status]}
                  </span>
                </InfoItem>
                <InfoItem label={text.hubunganAnggota}>
                  {text.relationshipLabels[relationship.kind]}
                </InfoItem>
              </dl>

              {relationship.kind === "UNLINKED" ? (
                <div className={styles.relationNote}>
                  <strong>{text.hubunganKeanggotaanBelumDitentukan}</strong>
                  <p>{text.akunIniBelumDitandaiSebagai}</p>
                </div>
              ) : null}

              {relationship.kind === "CONFLICT" ? (
                <div className={styles.relationNote} data-tone="warning">
                  <strong>{text.hubunganKeanggotaanPerluDiperiksa}</strong>
                  <p>{text.catatanHubunganAnggotaPadaAkun}</p>
                </div>
              ) : null}
            </section>

            {linkedMember ? (
              <>
                <section className={styles.card}>
                  <div className={styles.cardHead}>
                    <div>
                      <h4>Keanggotaan &amp; Organisasi</h4>
                      <p>{text.informasiOrganisasiDikelolaMelaluiDirektori}</p>
                    </div>
                  </div>
                  <dl className={styles.infoGrid} data-columns="2">
                    <InfoItem label={text.idAnggota}>
                      <span title={linkedMember.id}>
                        {displayRecordId(linkedMember.id)}
                      </span>
                    </InfoItem>
                    <InfoItem label={text.statusKeanggotaan}>
                      {membershipStatusLabel(linkedMember.membership.status)}
                    </InfoItem>
                    <InfoItem label={text.bergabungSejak}>
                      {displayDate(text, linkedMember.membership.joinedAt)}
                    </InfoItem>
                    <InfoItem label={text.penugasanCoe}>
                      {displayValue(text, linkedMember.coeAssignment)}
                    </InfoItem>
                    <InfoItem label={text.institusi}>
                      {displayValue(text, linkedMember.affiliation.institution)}
                    </InfoItem>
                    <InfoItem label={text.unitUtama}>
                      {displayValue(text, linkedMember.affiliation.primaryUnit)}
                    </InfoItem>
                  </dl>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHead}>
                    <div>
                      <h4>{text.profilAnggota}</h4>
                      <p>{text.lokasiKerjaDanTampilanProfil}</p>
                    </div>
                    <EditAction
                      onClick={() => openMemberEditor("member")}
                      section={text.profilAnggota2}
                    />
                  </div>
                  <dl className={styles.infoGrid} data-columns="2">
                    <InfoItem label={text.lokasiKerja}>
                      {displayValue(
                        text,
                        linkedMember.affiliation.office ?? "",
                      )}
                    </InfoItem>
                    <InfoItem label={text.profilPublik}>
                      <span
                        className={styles.badge}
                        data-tone={
                          linkedMember.membership.publicProfile
                            ? "positive"
                            : "neutral"
                        }
                      >
                        {linkedMember.membership.publicProfile
                          ? "Ditampilkan"
                          : text.tidakDitampilkan}
                      </span>
                    </InfoItem>
                  </dl>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHead}>
                    <div>
                      <h4>{text.bidangKeahlian}</h4>
                      <p>{text.dipakaiUntukPencarianAnggotaDan}</p>
                    </div>
                    <EditAction
                      onClick={() => openMemberEditor("expertise")}
                      section="bidang keahlian"
                    />
                  </div>
                  <dl className={styles.infoGrid} data-columns="2">
                    <InfoItem label={text.bidangUtama}>
                      {displayValue(text, linkedMember.expertise.primary ?? "")}
                    </InfoItem>
                    <InfoItem label={text.bidangLain}>
                      {linkedMember.expertise.secondary.length > 0 ? (
                        <span className={styles.tags}>
                          {linkedMember.expertise.secondary.map((item) => (
                            <span className={styles.tag} key={item}>
                              {item}
                            </span>
                          ))}
                        </span>
                      ) : (
                        text.belumTercatat
                      )}
                    </InfoItem>
                  </dl>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHead}>
                    <div>
                      <h4>{text.identitasAkademik}</h4>
                      <p>{text.pengenalEksternalMembantuMembedakanKarya}</p>
                    </div>
                    <EditAction
                      onClick={() => openMemberEditor("academic")}
                      section={text.identitasAkademik2}
                    />
                  </div>
                  <dl className={styles.infoGrid} data-columns="2">
                    <InfoItem label={text.sintaId}>
                      <NexusAcademicIdentifierValue
                        identifier="sintaId"
                        value={linkedMember.academic.sintaId}
                      />
                    </InfoItem>
                    <InfoItem label={text.orcidId}>
                      <NexusAcademicIdentifierValue
                        identifier="orcid"
                        value={linkedMember.academic.orcid}
                      />
                    </InfoItem>
                    <InfoItem label={text.googleScholar}>
                      <NexusAcademicIdentifierValue
                        identifier="googleScholar"
                        value={linkedMember.academic.googleScholar}
                      />
                    </InfoItem>
                    <InfoItem label={text.scopusAuthorId}>
                      <NexusAcademicIdentifierValue
                        identifier="scopusAuthorId"
                        value={linkedMember.academic.scopusAuthorId}
                      />
                    </InfoItem>
                    <InfoItem label={text.researcherid}>
                      <NexusAcademicIdentifierValue
                        identifier="researcherId"
                        value={linkedMember.academic.researcherId}
                      />
                    </InfoItem>
                  </dl>
                </section>
              </>
            ) : null}

            <section className={styles.card}>
              <div className={styles.cardHead}>
                <div>
                  <h4>{text.keamanan}</h4>
                  <p>{text.pengaturanYangMenjagaAksesMasuk}</p>
                </div>
              </div>
              <div className={styles.securityRows}>
                <div className={styles.securityRow}>
                  <div className={styles.securityCopy}>
                    <strong>{text.kataSandi}</strong>
                    <p>{text.gantiKataSandiAkunIni}</p>
                  </div>
                  <NexusWorkspaceButton
                    className={styles.cardAction}
                    onClick={openPasswordEditor}
                    type="button"
                  >
                    {text.gantiKataSandi}
                  </NexusWorkspaceButton>
                </div>
              </div>
            </section>
          </div>
        </div>

        <output aria-live="polite" className={styles.announcement}>
          {announcement}
        </output>
      </div>

      {personalEditor ? (
        <NexusProfilePersonalEditor
          draft={personalEditor.value}
          errors={personalErrors}
          isSaving={isSaving}
          onChange={changePersonalDraft}
          onClose={requestCloseEditors}
          onPhotoChange={changePersonalPhoto}
          onSubmit={submitPersonalEditor}
          loadOriginalImage={() =>
            getMyOriginalPhoto().then((photo) => photo.image)
          }
          saveError={saveError}
          includeMemberFields={Boolean(linkedMember)}
        />
      ) : null}

      {memberEditor?.kind === "member" ? (
        <NexusProfileMemberEditor
          isSaving={isSaving}
          saveError={saveError}
          draft={memberEditor.value}
          onChange={changeMemberDraft}
          onClose={requestCloseEditors}
          onPublicProfileChange={(publicProfile) =>
            setMemberEditor((current) =>
              current
                ? { ...current, value: { ...current.value, publicProfile } }
                : current,
            )
          }
          onSubmit={submitMemberEditor}
        />
      ) : null}

      {memberEditor?.kind === "expertise" ? (
        <NexusProfileExpertiseEditor
          isSaving={isSaving}
          saveError={saveError}
          draft={memberEditor.value}
          onChange={changeMemberDraft}
          onClose={requestCloseEditors}
          onSubmit={submitMemberEditor}
        />
      ) : null}

      {memberEditor?.kind === "academic" ? (
        <NexusProfileAcademicEditor
          draft={memberEditor.value}
          errors={memberErrors}
          isSaving={isSaving}
          onChange={changeMemberDraft}
          onClose={requestCloseEditors}
          onSubmit={submitMemberEditor}
          saveError={saveError}
        />
      ) : null}

      {passwordDraft ? (
        <NexusProfilePasswordEditor
          draft={passwordDraft}
          errors={passwordErrors}
          isSaving={isSaving}
          onChange={changePasswordDraft}
          onClose={requestCloseEditors}
          onSubmit={submitPasswordEditor}
          saveError={saveError}
        />
      ) : null}

      {discardConfirmationOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel="Lanjutkan mengisi"
          confirmLabel="Buang perubahan"
          description={text.perubahanPadaProfilBelumDisimpan2}
          onCancel={() => setDiscardConfirmationOpen(false)}
          onConfirm={() => {
            if (personalEditor) closePersonalEditor();
            if (memberEditor) closeMemberEditor();
            if (passwordDraft) closePasswordEditor();
          }}
          title={text.buangPerubahanProfil}
        />
      ) : null}
    </NexusWorkspacePage>
  );
}
