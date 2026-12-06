"use client";

import Image from "next/image";
import type { NexusAdministrationCapabilities } from "@/components/shell/workspace-access";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import {
  NexusWorkspaceButton,
  NexusWorkspaceLinkButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import {
  type NexusAccessSummaryModule,
  type NexusRoleResolution,
  nexusRoleAccessSummary,
  nexusRoleHealth,
} from "@/shared/access-policy/access-policy";
import { nexusAccountSpecialAccessLabel } from "@/shared/accounts/account-special-access";
import { accountsText } from "@/shared/accounts/accounts-text";
import type {
  NexusAccountSpecialAccess,
  NexusAdministrationAccount,
} from "@/shared/accounts/administration-content";
import { NexusAdministrationIcon } from "@/shared/accounts/administration-icons";
import type { NexusResolvedAdministrationRelationship } from "@/shared/accounts/administration-relationship";
import { administrationText } from "@/shared/accounts/administration-text";
import type { NexusProfileView } from "@/shared/accounts/profile-model";
import { profileText } from "@/shared/accounts/profile-text";
import { relatedDataHref } from "@/shared/members/member-identity";
import styles from "./administration.module.css";

type NexusAdministrationDetailProps = {
  /** Module catalogue for the role coverage summary; empty when unreadable. */
  accessModules: readonly NexusAccessSummaryModule[];
  account: NexusAdministrationAccount;
  actionError?: string;
  canOpenMembers: boolean;
  capabilities: NexusAdministrationCapabilities;
  /**
   * Resending and cancelling an invitation. Until available, the action stays visible as designed
   * with a "Soon" marker.
   */
  invitationActionsAvailable: boolean;
  isActionPending: boolean;
  isOwnAccount: boolean;
  onCancelInvitation: () => void;
  onClose: () => void;
  onEditAccess: () => void;
  onEditRelationship: () => void;
  onManageSpecialAccess: () => void;
  onRefreshInvitation: () => void;
  onRestore: () => void;
  onSuspend: () => void;
  profile: NexusProfileView;
  relationship: NexusResolvedAdministrationRelationship;
  role: NexusRoleResolution;
  specialAccessCount: NexusAccountSpecialAccess;
};

function statusTone(status: NexusAdministrationAccount["status"]) {
  if (status === "ACTIVE") return "positive";
  if (status === "INVITED") return "warning";
  return "danger";
}

/**
 * Same profile projection for every account, from the shared profile resolver, so Administration
 * never shows another version of the same personal information.
 */
function AccountProfileSummary({ profile }: { profile: NexusProfileView }) {
  const locale = useLocale();
  const text = administrationText(locale);
  const missingLabels = profile.missingRequiredFields.map(
    (field) => profileText(locale).requiredFieldLabels[field],
  );

  /*
   * Profile details are not read with the account list, so only the name is shown and no field is
   * declared empty.
   */
  if (profile.account.personalProfileKnown === false) {
    return (
      <div className={styles.profileSummary} data-standalone="true">
        <span aria-hidden="true" className={styles.profileSummaryAvatar}>
          {profile.initials}
        </span>
        <div>
          <strong>{profile.fullName.trim() || profile.displayName}</strong>
          <small>{text.rincianProfilDikelolaPemilikAkun}</small>
        </div>
      </div>
    );
  }

  if (!profile.hasPersonalData) {
    return (
      <div className={styles.relationCard} data-relationship="UNLINKED">
        <div className={styles.relationCardContent}>
          <span>{text.profilPengguna}</span>
          <strong>{text.profilPenggunaBelumDilengkapi}</strong>
          <small>{text.pemilikAkunBelumMengisiInformasi}</small>
        </div>
      </div>
    );
  }

  return (
    <>
      {!profile.isComplete ? (
        <div className={styles.relationCard} data-relationship="UNLINKED">
          <div className={styles.relationCardContent}>
            <span>{text.profilPengguna}</span>
            <strong>{text.profilPenggunaTerisiSebagian}</strong>
            <small>
              {missingLabels.join(text.dan)} {text.belumDiisiPemilikAkunDapat}
            </small>
          </div>
        </div>
      ) : null}
      <div className={styles.profileSummary}>
        <span aria-hidden="true" className={styles.profileSummaryAvatar}>
          {profile.avatarSrc ? (
            <Image
              alt=""
              fill
              sizes="48px"
              src={profile.avatarSrc}
              style={{
                objectPosition: `${profile.avatarPosition.x}% ${profile.avatarPosition.y}%`,
              }}
              unoptimized={
                typeof profile.avatarSrc === "string" &&
                profile.avatarSrc.startsWith("data:")
              }
            />
          ) : (
            profile.initials
          )}
        </span>
        <div>
          <strong>{profile.fullName.trim() || text.belumTercatat}</strong>
          <small>
            {profile.source === "MEMBER"
              ? text.mengikutiProfilAnggotaCoeBht
              : text.informasiPribadiMilikAkunIni}
          </small>
        </div>
      </div>
      <dl className={styles.definitionGrid}>
        <div>
          <dt>{text.namaPanggilan}</dt>
          <dd>{profile.preferredName.trim() || text.belumTercatat}</dd>
        </div>
        <div>
          <dt>{text.nomorHp}</dt>
          <dd>{profile.phone.trim() || text.belumTercatat}</dd>
        </div>
        <div>
          <dt>{text.emailAlternatif}</dt>
          <dd>{profile.alternateEmail.trim() || text.belumTercatat}</dd>
        </div>
      </dl>
    </>
  );
}

function AccountRelationshipSummary({
  canManageRelationship,
  canOpenMembers,
  onEditRelationship,
  relationship,
}: {
  canManageRelationship: boolean;
  canOpenMembers: boolean;
  onEditRelationship: () => void;
  relationship: NexusResolvedAdministrationRelationship;
}) {
  const locale = useLocale();
  const text = administrationText(locale);
  const manageRelationshipAction = canManageRelationship ? (
    <NexusWorkspaceButton
      className={styles.relationManageButton}
      onClick={onEditRelationship}
      type="button"
    >
      <NexusAdministrationIcon name="link" />
      {text.ubahHubungan}
    </NexusWorkspaceButton>
  ) : null;

  if (relationship.kind === "LINKED") {
    return (
      <div className={styles.relationCard} data-relationship="LINKED">
        <div className={styles.relationCardContent}>
          <span title={relationship.member.id}>
            {displayRecordId(relationship.member.id)}
          </span>
          <strong>{relationship.member.name}</strong>
          {relationship.member.assignment ? (
            <small>{relationship.member.assignment}</small>
          ) : null}
        </div>
        {canOpenMembers || manageRelationshipAction ? (
          <div className={styles.relationCardActions}>
            {canOpenMembers ? (
              <NexusWorkspaceLinkButton
                href={relatedDataHref(
                  workspaceHref(locale, "members"),
                  relationship.member.id,
                )}
              >
                {text.bukaAnggota}
              </NexusWorkspaceLinkButton>
            ) : null}
            {manageRelationshipAction}
          </div>
        ) : null}
      </div>
    );
  }

  if (relationship.kind === "NON_MEMBER") {
    return (
      <div className={styles.relationCard} data-relationship="NON_MEMBER">
        <div className={styles.relationCardContent}>
          <span>{text.akunNonAnggota}</span>
          <strong>{text.tidakMemerlukanProfilAnggota}</strong>
          <small>{text.akunIniTidakDitautkanKe}</small>
        </div>
        {manageRelationshipAction ? (
          <div className={styles.relationCardActions}>
            {manageRelationshipAction}
          </div>
        ) : null}
      </div>
    );
  }

  if (relationship.kind === "UNLINKED") {
    return (
      <div className={styles.relationCard} data-relationship="UNLINKED">
        <div className={styles.relationCardContent}>
          <span>{text.belumDihubungkan}</span>
          <strong>{text.hubunganAnggotaBelumDitentukan}</strong>
          <small>{text.periksaApakahAkunIniPerlu}</small>
        </div>
        {canOpenMembers || manageRelationshipAction ? (
          <div className={styles.relationCardActions}>
            {canOpenMembers ? (
              <NexusWorkspaceLinkButton href={workspaceHref(locale, "members")}>
                {text.bukaDirektoriAnggota}
              </NexusWorkspaceLinkButton>
            ) : null}
            {manageRelationshipAction}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={styles.relationCard} data-relationship="CONFLICT">
      <div className={styles.relationCardContent}>
        <span>{text.perluDiperiksa}</span>
        <strong>{text.hubunganAkunTidakKonsisten}</strong>
        <small>{text.catatanHubunganAkunTidakLengkap}</small>
        {relationship.conflictingAccountId ? (
          <small>
            {text.hubunganJugaDicatatPadaAkun}{" "}
            {relationship.conflictingAccountId}.
          </small>
        ) : null}
      </div>
      {(relationship.member && canOpenMembers) || manageRelationshipAction ? (
        <div className={styles.relationCardActions}>
          {relationship.member && canOpenMembers ? (
            <NexusWorkspaceLinkButton
              href={relatedDataHref("/nexus/anggota", relationship.member.id)}
            >
              {text.bukaAnggota}
            </NexusWorkspaceLinkButton>
          ) : null}
          {manageRelationshipAction}
        </div>
      ) : null}
    </div>
  );
}

/** Account action: a normal button, or one with a "Soon" marker when unavailable. */
function AccountAction({
  available,
  children,
  disabled,
  onClick,
  tone,
}: {
  available: boolean;
  children: string;
  disabled: boolean;
  onClick: () => void;
  tone?: "danger" | "primary";
}) {
  return available ? (
    <NexusWorkspaceButton
      disabled={disabled}
      onClick={onClick}
      tone={tone}
      type="button"
    >
      {children}
    </NexusWorkspaceButton>
  ) : null;
}

export function NexusAdministrationDetail({
  accessModules,
  account,
  actionError,
  canOpenMembers,
  capabilities,
  invitationActionsAvailable,
  isActionPending,
  isOwnAccount,
  onCancelInvitation,
  onClose,
  onEditAccess,
  onEditRelationship,
  onManageSpecialAccess,
  onRefreshInvitation,
  onRestore,
  onSuspend,
  profile,
  relationship,
  role,
  specialAccessCount,
}: NexusAdministrationDetailProps) {
  const locale = useLocale();
  const text = administrationText(locale);
  const roleHealth = nexusRoleHealth(locale, role);
  const roleDescription =
    role.kind === "KNOWN"
      ? roleHealth.isUsable
        ? role.role.description
        : text.peranIniSudahDinonaktifkanSehingga
      : role.kind === "UNKNOWN"
        ? text.peranYangTersimpanTidakLagi2
        : text.peranPerluDitetapkanSebelumAkun;

  return (
    <NexusWorkspaceDrawer
      closeLabel={text.tutupDetailAkun}
      description={text.tinjauIdentitasAkunHubunganAnggota}
      eyebrow={text.akunAkses}
      onClose={onClose}
      title={text.detailAkun}
    >
      <div className={styles.detailStack}>
        <header className={styles.detailHero}>
          <span aria-hidden="true" className={styles.detailAvatar}>
            {profile.avatarSrc ? (
              <Image
                alt=""
                fill
                sizes="64px"
                src={profile.avatarSrc}
                style={{
                  objectPosition: `${profile.avatarPosition.x}% ${profile.avatarPosition.y}%`,
                }}
                unoptimized={
                  typeof profile.avatarSrc === "string" &&
                  profile.avatarSrc.startsWith("data:")
                }
              />
            ) : (
              profile.initials
            )}
          </span>
          <div className={styles.detailIdentity}>
            <span
              className={styles.statusBadge}
              data-tone={statusTone(account.status)}
            >
              {accountsText(locale).statusLabels[account.status]}
            </span>
            <h3>{profile.displayName}</h3>
            <p>{account.email}</p>
            <small title={account.id}>{displayRecordId(account.id)}</small>
          </div>
        </header>

        <section className={styles.detailSection}>
          <header>
            <span aria-hidden="true">
              <NexusAdministrationIcon name="account" />
            </span>
            <div>
              <h3>{text.informasiAkun}</h3>
              <p>{text.emailMenjadiIdentitasMasukDan}</p>
            </div>
          </header>
          <dl className={styles.definitionGrid}>
            <div>
              <dt>{text.email}</dt>
              <dd>{account.email}</dd>
            </div>
            <div>
              <dt>{text.dibuatPada}</dt>
              <dd>{account.createdAt}</dd>
            </div>
            <div>
              <dt>{text.dibuatOleh}</dt>
              <dd>{account.createdBy}</dd>
            </div>
            <div>
              <dt>{text.aktivitasTerakhir}</dt>
              <dd>
                {account.lastActiveAt ??
                  (account.status === "INVITED"
                    ? text.belumPernahMasuk
                    : text.belumTersedia)}
              </dd>
            </div>
            <div>
              <dt>{text.terakhirDiperbarui}</dt>
              <dd>{account.updatedAt}</dd>
            </div>
          </dl>
        </section>

        <section className={styles.detailSection}>
          <header>
            <span aria-hidden="true">
              <NexusAdministrationIcon name="account" />
            </span>
            <div>
              <h3>{text.profilPengguna2}</h3>
              <p>{text.informasiPribadiDiisiOlehPemilik}</p>
            </div>
          </header>
          <AccountProfileSummary profile={profile} />
        </section>

        <section className={styles.detailSection}>
          <header>
            <span aria-hidden="true">
              <NexusAdministrationIcon name="link" />
            </span>
            <div>
              <h3>{text.hubunganAnggota}</h3>
              <p>{text.akunDanProfilAnggotaTetap}</p>
            </div>
          </header>
          <AccountRelationshipSummary
            canManageRelationship={capabilities.canManageAccess}
            canOpenMembers={canOpenMembers}
            onEditRelationship={onEditRelationship}
            relationship={relationship}
          />
        </section>

        <section className={styles.detailSection}>
          <header>
            <span aria-hidden="true">
              <NexusAdministrationIcon name="shield" />
            </span>
            <div>
              <h3>{text.peranAmpHakAkses}</h3>
              <p>{text.peranMenetapkanHakAksesBawaan}</p>
            </div>
          </header>
          <div className={styles.roleSummary}>
            <div>
              <span>{text.peranSaatIni}</span>
              <strong>{roleHealth.label}</strong>
              {roleHealth.note ? (
                <span className={styles.roleStateFlag}>{roleHealth.note}</span>
              ) : null}
              <p>{roleDescription}</p>
            </div>
            {roleHealth.isUsable &&
            role.kind === "KNOWN" &&
            accessModules.length > 0 ? (
              <ul aria-label={text.cakupanHakAksesBawaanPeran}>
                {nexusRoleAccessSummary(locale, role.role, accessModules).map(
                  (item) => (
                    <li key={item}>{item}</li>
                  ),
                )}
              </ul>
            ) : null}
          </div>
          <div className={styles.specialAccessCard}>
            <div>
              <span>{text.aksesKhusus}</span>
              <strong>
                {nexusAccountSpecialAccessLabel(
                  accountsText(locale),
                  specialAccessCount,
                )}
              </strong>
              <small>
                {roleHealth.isUsable
                  ? text.penyesuaianBerlakuHanyaUntukAkun
                  : text.tetapkanPeranAktifLebihDahulu}
              </small>
            </div>
            {capabilities.canManageUserOverrides ? (
              <NexusWorkspaceButton
                onClick={onManageSpecialAccess}
                type="button"
              >
                {text.kelolaAksesKhusus}
              </NexusWorkspaceButton>
            ) : null}
          </div>
        </section>

        <section className={styles.detailSection}>
          <header>
            <span aria-hidden="true">
              <NexusAdministrationIcon name="key" />
            </span>
            <div>
              <h3>{text.tindakan}</h3>
              <p>{text.hanyaTindakanYangSesuaiDengan}</p>
            </div>
          </header>
          {isOwnAccount &&
          (capabilities.canManageAccess ||
            capabilities.canManageAccountStatus) ? (
            <div className={styles.detailActionNotice}>
              <NexusWorkspaceNotice>
                {text.iniAkunAndaSendiriPeran}
              </NexusWorkspaceNotice>
            </div>
          ) : null}
          {actionError ? (
            <div className={styles.detailActionNotice} role="alert">
              <NexusWorkspaceNotice tone="danger">
                {actionError}
              </NexusWorkspaceNotice>
            </div>
          ) : null}
          <div className={styles.detailActions}>
            {!isOwnAccount &&
            capabilities.canManageAccess &&
            (account.status === "ACTIVE" || !roleHealth.isUsable) ? (
              <NexusWorkspaceButton
                disabled={isActionPending}
                onClick={onEditAccess}
                type="button"
              >
                {roleHealth.isUsable ? text.ubahAkses : text.tetapkanPeran}
              </NexusWorkspaceButton>
            ) : null}

            {!isOwnAccount &&
            account.status === "ACTIVE" &&
            capabilities.canManageAccountStatus ? (
              <NexusWorkspaceButton
                disabled={isActionPending}
                onClick={onSuspend}
                tone="danger"
                type="button"
              >
                {isActionPending ? "Menyimpan…" : text.tangguhkanAkses}
              </NexusWorkspaceButton>
            ) : null}

            {account.status === "INVITED" ? (
              <>
                {capabilities.canInviteAccount ? (
                  <AccountAction
                    available={invitationActionsAvailable}
                    disabled={isActionPending}
                    onClick={onRefreshInvitation}
                  >
                    {text.perbaruiUndangan}
                  </AccountAction>
                ) : null}
                {capabilities.canManageAccountStatus ? (
                  <AccountAction
                    available={invitationActionsAvailable}
                    disabled={isActionPending}
                    onClick={onCancelInvitation}
                    tone="danger"
                  >
                    {text.batalkanUndangan}
                  </AccountAction>
                ) : null}
              </>
            ) : null}

            {account.status === "SUSPENDED" &&
            capabilities.canManageAccountStatus ? (
              <NexusWorkspaceButton
                disabled={isActionPending}
                onClick={onRestore}
                tone="primary"
                type="button"
              >
                {isActionPending ? "Menyimpan…" : text.pulihkanAkses}
              </NexusWorkspaceButton>
            ) : null}
          </div>
          <p className={styles.auditBoundary}>
            {text.pastikanPeranDanStatusAkun}
          </p>
        </section>
      </div>
    </NexusWorkspaceDrawer>
  );
}
