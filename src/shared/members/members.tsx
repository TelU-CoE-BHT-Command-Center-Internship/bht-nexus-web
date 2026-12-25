"use client";

import { ANNOUNCEMENT_VISIBLE_MS, MEMBERS_PAGE_SIZE } from "@configs/limits";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { NexusMemberCapabilities } from "@/components/shell/workspace-access";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { normalizeWorkspaceSearch } from "@/components/workspace/workspace-format";
import { workspaceHref } from "@/i18n/nexus-routes";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import {
  createMember,
  updateMember,
  updateMemberAvatar,
} from "@/lib/api-members";
import {
  type MemberDetailTab,
  type MemberRelatedCatalogId,
  NexusMemberDetail,
} from "@/shared/members/member-detail";
import { NexusMemberDirectory } from "@/shared/members/member-directory";
import { shrinkMemberPhoto } from "@/shared/members/member-photo-crop";
import { NexusMemberProfileDrawer } from "@/shared/members/member-profile-drawer";
import {
  memberWriteBodyFromRecord,
  useNexusMemberDetail,
  useNexusMemberDirectory,
} from "@/shared/members/member-server";
import { MemberIcon } from "@/shared/members/member-ui";
import styles from "@/shared/members/members.module.css";
import type {
  NexusMemberRecord,
  NexusMembersContent,
  NexusMemberViewRecord,
} from "@/shared/members/members-content";
import {
  createEditDraft,
  createNewMemberDraft,
  type MemberProfileErrors,
  memberRecordFromDraft,
  type ProfileEditorState,
  profileDraftIsDirty,
  type statusDefinitions,
  validateMemberProfile,
} from "@/shared/members/members-model";
import { membersText } from "@/shared/members/members-text";

type StatusFilter = (typeof statusDefinitions)[number]["id"];

type NexusMembersProps = {
  capabilities: NexusMemberCapabilities;
  /** Collection can start from the member's academic identities. */
  canStartCollection: boolean;
  content: NexusMembersContent;
  initialMemberId?: string;
  relatedCatalogIds?: readonly MemberRelatedCatalogId[];
};

function memberMatchesQuery(member: NexusMemberRecord, query: string) {
  const searchable = normalizeWorkspaceSearch(
    [
      member.name,
      member.coeAssignment,
      member.affiliation.primaryUnit,
      member.expertise.primary,
      member.expertise.secondary.join(" "),
      member.academic.sintaId,
      member.academic.orcid,
      member.academic.scopusAuthorId,
      member.academic.researcherId,
    ]
      .filter(Boolean)
      .join(" "),
  );
  return searchable.includes(normalizeWorkspaceSearch(query));
}

export function NexusMembers({
  capabilities,
  canStartCollection,
  content,
  initialMemberId,
  relatedCatalogIds,
}: NexusMembersProps) {
  const locale = useLocale();
  const text = membersText(locale);
  const router = useRouter();
  const directory = useNexusMemberDirectory();
  const records: readonly NexusMemberViewRecord[] = directory.records;
  const isDirectoryReady = directory.state === "ready";
  const initialMemberIsKnown =
    !initialMemberId ||
    !isDirectoryReady ||
    records.some((member) => member.id === initialMemberId);
  const [selectedMemberId, setSelectedMemberId] = useState(
    initialMemberId ?? "",
  );
  const [invalidMemberContextDismissed, setInvalidMemberContextDismissed] =
    useState(false);
  const [activeStatus, setActiveStatus] = useState<StatusFilter>("all");
  const [activeDetailTab, setActiveDetailTab] =
    useState<MemberDetailTab>("profile");
  const [currentPage, setCurrentPage] = useState(1);
  const [fieldFilter, setFieldFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mobileView, setMobileView] = useState<"detail" | "list">("list");
  const [profileEditor, setProfileEditor] = useState<ProfileEditorState | null>(
    null,
  );
  const [profileErrors, setProfileErrors] = useState<MemberProfileErrors>({});
  const createdMemberId = useRef<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState("");
  const [profileDiscardConfirmationOpen, setProfileDiscardConfirmationOpen] =
    useState(false);

  useEffect(() => {
    if (!announcement) return;

    const timeoutId = window.setTimeout(
      () => setAnnouncement(""),
      ANNOUNCEMENT_VISIBLE_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [announcement]);

  useEffect(() => {
    setInvalidMemberContextDismissed(false);
    if (!initialMemberId) return;
    setSelectedMemberId(initialMemberId);
  }, [initialMemberId]);

  const fieldOptions = useMemo(
    () =>
      Array.from(
        new Set(records.map((member) => member.coeAssignment).filter(Boolean)),
      ).sort((first, second) => first.localeCompare(second, "id-ID")),
    [records],
  );

  const filteredMembers = useMemo(
    () =>
      records.filter((member) => {
        const matchesStatus =
          activeStatus === "all" || member.membership.status === activeStatus;
        const matchesAssignment =
          fieldFilter === "all" || member.coeAssignment === fieldFilter;
        return (
          matchesStatus &&
          matchesAssignment &&
          memberMatchesQuery(member, query)
        );
      }),
    [activeStatus, fieldFilter, query, records],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredMembers.length / MEMBERS_PAGE_SIZE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const visibleMembers = filteredMembers.slice(
    (safePage - 1) * MEMBERS_PAGE_SIZE,
    safePage * MEMBERS_PAGE_SIZE,
  );
  const showsInvalidContext =
    Boolean(initialMemberId) &&
    !initialMemberIsKnown &&
    !invalidMemberContextDismissed;
  const selectedMember = showsInvalidContext
    ? undefined
    : (filteredMembers.find((member) => member.id === selectedMemberId) ??
      filteredMembers[0]);
  const detail = useNexusMemberDetail(selectedMember?.id);

  function selectFirstResult() {
    setSelectedMemberId("");
    setCurrentPage(1);
    setActiveDetailTab("profile");
  }

  function selectMember(memberId: string) {
    setSelectedMemberId(memberId);
    setActiveDetailTab("profile");
    setMobileView("detail");
  }

  function resetFilters() {
    setActiveStatus("all");
    setFieldFilter("all");
    setQuery("");
    setCurrentPage(1);
    setSelectedMemberId(records[0]?.id ?? "");
    setFilterOpen(false);
  }

  function openNewMemberEditor() {
    const value = createNewMemberDraft();
    setProfileErrors({});
    setProfileSaveError("");
    createdMemberId.current = null;
    setProfileEditor({ initialValue: value, mode: "create", value });
  }

  function openMemberEditor() {
    if (!detail.record) return;
    const value = createEditDraft(detail.record);
    setProfileErrors({});
    setProfileSaveError("");
    setProfileEditor({ initialValue: value, mode: "edit", value });
  }

  function requestCloseProfileEditor() {
    if (profileEditor && profileDraftIsDirty(profileEditor)) {
      setProfileDiscardConfirmationOpen(true);
      return;
    }
    closeProfileEditor();
  }

  function closeProfileEditor() {
    setProfileDiscardConfirmationOpen(false);
    setProfileErrors({});
    setProfileEditor(null);
  }

  function changeProfileDraft(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const field = event.currentTarget.name as keyof ProfileEditorState["value"];
    const value = event.currentTarget.value;
    setProfileEditor((current) =>
      current
        ? { ...current, value: { ...current.value, [field]: value } }
        : current,
    );
    setProfileErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profileEditor || isSavingProfile) return;
    const currentMember =
      profileEditor.mode === "edit" ? detail.record : undefined;
    const errors = validateMemberProfile(
      text,
      profileEditor.value,
      records,
      currentMember?.id,
    );
    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      const firstField = Object.keys(errors)[0];
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`[name="${firstField}"]`)?.focus(),
      );
      return;
    }

    const savedMember = memberRecordFromDraft(
      profileEditor.value,
      currentMember,
      locale,
    );
    const body = memberWriteBodyFromRecord(savedMember);
    const avatar = savedMember.avatarSrc;
    const avatarChanged =
      avatar !== profileEditor.initialValue.avatarSrc &&
      (typeof avatar === "string" || !avatar);
    setIsSavingProfile(true);
    setProfileSaveError("");
    try {
      // When the photo of a new member was refused, saving again updates that member instead of adding a second one
      const existingId =
        profileEditor.mode === "create"
          ? createdMemberId.current
          : savedMember.id;
      const stored = existingId
        ? await updateMember(existingId, body)
        : await createMember(body);
      if (profileEditor.mode === "create") {
        createdMemberId.current = stored.publicId;
      }
      if (avatarChanged) {
        const original = savedMember.avatarOriginalSrc;
        await updateMemberAvatar(
          stored.publicId,
          typeof avatar === "string"
            ? {
                avatarOriginalSrc:
                  typeof original === "string"
                    ? await shrinkMemberPhoto(text, original)
                    : undefined,
                avatarPosition: savedMember.avatarPosition,
                avatarSrc: avatar,
              }
            : { avatarSrc: null },
        );
      }
      directory.refresh();
      detail.reload(stored.publicId);
      setAnnouncement(
        profileEditor.mode === "create"
          ? text.anggotaBaruBerhasilDitambahkan
          : text.perubahanProfilAnggotaBerhasilDisimpan,
      );
      setSelectedMemberId(stored.publicId);
      setActiveStatus("all");
      setFieldFilter("all");
      setQuery("");
      setCurrentPage(1);
      setMobileView("detail");
      setProfileErrors({});
      setProfileEditor(null);
    } catch (error) {
      setProfileSaveError(
        apiErrorMessage(error, text.profilAnggotaBelumDapatDisimpan, locale),
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  function renderDetail() {
    /*
     * Directory load and error states already show in the member list; the detail panel does not
     * repeat them.
     */
    if (directory.state === "loading") {
      return (
        <article
          aria-busy="true"
          className={`${styles.detail} ${styles.detailEmpty}`}
        />
      );
    }

    if (directory.state === "error") {
      return (
        <article className={`${styles.detail} ${styles.detailEmpty}`}>
          <div className={styles.detailEmptyContent}>
            <h2>{text.rincianAnggotaBelumTersedia}</h2>
            <p>{text.rincianAkanTampilDiSini}</p>
          </div>
        </article>
      );
    }

    if (selectedMember && detail.state === "ready" && detail.record) {
      return (
        <NexusMemberDetail
          accountManagementAvailable
          activeTab={activeDetailTab}
          canStartCollection={canStartCollection}
          capabilities={capabilities}
          editingAvailable
          member={detail.record}
          onBack={() => setMobileView("list")}
          onEdit={openMemberEditor}
          onOpenAcademicEditor={openMemberEditor}
          onTabChange={setActiveDetailTab}
          relatedCatalogIds={relatedCatalogIds}
        />
      );
    }

    if (selectedMember && detail.state === "error") {
      return (
        <article className={`${styles.detail} ${styles.detailEmpty}`}>
          <div className={styles.detailEmptyContent} role="alert">
            <h2>
              {detail.notFound
                ? text.profilAnggotaTidakDitemukan
                : text.rincianAnggotaBelumDapatDimuat2}
            </h2>
            <p>
              {detail.notFound
                ? text.profilIniSudahTidakTersedia
                : detail.errorMessage}
            </p>
            <NexusWorkspaceButton
              onClick={detail.notFound ? directory.retry : detail.retry}
              type="button"
            >
              {detail.notFound ? text.muatUlangDirektori : text.cobaLagi}
            </NexusWorkspaceButton>
          </div>
        </article>
      );
    }

    if (selectedMember) {
      return (
        <article
          aria-busy="true"
          className={`${styles.detail} ${styles.detailEmpty}`}
        >
          <div className={styles.detailEmptyContent}>
            <h2>{text.memuatProfilAnggota}</h2>
          </div>
        </article>
      );
    }

    return (
      <article className={`${styles.detail} ${styles.detailEmpty}`}>
        <div className={styles.detailEmptyContent}>
          <span aria-hidden="true">
            <MemberIcon name="plus" />
          </span>
          <h2>
            {showsInvalidContext
              ? text.profilAnggotaTidakDitemukan
              : records.length === 0
                ? text.direktoriAnggotaBelumDimulai
                : text.tidakAdaAnggotaPadaHasil}
          </h2>
          <p>
            {showsInvalidContext
              ? text.idAnggotaPadaTautanIni
              : records.length === 0
                ? text.catatIdentitasAnggotaTerlebihDahulu
                : text.ubahPencarianAtauFilterDi}
          </p>
          {showsInvalidContext ? (
            <NexusWorkspaceButton
              onClick={() => {
                setInvalidMemberContextDismissed(true);
                setSelectedMemberId(records[0]?.id ?? "");
                router.replace(workspaceHref(locale, "members"));
              }}
              type="button"
            >
              {text.kembaliKeDirektori}
            </NexusWorkspaceButton>
          ) : records.length === 0 && capabilities.canCreateMember ? (
            <NexusWorkspaceButton
              onClick={openNewMemberEditor}
              tone="primary"
              type="button"
            >
              <MemberIcon name="plus" />
              {text.tambahAnggotaPertama}
            </NexusWorkspaceButton>
          ) : records.length > 0 ? (
            <NexusWorkspaceButton onClick={resetFilters} type="button">
              {text.tampilkanSemuaAnggota}
            </NexusWorkspaceButton>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <section
      aria-labelledby="members-page-title"
      className={styles.page}
      data-mobile-view={mobileView}
    >
      <NexusMemberDirectory
        activeStatus={activeStatus}
        canCreateMember={capabilities.canCreateMember}
        creationAvailable
        currentPage={safePage}
        description={content.description}
        fieldFilter={fieldFilter}
        fieldOptions={fieldOptions}
        filterOpen={filterOpen}
        filteredCount={filteredMembers.length}
        isLoading={directory.state === "loading"}
        loadError={
          directory.state === "error" ? directory.errorMessage : undefined
        }
        onCreate={openNewMemberEditor}
        onFieldFilterChange={(value) => {
          setFieldFilter(value);
          selectFirstResult();
        }}
        onFilterOpenChange={setFilterOpen}
        onPageChange={setCurrentPage}
        onQueryChange={(value) => {
          setQuery(value);
          selectFirstResult();
        }}
        onResetFilters={resetFilters}
        onRetry={directory.retry}
        onSelect={selectMember}
        onStatusChange={(status) => {
          setActiveStatus(status);
          selectFirstResult();
        }}
        pageSize={MEMBERS_PAGE_SIZE}
        query={query}
        records={records}
        selectedMemberId={selectedMember?.id}
        title={content.title}
        visibleMembers={visibleMembers}
      />

      {renderDetail()}

      {profileEditor ? (
        <NexusMemberProfileDrawer
          canDeactivateMember={capabilities.canDeactivateMember}
          editor={profileEditor}
          errors={profileErrors}
          isSaving={isSavingProfile}
          memberName={detail.record?.identity.preferredName}
          onChange={changeProfileDraft}
          onClose={requestCloseProfileEditor}
          onEditorChange={(editor) => {
            setProfileEditor(editor);
            setProfileErrors({});
          }}
          onSubmit={saveProfile}
          saveError={profileSaveError}
        />
      ) : null}

      {profileDiscardConfirmationOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.lanjutkanMengisi}
          confirmLabel={pageText(locale).common.discardChanges}
          description={text.perubahanPadaProfilBelumDisimpan}
          onCancel={() => setProfileDiscardConfirmationOpen(false)}
          onConfirm={closeProfileEditor}
          title={text.buangPerubahanProfil}
        />
      ) : null}

      <output aria-live="polite" className={styles.announcement}>
        {announcement}
      </output>
    </section>
  );
}
