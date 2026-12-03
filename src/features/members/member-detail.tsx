"use client";

import Link from "next/link";
import type { KeyboardEvent } from "react";
import type { NexusMemberCapabilities } from "@/components/shell/workspace-access";
import {
  NexusWorkspaceButton,
  NexusWorkspaceLinkButton,
  NexusWorkspacePlannedButton,
} from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import { accountsText } from "@/features/accounts/accounts-text";
import { NexusAcademicIdentifierValue } from "@/features/members/member-academic";
import { relatedDataHref } from "@/features/members/member-identity";
import {
  displayMemberDate,
  displayMemberValue,
  MemberAvatar,
  MemberDetailCard,
  MemberGuidanceCard,
  MemberIcon,
  memberStatusTone,
} from "@/features/members/member-ui";
import styles from "@/features/members/members.module.css";
import type { NexusMemberViewRecord } from "@/features/members/members-content";
import { membersText } from "@/features/members/members-text";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

export type MemberDetailTab =
  | "access"
  | "academic"
  | "membership"
  | "profile"
  | "related";

const detailTabs: { id: MemberDetailTab }[] = [
  { id: "profile" },
  { id: "membership" },
  { id: "academic" },
  { id: "related" },
  { id: "access" },
];

const relatedCatalogs = [
  { id: "publications" },
  { id: "intellectual-property" },
  { id: "contracts" },
  { id: "academic" },
  { id: "activities" },
] as const;

export type MemberRelatedCatalogId = (typeof relatedCatalogs)[number]["id"];

const SINTA_PROFILE_URL =
  "https://sinta.kemdiktisaintek.go.id/authors/profile/";

type MemberDetailProps = {
  /** Account management from the Members page; when unavailable, the button shows as "Soon". */
  accountManagementAvailable?: boolean;
  activeTab: MemberDetailTab;
  canStartCollection: boolean;
  capabilities: NexusMemberCapabilities;
  /** Profile editing; when unavailable, the button shows as "Soon". */
  editingAvailable: boolean;
  member: NexusMemberViewRecord;
  onBack: () => void;
  onEdit: () => void;
  onOpenAcademicEditor: () => void;
  onTabChange: (tab: MemberDetailTab) => void;
  /** Official data catalogues that can be opened with this member filter. */
  relatedCatalogIds?: readonly MemberRelatedCatalogId[];
};

export function NexusMemberDetail({
  accountManagementAvailable = false,
  activeTab,
  canStartCollection,
  capabilities,
  editingAvailable,
  member,
  onBack,
  onEdit,
  onOpenAcademicEditor,
  onTabChange,
  relatedCatalogIds,
}: MemberDetailProps) {
  const locale = useLocale();
  const text = membersText(locale);
  const linkedAccount =
    member.accountAccess.kind === "LINKED"
      ? member.accountAccess.account
      : undefined;
  const accountRoleLabel = linkedAccount
    ? (linkedAccount.roleLabel ?? text.belumDitetapkan)
    : undefined;
  const visibleCatalogs = relatedCatalogs.filter(
    (catalog) => !relatedCatalogIds || relatedCatalogIds.includes(catalog.id),
  );
  const collectionParams = new URLSearchParams({
    member: member.id,
    name: member.name,
  });
  if (member.academic.sintaId) {
    collectionParams.set(
      "sinta",
      `${SINTA_PROFILE_URL}${member.academic.sintaId}`,
    );
  }
  if (member.academic.googleScholar) {
    collectionParams.set("scholar", member.academic.googleScholar);
  }
  const hasAcademicSource = Boolean(
    member.academic.sintaId || member.academic.googleScholar,
  );
  /*
   * An unavailable action shows to everyone with a "Soon" marker; once available, it follows the
   * account's authority.
   */
  const showsEditing = !editingAvailable || capabilities.canEditMember;
  const showsAccountManagement =
    !accountManagementAvailable || capabilities.canGrantAccess;

  function moveTab(
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = detailTabs.length - 1;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % detailTabs.length;
    }
    if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + detailTabs.length) % detailTabs.length;
    }
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = detailTabs[nextIndex];
    if (!nextTab) return;
    onTabChange(nextTab.id);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [nextIndex]?.focus();
  }

  return (
    <article className={styles.detail}>
      <div className={styles.detailToolbar}>
        <button className={styles.backButton} onClick={onBack} type="button">
          <MemberIcon name="arrow" />
          {text.kembaliKeDaftar}
        </button>
        <div className={styles.detailActions}>
          {showsEditing ? (
            editingAvailable ? (
              <NexusWorkspaceButton
                className={styles.detailActionButton}
                onClick={onEdit}
                type="button"
              >
                <MemberIcon name="edit" />
                {text.ubahProfil}
              </NexusWorkspaceButton>
            ) : (
              <NexusWorkspacePlannedButton
                locale={locale}
                className={styles.detailActionButton}
              >
                <MemberIcon name="edit" />
                {text.ubahProfil}
              </NexusWorkspacePlannedButton>
            )
          ) : null}
          {showsAccountManagement && member.accountAccess.kind === "NONE" ? (
            accountManagementAvailable ? (
              <NexusWorkspaceLinkButton
                className={styles.detailActionButton}
                href={`${workspaceHref(locale, "administration")}?inviteMember=${encodeURIComponent(member.id)}`}
                tone="primary"
              >
                <MemberIcon name="lock" />
                {text.beriAksesBhtNexus}
              </NexusWorkspaceLinkButton>
            ) : (
              <NexusWorkspacePlannedButton
                locale={locale}
                className={styles.detailActionButton}
                tone="primary"
              >
                <MemberIcon name="lock" />
                {text.beriAksesBhtNexus}
              </NexusWorkspacePlannedButton>
            )
          ) : null}
        </div>
      </div>

      <header className={styles.profileHero}>
        <MemberAvatar member={member} />
        <div className={styles.profileIdentity}>
          <h2>{member.name}</h2>
          <strong>{member.affiliation.primaryUnit}</strong>
          <p>{member.coeAssignment}</p>
          <div className={styles.contactLine}>
            {member.contact.institutionalEmail ? (
              <a href={`mailto:${member.contact.institutionalEmail}`}>
                <MemberIcon name="email" />
                {member.contact.institutionalEmail}
              </a>
            ) : (
              <span>
                <MemberIcon name="email" /> {text.emailPersonalBelumTercatat}
              </span>
            )}
            <span>
              <MemberIcon name="phone" />
              {displayMemberValue(text, member.contact.phone)}
            </span>
            <span>
              <MemberIcon name="location" />
              {displayMemberValue(text, member.affiliation.office)}
            </span>
          </div>
        </div>
        <dl className={styles.membershipSummary}>
          <div>
            <dt>{text.statusKeanggotaan}</dt>
            <dd>
              <span
                className={styles.statusBadge}
                data-tone={memberStatusTone(member.membership.status)}
              >
                {text.statusLabels[member.membership.status]}
              </span>
            </dd>
          </div>
          <div>
            <dt>{text.bergabungSejak}</dt>
            <dd>{displayMemberDate(text, member.membership.joinedAt)}</dd>
          </div>
          <div>
            <dt>{text.idAnggota}</dt>
            <dd title={member.id}>{displayRecordId(member.id)}</dd>
          </div>
        </dl>
      </header>

      <span className={styles.visuallyHidden} id="member-tabs-instructions">
        {text.gunakanTombolPanahKiriDan}
      </span>
      <div
        aria-describedby="member-tabs-instructions"
        aria-label={text.rincianAnggota}
        aria-orientation="horizontal"
        className={styles.detailTabs}
        role="tablist"
      >
        {detailTabs.map((tab, index) => (
          <button
            aria-controls={`member-panel-${tab.id}`}
            aria-keyshortcuts="ArrowLeft ArrowRight Home End"
            aria-selected={activeTab === tab.id}
            id={`member-tab-${tab.id}`}
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            onKeyDown={(event) => moveTab(event, index)}
            role="tab"
            tabIndex={activeTab === tab.id ? 0 : -1}
            type="button"
          >
            {text.tabLabels[tab.id]}
          </button>
        ))}
      </div>

      <div
        aria-labelledby={`member-tab-${activeTab}`}
        className={styles.detailPanel}
        id={`member-panel-${activeTab}`}
        role="tabpanel"
      >
        {activeTab === "profile" ? (
          <div className={styles.cardGrid}>
            <MemberDetailCard
              items={[
                { label: text.namaLengkap, value: member.name },
                {
                  label: text.namaPanggilan,
                  value: member.identity.preferredName,
                },
                {
                  label: text.emailInstitusiPersonal,
                  value: member.contact.institutionalEmail,
                },
                {
                  label: text.emailAlternatif,
                  value: member.contact.alternateEmail,
                },
                { label: text.nomorHp, value: member.contact.phone },
              ]}
              title={text.informasiUmum}
            />
            <MemberDetailCard
              items={[
                {
                  label: text.institusi,
                  value: member.affiliation.institution,
                },
                {
                  label: text.unitUtama,
                  value: member.affiliation.primaryUnit,
                },
                { label: text.penugasanCoe, value: member.coeAssignment },
                {
                  label: text.klasterRiset,
                  value: member.division?.name ?? text.belumDitetapkan,
                },
                { label: text.lokasiKerja, value: member.affiliation.office },
              ]}
              title={text.afiliasiUnit}
            />
            <MemberDetailCard
              items={[
                { label: text.bidangUtama, value: member.expertise.primary },
                {
                  label: text.bidangLain,
                  value:
                    member.expertise.secondary.length > 0 ? (
                      <span className={styles.tagList}>
                        {member.expertise.secondary.map((item) => (
                          <span key={item}>{item}</span>
                        ))}
                      </span>
                    ) : undefined,
                },
                { label: text.ringkasanProfil, value: member.biography },
              ]}
              title={text.bidangKeahlian}
              wide
            />
          </div>
        ) : null}

        {activeTab === "membership" ? (
          <div className={styles.cardGrid}>
            <MemberDetailCard
              items={[
                { label: text.idAnggota, value: member.id },
                {
                  label: text.status,
                  value: text.statusLabels[member.membership.status],
                },
                {
                  label: text.bergabungSejak,
                  value: displayMemberDate(text, member.membership.joinedAt),
                },
                {
                  label: text.profilPublik,
                  value: member.membership.publicProfile
                    ? "Diizinkan tampil"
                    : "Disembunyikan",
                },
              ]}
              title={text.keanggotaan}
            />
            <MemberDetailCard
              items={[
                {
                  label: text.institusi,
                  value: member.affiliation.institution,
                },
                {
                  label: text.unitUtama,
                  value: member.affiliation.primaryUnit,
                },
                { label: text.penugasan, value: member.coeAssignment },
                {
                  label: text.klasterRiset,
                  value: member.division?.name ?? text.belumDitetapkan,
                },
              ]}
              title={text.penempatanOrganisasi}
            />
          </div>
        ) : null}

        {activeTab === "academic" ? (
          <section className={styles.accessSection}>
            <MemberDetailCard
              items={[
                {
                  label: text.sintaId,
                  value: (
                    <NexusAcademicIdentifierValue
                      identifier="sintaId"
                      value={member.academic.sintaId}
                    />
                  ),
                },
                {
                  label: text.orcidId,
                  value: (
                    <NexusAcademicIdentifierValue
                      identifier="orcid"
                      value={member.academic.orcid}
                    />
                  ),
                },
                {
                  label: text.googleScholar,
                  value: (
                    <NexusAcademicIdentifierValue
                      identifier="googleScholar"
                      value={member.academic.googleScholar}
                    />
                  ),
                },
                {
                  label: text.scopusAuthorId,
                  value: (
                    <NexusAcademicIdentifierValue
                      identifier="scopusAuthorId"
                      value={member.academic.scopusAuthorId}
                    />
                  ),
                },
                {
                  label: text.researcherid,
                  value: (
                    <NexusAcademicIdentifierValue
                      identifier="researcherId"
                      value={member.academic.researcherId}
                    />
                  ),
                },
              ]}
              title={text.identitasAkademikRiset}
              wide
            />
            <MemberGuidanceCard
              action={
                hasAcademicSource && canStartCollection ? (
                  <NexusWorkspaceLinkButton
                    href={`${workspaceHref(locale, "collection")}?${collectionParams.toString()}`}
                    tone="primary"
                  >
                    {text.mulaiPengumpulan}
                    <MemberIcon name="chevron" />
                  </NexusWorkspaceLinkButton>
                ) : !hasAcademicSource && showsEditing ? (
                  editingAvailable ? (
                    <NexusWorkspaceButton
                      onClick={onOpenAcademicEditor}
                      type="button"
                    >
                      {text.lengkapiIdentitasAkademik}
                    </NexusWorkspaceButton>
                  ) : (
                    <NexusWorkspacePlannedButton locale={locale}>
                      {text.lengkapiIdentitasAkademik}
                    </NexusWorkspacePlannedButton>
                  )
                ) : !hasAcademicSource ? (
                  <small>{text.identitasAkademikBelumTersedia}</small>
                ) : undefined
              }
              description={text.gunakanSintaDanGoogleScholar}
              icon="download"
              title={text.kumpulkanDataAkademik}
            />
          </section>
        ) : null}

        {activeTab === "related" ? (
          <section className={styles.relatedSection}>
            <div>
              <h3>{text.dataResmiYangTerkaitDengan}</h3>
              <p>{text.pilihKatalogUntukMelihatData}</p>
            </div>
            <div className={styles.relatedGrid}>
              {visibleCatalogs.map((catalog) => (
                <Link
                  href={relatedDataHref(
                    workspaceHref(locale, catalog.id),
                    member.id,
                  )}
                  key={catalog.id}
                >
                  <span>{text.relatedCatalogs[catalog.id].label}</span>
                  <small>{text.relatedCatalogs[catalog.id].description}</small>
                  <strong>
                    {text.bukaDataTerkait} <MemberIcon name="chevron" />
                  </strong>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {activeTab === "access" ? (
          <section className={styles.accessSection}>
            {member.accountAccess.kind === "LINKED" && linkedAccount ? (
              <>
                <div className={styles.cardGrid}>
                  <MemberDetailCard
                    items={[
                      { label: text.emailAkun, value: linkedAccount.email },
                      {
                        label: text.statusAkun,
                        value: linkedAccount.status
                          ? accountsText(locale).statusLabels[
                              linkedAccount.status
                            ]
                          : undefined,
                      },
                      {
                        label: text.hubunganProfil,
                        value: text.terhubungKeAnggotaIni,
                      },
                    ]}
                    title={text.akunBhtNexus}
                  />
                  <MemberDetailCard
                    items={[
                      {
                        label: text.peranAkun,
                        value: accountRoleLabel,
                      },
                      {
                        label: text.ringkasanAkses,
                        value: text.rincianIzinMengikutiKebijakanAkses,
                      },
                    ]}
                    title={text.ringkasanAkses}
                  />
                </div>
                <MemberGuidanceCard
                  action={
                    showsAccountManagement ? (
                      accountManagementAvailable ? (
                        <NexusWorkspaceLinkButton
                          href={`${workspaceHref(locale, "administration")}?account=${encodeURIComponent(linkedAccount.id)}`}
                          tone="primary"
                        >
                          {text.kelolaAkun}
                          <MemberIcon name="chevron" />
                        </NexusWorkspaceLinkButton>
                      ) : (
                        <NexusWorkspacePlannedButton
                          locale={locale}
                          tone="primary"
                        >
                          {text.kelolaAkun}
                        </NexusWorkspacePlannedButton>
                      )
                    ) : undefined
                  }
                  description={text.menangguhkanAkunTidakMenghapusProfil}
                  icon="link"
                  title={text.akunTerhubungKeProfilAnggota}
                />
              </>
            ) : member.accountAccess.kind === "CONFLICT" ? (
              <div className={styles.accessEmpty} data-state="conflict">
                <span aria-hidden="true">
                  <MemberIcon name="link" />
                </span>
                <h3>{text.hubunganAkunPerluDiperiksa}</h3>
                <p>{text.terdapatCatatanAkunYangBertentangan}</p>
                {showsAccountManagement ? (
                  accountManagementAvailable ? (
                    <NexusWorkspaceLinkButton
                      href={
                        member.accountAccess.accountIds[0]
                          ? `${workspaceHref(locale, "administration")}?account=${encodeURIComponent(member.accountAccess.accountIds[0])}`
                          : workspaceHref(locale, "administration")
                      }
                      tone="primary"
                    >
                      {text.tinjauDiAdministrasi}
                    </NexusWorkspaceLinkButton>
                  ) : (
                    <NexusWorkspacePlannedButton locale={locale} tone="primary">
                      {text.tinjauDiAdministrasi}
                    </NexusWorkspacePlannedButton>
                  )
                ) : null}
                <small>{text.periksaHubunganYangBenarSebelum}</small>
              </div>
            ) : (
              <div className={styles.accessEmpty}>
                <span aria-hidden="true">
                  <MemberIcon name="lock" />
                </span>
                <h3>{text.belumMemilikiAksesBhtNexus}</h3>
                <p>{text.anggotaTetapDapatDicatatTanpa}</p>
                {showsAccountManagement ? (
                  accountManagementAvailable ? (
                    <>
                      <NexusWorkspaceLinkButton
                        href={`${workspaceHref(locale, "administration")}?inviteMember=${encodeURIComponent(member.id)}`}
                        tone="primary"
                      >
                        {text.beriAksesBhtNexus}
                      </NexusWorkspaceLinkButton>
                      <small>{text.alurUndanganAkanDibukaDengan}</small>
                    </>
                  ) : (
                    <NexusWorkspacePlannedButton locale={locale} tone="primary">
                      {text.beriAksesBhtNexus}
                    </NexusWorkspacePlannedButton>
                  )
                ) : null}
              </div>
            )}
          </section>
        ) : null}
      </div>

      {member.updatedAt ? (
        <footer className={styles.updatedMeta}>
          <MemberIcon name="calendar" />
          {text.terakhirDiperbarui} {member.updatedAt}
        </footer>
      ) : null}
    </article>
  );
}
