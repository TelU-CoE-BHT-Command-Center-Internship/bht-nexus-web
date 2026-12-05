"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import { NexusWorkspaceSearch } from "@/components/workspace/workspace-controls";
import {
  NexusWorkspaceButton,
  NexusWorkspaceLoadError,
  NexusWorkspacePlannedButton,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { useLocale } from "@/i18n/use-locale";
import { NexusClusterFilterBar } from "@/shared/cluster-scope/cluster-filter-bar";
import { NexusClusterManager } from "@/shared/cluster-scope/cluster-manager";
import {
  MemberAvatar,
  MemberIcon,
  memberStatusTone,
} from "@/shared/members/member-ui";
import styles from "@/shared/members/members.module.css";
import type { NexusMemberRecord } from "@/shared/members/members-content";
import { statusDefinitions } from "@/shared/members/members-model";
import { membersText } from "@/shared/members/members-text";

type StatusFilter = (typeof statusDefinitions)[number]["id"];

type MemberDirectoryProps = {
  activeStatus: StatusFilter;
  canCreateMember: boolean;
  /** Adding members is available; when it is not, the button shows as "Soon". */
  creationAvailable: boolean;
  currentPage: number;
  description: string;
  fieldFilter: string;
  fieldOptions: readonly string[];
  filterOpen: boolean;
  filteredCount: number;
  isLoading: boolean;
  loadError?: string;
  onCreate: () => void;
  onFieldFilterChange: (value: string) => void;
  onFilterOpenChange: (open: boolean) => void;
  onPageChange: (page: number) => void;
  onQueryChange: (value: string) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onSelect: (id: string) => void;
  onStatusChange: (status: StatusFilter) => void;
  pageSize: number;
  query: string;
  records: readonly NexusMemberRecord[];
  selectedMemberId?: string;
  title: string;
  visibleMembers: readonly NexusMemberRecord[];
};

export function NexusMemberDirectory({
  activeStatus,
  canCreateMember,
  creationAvailable,
  currentPage,
  description,
  fieldFilter,
  fieldOptions,
  filterOpen,
  filteredCount,
  isLoading,
  loadError,
  onCreate,
  onFieldFilterChange,
  onFilterOpenChange,
  onPageChange,
  onQueryChange,
  onResetFilters,
  onRetry,
  onSelect,
  onStatusChange,
  pageSize,
  query,
  records,
  selectedMemberId,
  title,
  visibleMembers,
}: MemberDirectoryProps) {
  const locale = useLocale();
  const text = membersText(locale);
  const statusTabs = statusDefinitions.map((status) => ({
    count:
      status.id === "all"
        ? records.length
        : records.filter((member) => member.membership.status === status.id)
            .length,
    ...status,
    label: text.statusLabels[status.id],
  }));

  return (
    <aside aria-label={text.daftarAnggotaCoeBht} className={styles.directory}>
      <header className={styles.directoryHeader}>
        <div className={styles.directoryHeading}>
          <div>
            <h1 id="members-page-title">{title}</h1>
            <p>{description}</p>
          </div>
          {!creationAvailable || canCreateMember ? (
            creationAvailable ? (
              <NexusWorkspaceButton
                className={styles.addMemberButton}
                onClick={onCreate}
                tone="primary"
                type="button"
              >
                <MemberIcon name="plus" />
                {text.tambahAnggota}
              </NexusWorkspaceButton>
            ) : (
              <NexusWorkspacePlannedButton
                locale={locale}
                className={styles.addMemberButton}
                tone="primary"
              >
                <MemberIcon name="plus" />
                {text.tambahAnggota}
              </NexusWorkspacePlannedButton>
            )
          ) : null}
        </div>
      </header>
      <div className={styles.scopeControls}>
        <NexusClusterFilterBar
          compact
          description={text.direktoriIniMenampilkanKetuaDan}
        />
        {creationAvailable && canCreateMember ? <NexusClusterManager /> : null}
      </div>

      <div className={styles.searchRow}>
        <NexusWorkspaceSearch
          label={text.cariAnggota}
          name="member-search"
          onValueChange={onQueryChange}
          placeholder={text.cariAnggotaAtauBidangKeahlian}
          value={query}
        />
        <button
          aria-expanded={filterOpen}
          aria-label={text.filterPenugasanAnggota}
          className={styles.filterButton}
          data-active={fieldFilter !== "all" || undefined}
          onClick={() => onFilterOpenChange(!filterOpen)}
          type="button"
        >
          <MemberIcon name="filter" />
        </button>
      </div>

      {filterOpen ? (
        <div className={styles.filterPanel}>
          <NexusWorkspaceFormField
            locale={locale}
            id="member-field-filter"
            label={text.penugasanCoe}
            name="fieldFilter"
            onChange={(event) => onFieldFilterChange(event.currentTarget.value)}
            options={[
              { label: text.semuaPenugasan, value: "all" },
              ...fieldOptions.map((field) => ({ label: field, value: field })),
            ]}
            type="select"
            value={fieldFilter}
          />
          {fieldFilter !== "all" ? (
            <NexusWorkspaceButton
              className={styles.clearFilterButton}
              onClick={() => onFieldFilterChange("all")}
              type="button"
            >
              {text.hapusFilter}
            </NexusWorkspaceButton>
          ) : null}
        </div>
      ) : null}

      <TabsPrimitive.Root
        onValueChange={(nextValue) => {
          if (typeof nextValue === "string") {
            onStatusChange(nextValue as StatusFilter);
          }
        }}
        value={activeStatus}
      >
        <TabsPrimitive.List
          aria-label={text.filterAnggotaBerdasarkanStatus}
          className={styles.statusTabs}
        >
          {statusTabs.map((tab) => (
            <TabsPrimitive.Tab key={tab.id} value={tab.id}>
              {tab.label}{" "}
              <span>{isLoading || loadError ? "–" : tab.count}</span>
            </TabsPrimitive.Tab>
          ))}
        </TabsPrimitive.List>
      </TabsPrimitive.Root>

      <div
        aria-busy={isLoading || undefined}
        className={styles.memberList}
        role="tabpanel"
      >
        {isLoading ? (
          <div className={styles.emptyList}>
            <strong>{text.memuatDirektoriAnggota}</strong>
          </div>
        ) : loadError ? (
          <NexusWorkspaceLoadError
            locale={locale}
            description={loadError}
            onRetry={onRetry}
            title={text.direktoriAnggotaBelumDapatDimuat}
          />
        ) : visibleMembers.length > 0 ? (
          visibleMembers.map((member) => (
            <button
              aria-current={member.id === selectedMemberId || undefined}
              className={styles.memberRow}
              key={member.id}
              onClick={() => onSelect(member.id)}
              type="button"
            >
              <MemberAvatar member={member} />
              <span className={styles.memberRowCopy}>
                <strong>{member.name}</strong>
                <small>{member.coeAssignment}</small>
                <span
                  className={styles.statusBadge}
                  data-tone={memberStatusTone(member.membership.status)}
                >
                  {text.statusLabels[member.membership.status]}
                </span>
              </span>
              <span className={styles.rowChevron}>
                <MemberIcon name="chevron" />
              </span>
            </button>
          ))
        ) : (
          <div className={styles.emptyList}>
            <strong>
              {records.length === 0
                ? text.belumAdaAnggota
                : text.tidakAdaAnggotaYangCocok}
            </strong>
            <p>
              {records.length === 0
                ? text.tambahkanProfilAnggotaPertamaUntuk
                : text.ubahKataKunciAtauFilter}
            </p>
            {records.length > 0 || (canCreateMember && creationAvailable) ? (
              <NexusWorkspaceButton
                className={styles.emptyListAction}
                onClick={records.length === 0 ? onCreate : onResetFilters}
                tone={records.length === 0 ? "primary" : undefined}
                type="button"
              >
                {records.length === 0
                  ? text.tambahAnggotaPertama
                  : text.tampilkanSemuaAnggota}
              </NexusWorkspaceButton>
            ) : null}
          </div>
        )}
      </div>

      {!isLoading && !loadError && filteredCount > 0 ? (
        <NexusTablePagination
          currentPage={currentPage}
          itemCount={filteredCount}
          navigationLabel={text.navigasiHalamanAnggota}
          nextPageLabel={text.halamanAnggotaBerikutnya}
          onPageChange={onPageChange}
          pageLabel={text.halaman}
          pageSizeValue={String(pageSize)}
          previousPageLabel={text.halamanAnggotaSebelumnya}
          rangePrefix="Menampilkan"
          totalUnit={text.anggota}
        />
      ) : null}
    </aside>
  );
}
