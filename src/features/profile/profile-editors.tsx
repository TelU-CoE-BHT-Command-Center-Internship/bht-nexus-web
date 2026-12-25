"use client";

import type { ImageProps } from "next/image";
import type { ChangeEvent, FormEvent } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import type {
  NexusProfileDraft,
  NexusProfileErrors,
} from "@/shared/accounts/profile-model";
import { profileText } from "@/shared/accounts/profile-text";
import type { NexusMemberAvatarPosition } from "@/shared/members/member-avatar";
import { NexusMemberProfilePhoto } from "@/shared/members/member-profile-photo";
import type {
  MemberProfileDraft,
  MemberProfileErrors,
} from "@/shared/members/members-model";
import { NexusProfileModal } from "./profile-modal";
import styles from "./profile-modal.module.css";

type FormChangeHandler = (
  event: ChangeEvent<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >,
) => void;

type SubmitHandler = (event: FormEvent<HTMLFormElement>) => void;

export type NexusProfilePhotoChange = {
  avatarSrc?: ImageProps["src"];
  originalSrc?: ImageProps["src"];
  position: NexusMemberAvatarPosition;
};

type SaveState = {
  /** Saving is in progress; the form waits for the service. */
  isSaving?: boolean;
  /** Reason the last save was rejected, shown above the action buttons. */
  saveError?: string;
};

function ModalActions({
  isSaving = false,
  onClose,
  saveError,
}: SaveState & { onClose: () => void }) {
  const locale = useLocale();
  const text = profileText(locale);
  return (
    <>
      {saveError ? (
        <div className={styles.saveError}>
          <NexusWorkspaceNotice tone="danger">{saveError}</NexusWorkspaceNotice>
        </div>
      ) : null}
      <footer className={styles.actions}>
        <NexusWorkspaceButton onClick={onClose} type="button">
          {text.batal}
        </NexusWorkspaceButton>
        <NexusWorkspaceButton disabled={isSaving} tone="primary" type="submit">
          {isSaving ? pageText(locale).common.saving : text.simpanPerubahan}
        </NexusWorkspaceButton>
      </footer>
    </>
  );
}

export function NexusProfilePersonalEditor({
  draft,
  errors,
  includeMemberFields,
  isSaving,
  loadOriginalImage,
  onChange,
  onClose,
  onPhotoChange,
  onSubmit,
  saveError,
}: SaveState & {
  draft: NexusProfileDraft;
  errors: NexusProfileErrors;
  /** Nickname and contact email are saved on the linked member profile. */
  includeMemberFields: boolean;
  loadOriginalImage?: () => Promise<string>;
  onChange: FormChangeHandler;
  onClose: () => void;
  onPhotoChange: (value: NexusProfilePhotoChange) => void;
  onSubmit: SubmitHandler;
}) {
  const locale = useLocale();
  const text = profileText(locale);
  return (
    <NexusProfileModal
      closeLabel={text.tutupFormulirInformasiPribadi}
      description={text.perbaruiInformasiPribadiYangDipakai}
      onClose={onClose}
      title={text.editInformasiPribadi}
    >
      <form className={styles.form} noValidate onSubmit={onSubmit}>
        <div className={styles.body}>
          <section className={styles.section}>
            <h3>{text.fotoProfil}</h3>
            <NexusMemberProfilePhoto
              loadOriginalImage={loadOriginalImage}
              onChange={onPhotoChange}
              originalValue={draft.avatarOriginalSrc}
              personName={draft.fullName}
              position={draft.avatarPosition}
              value={draft.avatarSrc}
            />
          </section>

          <section className={styles.section}>
            <h3>{text.informasiPribadi}</h3>
            <div className={styles.grid}>
              <NexusWorkspaceFormField
                locale={locale}
                error={errors.fullName}
                id="profile-full-name"
                label={text.namaLengkap}
                name="fullName"
                onChange={onChange}
                required
                type="text"
                value={draft.fullName}
              />
              {includeMemberFields ? (
                <NexusWorkspaceFormField
                  locale={locale}
                  hint={text.jikaKosongNamaLengkapAkan}
                  id="profile-preferred-name"
                  label={text.namaPanggilan}
                  name="preferredName"
                  onChange={onChange}
                  type="text"
                  value={draft.preferredName}
                />
              ) : null}
              <NexusWorkspaceFormField
                locale={locale}
                error={errors.phone}
                id="profile-phone"
                hint={text.bolehDilengkapiNanti}
                label={text.nomorHp}
                name="phone"
                onChange={onChange}
                type="text"
                value={draft.phone}
              />
              {includeMemberFields ? (
                <NexusWorkspaceFormField
                  locale={locale}
                  error={errors.alternateEmail}
                  hint={text.kanalCadanganUntukDihubungiBukan}
                  id="profile-alternate-email"
                  label={text.emailAlternatif}
                  name="alternateEmail"
                  onChange={onChange}
                  type="email"
                  value={draft.alternateEmail}
                />
              ) : null}
              {includeMemberFields ? (
                <NexusWorkspaceFormField
                  locale={locale}
                  error={errors.institutionalEmail}
                  id="profile-institutional-email"
                  label={text.emailInstitusiPersonal}
                  name="institutionalEmail"
                  onChange={onChange}
                  type="email"
                  value={draft.institutionalEmail}
                  wide
                />
              ) : null}
              <NexusWorkspaceFormField
                locale={locale}
                error={errors.biography}
                id="profile-biography"
                label={text.ringkasanProfil}
                name="biography"
                onChange={onChange}
                type="textarea"
                value={draft.biography}
                wide
              />
            </div>
          </section>
        </div>
        <ModalActions
          isSaving={isSaving}
          onClose={onClose}
          saveError={saveError}
        />
      </form>
    </NexusProfileModal>
  );
}

export function NexusProfileMemberEditor({
  draft,
  onChange,
  onClose,
  onPublicProfileChange,
  onSubmit,
  isSaving,
  saveError,
}: SaveState & {
  draft: MemberProfileDraft;
  onChange: FormChangeHandler;
  onClose: () => void;
  onPublicProfileChange: (publicProfile: boolean) => void;
  onSubmit: SubmitHandler;
}) {
  const locale = useLocale();
  const text = profileText(locale);
  return (
    <NexusProfileModal
      closeLabel={text.tutupFormulirProfilAnggota}
      description={text.aturLokasiKerjaDanTampilan}
      onClose={onClose}
      title={text.editProfilAnggota}
    >
      <form className={styles.form} noValidate onSubmit={onSubmit}>
        <div className={styles.body}>
          <div className={styles.grid}>
            <NexusWorkspaceFormField
              locale={locale}
              id="profile-office"
              label={text.lokasiKerja}
              name="office"
              onChange={onChange}
              type="text"
              value={draft.office}
              wide
            />
            <label className={styles.visibilityControl}>
              <input
                checked={draft.publicProfile}
                onChange={(event) =>
                  onPublicProfileChange(event.currentTarget.checked)
                }
                type="checkbox"
              />
              <span>
                <strong>{text.izinkanProfilTampilPadaHalaman}</strong>
                <small>{text.informasiPublikTetapMengikutiProses}</small>
              </span>
            </label>
          </div>
        </div>
        <ModalActions
          isSaving={isSaving}
          onClose={onClose}
          saveError={saveError}
        />
      </form>
    </NexusProfileModal>
  );
}

export function NexusProfileExpertiseEditor({
  draft,
  onChange,
  onClose,
  onSubmit,
  isSaving,
  saveError,
}: SaveState & {
  draft: MemberProfileDraft;
  onChange: FormChangeHandler;
  onClose: () => void;
  onSubmit: SubmitHandler;
}) {
  const locale = useLocale();
  const text = profileText(locale);
  return (
    <NexusProfileModal
      closeLabel={text.tutupFormulirBidangKeahlian}
      description={text.bidangKeahlianDipakaiUntukPencarian}
      onClose={onClose}
      title={text.editBidangKeahlian}
    >
      <form className={styles.form} noValidate onSubmit={onSubmit}>
        <div className={styles.body}>
          <div className={styles.grid}>
            <NexusWorkspaceFormField
              locale={locale}
              id="profile-primary-expertise"
              label={text.bidangUtama}
              name="primaryExpertise"
              onChange={onChange}
              type="text"
              value={draft.primaryExpertise}
            />
            <NexusWorkspaceFormField
              locale={locale}
              hint={text.pisahkanBeberapaBidangDenganKoma}
              id="profile-secondary-expertise"
              label={text.bidangLain}
              name="secondaryExpertise"
              onChange={onChange}
              type="text"
              value={draft.secondaryExpertise}
            />
          </div>
        </div>
        <ModalActions
          isSaving={isSaving}
          onClose={onClose}
          saveError={saveError}
        />
      </form>
    </NexusProfileModal>
  );
}

export function NexusProfileAcademicEditor({
  draft,
  errors,
  isSaving,
  onChange,
  onClose,
  onSubmit,
  saveError,
}: SaveState & {
  draft: MemberProfileDraft;
  errors: MemberProfileErrors;
  onChange: FormChangeHandler;
  onClose: () => void;
  onSubmit: SubmitHandler;
}) {
  const locale = useLocale();
  const text = profileText(locale);
  return (
    <NexusProfileModal
      closeLabel={text.tutupFormulirIdentitasAkademik}
      description={text.pengenalEksternalMembantuMembedakanKarya}
      onClose={onClose}
      title={text.editIdentitasAkademik}
    >
      <form className={styles.form} noValidate onSubmit={onSubmit}>
        <div className={styles.body}>
          <div className={styles.grid}>
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.sintaId}
              id="profile-sinta-id"
              label={text.sintaId}
              name="sintaId"
              onChange={onChange}
              type="text"
              value={draft.sintaId}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.orcid}
              id="profile-orcid"
              label={text.orcidId}
              name="orcid"
              onChange={onChange}
              type="text"
              value={draft.orcid}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.googleScholar}
              id="profile-google-scholar"
              label={text.googleScholar}
              name="googleScholar"
              onChange={onChange}
              type="url"
              value={draft.googleScholar}
              wide
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.scopusAuthorId}
              id="profile-scopus-author-id"
              label={text.scopusAuthorId}
              name="scopusAuthorId"
              onChange={onChange}
              type="text"
              value={draft.scopusAuthorId}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.researcherId}
              id="profile-researcher-id"
              label={text.researcherid}
              name="researcherId"
              onChange={onChange}
              type="text"
              value={draft.researcherId}
            />
          </div>
        </div>
        <ModalActions
          isSaving={isSaving}
          onClose={onClose}
          saveError={saveError}
        />
      </form>
    </NexusProfileModal>
  );
}

export type NexusPasswordDraft = {
  confirmPassword: string;
  currentPassword: string;
  newPassword: string;
};

export type NexusPasswordErrors = Partial<
  Record<keyof NexusPasswordDraft, string>
>;

export function NexusProfilePasswordEditor({
  draft,
  errors,
  isSaving,
  onChange,
  onClose,
  onSubmit,
  saveError,
}: SaveState & {
  draft: NexusPasswordDraft;
  errors: NexusPasswordErrors;
  onChange: FormChangeHandler;
  onClose: () => void;
  onSubmit: SubmitHandler;
}) {
  const locale = useLocale();
  const text = profileText(locale);
  return (
    <NexusProfileModal
      closeLabel={text.tutupFormulirGantiKataSandi}
      description={text.setelahKataSandiDigantiSesi}
      onClose={onClose}
      title={text.gantiKataSandi}
    >
      <form className={styles.form} noValidate onSubmit={onSubmit}>
        <div className={styles.body}>
          <input
            autoComplete="username"
            hidden
            name="username"
            readOnly
            type="email"
            value=""
          />
          <div className={styles.grid}>
            <NexusWorkspaceFormField
              locale={locale}
              autoComplete="current-password"
              error={errors.currentPassword}
              id="profile-current-password"
              label={text.kataSandiSaatIni}
              name="currentPassword"
              onChange={onChange}
              required
              type="password"
              value={draft.currentPassword}
              wide
            />
            <NexusWorkspaceFormField
              locale={locale}
              autoComplete="new-password"
              error={errors.newPassword}
              hint={text.minimal8Karakter}
              id="profile-new-password"
              label={text.kataSandiBaru}
              name="newPassword"
              onChange={onChange}
              required
              type="password"
              value={draft.newPassword}
            />
            <NexusWorkspaceFormField
              locale={locale}
              autoComplete="new-password"
              error={errors.confirmPassword}
              id="profile-confirm-password"
              label={text.ulangiKataSandiBaru}
              name="confirmPassword"
              onChange={onChange}
              required
              type="password"
              value={draft.confirmPassword}
            />
          </div>
        </div>
        <ModalActions
          isSaving={isSaving}
          onClose={onClose}
          saveError={saveError}
        />
      </form>
    </NexusProfileModal>
  );
}
