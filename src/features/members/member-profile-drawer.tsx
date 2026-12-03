"use client";

import type { ChangeEvent, FormEvent } from "react";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { useNexusClusterScope } from "@/features/cluster-scope/cluster-scope";
import { NexusMemberProfilePhoto } from "@/features/members/member-profile-photo";
import styles from "@/features/members/members.module.css";
import type { NexusMemberStatus } from "@/features/members/members-content";
import type {
  MemberProfileErrors,
  ProfileEditorState,
} from "@/features/members/members-model";
import { statusDefinitions } from "@/features/members/members-model";
import { membersText } from "@/features/members/members-text";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";

type ProfileDrawerProps = {
  canDeactivateMember: boolean;
  editor: ProfileEditorState;
  errors: MemberProfileErrors;
  isSaving?: boolean;
  memberName?: string;
  onChange: (
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => void;
  onClose: () => void;
  onEditorChange: (editor: ProfileEditorState) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Save failure from the server, shown above the save button. */
  saveError?: string;
};

export function NexusMemberProfileDrawer({
  canDeactivateMember,
  editor,
  errors,
  isSaving = false,
  memberName,
  onChange,
  onClose,
  onEditorChange,
  onSubmit,
  saveError,
}: ProfileDrawerProps) {
  const locale = useLocale();
  const text = membersText(locale);
  const { divisions, directoryUnavailable } = useNexusClusterScope();
  const draft = editor.value;
  const isCreate = editor.mode === "create";

  function updateMembershipStatus(membershipStatus: NexusMemberStatus) {
    onEditorChange({
      ...editor,
      value: { ...editor.value, membershipStatus },
    });
  }

  return (
    <NexusWorkspaceDrawer
      closeLabel={
        isCreate ? text.tutupFormulirAnggotaBaru : text.tutupFormulirProfil
      }
      description={
        isCreate
          ? text.catatIdentitasDanKeanggotaanCoe
          : text.perbaruiIdentitasOrganisasiKontakBidang
      }
      eyebrow={text.anggotaCoeBht}
      onClose={onClose}
      title={
        isCreate
          ? text.tambahAnggota
          : fill(text.ubahProfilValue, { value: memberName ?? text.anggota2 })
      }
    >
      <form className={styles.drawerForm} noValidate onSubmit={onSubmit}>
        <section className={styles.drawerSection}>
          <div>
            <span>01</span>
            <h3>{text.identitasAnggota}</h3>
            <p>{text.informasiUtamaYangDipakaiPada}</p>
          </div>
          <div className={styles.formGrid}>
            <NexusMemberProfilePhoto
              onChange={({ avatarSrc, originalSrc, position }) =>
                onEditorChange({
                  ...editor,
                  value: {
                    ...editor.value,
                    avatarOriginalSrc: originalSrc,
                    avatarPosition: position,
                    avatarSrc,
                  },
                })
              }
              originalValue={draft.avatarOriginalSrc}
              personLabel={text.anggota}
              personName={draft.name}
              position={draft.avatarPosition}
              value={draft.avatarSrc}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.name}
              id="member-name"
              label={text.namaLengkap}
              name="name"
              onChange={onChange}
              required
              type="text"
              value={draft.name}
            />
            <NexusWorkspaceFormField
              locale={locale}
              hint={text.jikaKosongNamaLengkapAkan}
              id="member-preferred-name"
              label={text.namaPanggilan}
              name="preferredName"
              onChange={onChange}
              type="text"
              value={draft.preferredName}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.coeAssignment}
              id="member-coe-assignment"
              label={text.penugasanCoe}
              name="coeAssignment"
              onChange={onChange}
              required
              type="text"
              value={draft.coeAssignment}
            />
            <NexusWorkspaceFormField
              locale={locale}
              id="member-biography"
              label={text.ringkasanProfil}
              name="biography"
              onChange={onChange}
              type="textarea"
              value={draft.biography}
              wide
            />
          </div>
        </section>

        <section className={styles.drawerSection}>
          <div>
            <span>02</span>
            <h3>{text.tabLabels.membership}</h3>
            <p>{text.hubunganOrganisasiIniTetapTerpisah}</p>
          </div>
          <div className={styles.formGrid}>
            {canDeactivateMember ? (
              <NexusWorkspaceFormField
                locale={locale}
                id="member-status"
                label={text.statusKeanggotaan}
                name="membershipStatus"
                onChange={(event) =>
                  updateMembershipStatus(
                    event.currentTarget.value as NexusMemberStatus,
                  )
                }
                options={statusDefinitions
                  .filter((status) => status.id !== "all")
                  .map((status) => ({
                    label: text.statusLabels[status.id],
                    value: status.id,
                  }))}
                required
                type="select"
                value={draft.membershipStatus}
              />
            ) : null}
            <NexusWorkspaceFormField
              locale={locale}
              id="member-cluster"
              label={text.klaster}
              name="divisionPublicId"
              hint={
                directoryUnavailable
                  ? text.daftarKlasterBelumDapatDimuat
                  : text.pilihKlasterTempatAnggotaIni
              }
              onChange={onChange}
              options={[
                { label: text.belumMasukKlaster, value: "" },
                ...divisions.map((division) => ({
                  label: division.name,
                  value: division.publicId,
                })),
              ]}
              type="select"
              value={draft.divisionPublicId}
              disabled={directoryUnavailable || isSaving}
            />
            <NexusWorkspaceFormField
              locale={locale}
              id="member-joined-at"
              label={text.bergabungSejak}
              name="joinedAt"
              onChange={onChange}
              type="date"
              value={draft.joinedAt}
            />
            <label className={styles.visibilityControl}>
              <input
                checked={draft.publicProfile}
                onChange={(event) =>
                  onEditorChange({
                    ...editor,
                    value: {
                      ...editor.value,
                      publicProfile: event.currentTarget.checked,
                    },
                  })
                }
                type="checkbox"
              />
              <span>
                <strong>{text.izinkanProfilTampilPadaHalaman}</strong>
                <small>{text.informasiPublikTetapMengikutiProses}</small>
              </span>
            </label>
          </div>
        </section>

        <section className={styles.drawerSection}>
          <div>
            <span>03</span>
            <h3>{text.afiliasiKontak}</h3>
            <p>{text.unitOrganisasiDanKanalPersonal}</p>
          </div>
          <div className={styles.formGrid}>
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.primaryUnit}
              id="member-primary-unit"
              label={text.unitUtama}
              name="primaryUnit"
              onChange={onChange}
              required
              type="text"
              value={draft.primaryUnit}
              wide
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.institutionalEmail}
              id="member-institutional-email"
              label={text.emailInstitusiPersonal}
              name="institutionalEmail"
              onChange={onChange}
              type="email"
              value={draft.institutionalEmail}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.alternateEmail}
              id="member-alternate-email"
              label={text.emailAlternatif}
              name="alternateEmail"
              onChange={onChange}
              type="email"
              value={draft.alternateEmail}
            />
            <NexusWorkspaceFormField
              locale={locale}
              id="member-phone"
              label={text.nomorHp}
              name="phone"
              onChange={onChange}
              type="text"
              value={draft.phone}
            />
            <NexusWorkspaceFormField
              locale={locale}
              id="member-office"
              label={text.lokasiKerja}
              name="office"
              onChange={onChange}
              type="text"
              value={draft.office}
            />
          </div>
        </section>

        <section className={styles.drawerSection}>
          <div>
            <span>04</span>
            <h3>{text.bidangKeahlian}</h3>
            <p>{text.dipakaiUntukPencarianAnggotaDan}</p>
          </div>
          <div className={styles.formGrid}>
            <NexusWorkspaceFormField
              locale={locale}
              id="member-primary-expertise"
              label={text.bidangUtama}
              name="primaryExpertise"
              onChange={onChange}
              type="text"
              value={draft.primaryExpertise}
            />
            <NexusWorkspaceFormField
              locale={locale}
              hint={text.pisahkanBeberapaBidangDenganKoma}
              id="member-secondary-expertise"
              label={text.bidangLain}
              name="secondaryExpertise"
              onChange={onChange}
              type="text"
              value={draft.secondaryExpertise}
            />
          </div>
        </section>

        <section className={styles.drawerSection}>
          <div>
            <span>05</span>
            <h3>{text.identitasAkademik2}</h3>
            <p>{text.pengenalEksternalMembantuMembedakanKarya}</p>
          </div>
          <div className={styles.formGrid}>
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.sintaId}
              id="member-sinta-id"
              label={text.sintaId}
              name="sintaId"
              onChange={onChange}
              type="text"
              value={draft.sintaId}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.orcid}
              id="member-orcid"
              label={text.orcidId}
              name="orcid"
              onChange={onChange}
              type="text"
              value={draft.orcid}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.googleScholar}
              id="member-google-scholar"
              label={text.googleScholar}
              name="googleScholar"
              onChange={onChange}
              type="url"
              value={draft.googleScholar}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.scopusAuthorId}
              id="member-scopus-author-id"
              label={text.scopusAuthorId}
              name="scopusAuthorId"
              onChange={onChange}
              type="text"
              value={draft.scopusAuthorId}
            />
            <NexusWorkspaceFormField
              locale={locale}
              error={errors.researcherId}
              id="member-researcher-id"
              label={text.researcherid}
              name="researcherId"
              onChange={onChange}
              type="text"
              value={draft.researcherId}
            />
          </div>
        </section>

        {saveError ? <p role="alert">{saveError}</p> : null}
        <footer className={styles.drawerActions}>
          <NexusWorkspaceButton onClick={onClose} type="button">
            {text.batal}
          </NexusWorkspaceButton>
          <NexusWorkspaceButton
            disabled={isSaving}
            tone="primary"
            type="submit"
          >
            {isCreate ? text.tambahAnggota : text.simpanPerubahan}
          </NexusWorkspaceButton>
        </footer>
      </form>
    </NexusWorkspaceDrawer>
  );
}
