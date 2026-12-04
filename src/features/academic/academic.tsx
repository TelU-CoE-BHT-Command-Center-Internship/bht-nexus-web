"use client";

import dynamic from "next/dynamic";
import { useDeferredValue, useMemo, useState } from "react";
import { officialKpiTableSignal } from "@/components/workspace/official-kpi";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceToolbar,
} from "@/components/workspace/workspace-controls";
import {
  NexusWorkspaceEmptyState,
  NexusWorkspaceLoadError,
  NexusWorkspaceNotice,
  NexusWorkspaceResultMeta,
} from "@/components/workspace/workspace-elements";
import {
  formatPageUpdatedLabel,
  normalizeWorkspaceSearch,
} from "@/components/workspace/workspace-format";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceCatalog,
  NexusWorkspaceMobileAction,
  NexusWorkspaceMobileCard,
  NexusWorkspaceMobileSubtitle,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableAction,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
  NexusWorkspaceTableSignal,
  NexusWorkspaceTableText,
} from "@/components/workspace/workspace-records";
import {
  type NexusSelectConfig,
  type NexusSelectOption,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { NexusWorkspaceTableSection } from "@/components/workspace/workspace-table";
import styles from "@/features/academic/academic.module.css";
import {
  academicDisplayTitle,
  academicEvidenceLabel,
  academicIndicatorScope,
  academicKmLabel,
  academicMentorNames,
  type NexusAcademicContent,
  type NexusAcademicView,
} from "@/features/academic/academic-content";
import { NexusAcademicIcon } from "@/features/academic/academic-icons";
import {
  useNexusAcademicCatalog,
  useNexusAcademicDetail,
} from "@/features/academic/academic-server";
import {
  type AcademicText,
  academicText,
} from "@/features/academic/academic-text";
import { NexusManualSubmissionLink } from "@/features/manual-submission/manual-submission-link";
import { NexusMemberContextFilter } from "@/features/members/member-context";
import type { MetadataCompletionResolutions } from "@/features/metadata-completion/metadata-completion-model";
import { toCompletionProposals } from "@/features/metadata-completion/metadata-completion-proposals";
import {
  type OfficialRecordsText,
  officialRecordsText,
} from "@/features/official-records/official-records-text";
import { useNexusMemberName } from "@/features/publications/publication-server";
import { useOptionalNexusReviewSession } from "@/features/review-session/review-session";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import { requestHouseRecordCompletion } from "@/lib/api-house-records";
import { workspaceHref } from "@/lib/nexus-routes";

const NexusAcademicDetail = dynamic(() =>
  import("@/features/academic/academic-detail").then(
    (module) => module.NexusAcademicDetail,
  ),
);

type NexusAcademicProps = {
  canReadMembers: boolean;
  content: NexusAcademicContent;
  initialMemberId?: string;
};

type FilterId = "activity" | "completeness" | "indicator" | "sort";
type FilterValues = Record<FilterId, string>;

function academicColumns(
  text: AcademicText,
): readonly NexusWorkspaceRecordColumn[] {
  return [
    { id: "primary", label: text.topikRisetKegiatan, primary: true },
    { id: "signal", label: text.indikatorKm },
    { id: "participant", label: text.mahasiswa },
    { id: "programStudy", label: text.programStudi },
    { id: "evidence", label: text.bukti },
    { id: "status", label: text.kelengkapan },
    { id: "action", label: text.aksi },
  ];
}

const defaultFilterValues: FilterValues = {
  activity: "all",
  completeness: "all",
  indicator: "all",
  sort: "activity",
};

const unlinkedIndicatorValue = "unlinked";

/** Ordered by level, not alphabetically. */
const activityOrder: Record<NexusAcademicView["activity"], number> = {
  doctoral_supervision: 0,
  masters_supervision: 1,
  student_internship: 2,
  thesis_research: 3,
  student_competition: 4,
  other_academic_activity: 5,
};

function completenessConfig(
  text: AcademicText,
  quality: OfficialRecordsText["quality"],
): NexusSelectConfig {
  return {
    defaultValue: "all",
    id: "completeness",
    label: text.filterKelengkapanMetadata,
    options: [
      { label: text.semuaKelengkapan, value: "all" },
      { label: quality.complete, tone: "completed", value: "complete" },
      { label: quality.incomplete, tone: "needs-fix", value: "incomplete" },
    ],
  };
}

/**
 * Most supervision activities have no year column in the workbook, so the default order is level,
 * then title.
 */
function sortConfig(text: AcademicText): NexusSelectConfig {
  return {
    defaultValue: "activity",
    id: "sort",
    label: text.urutkanKegiatanAkademik,
    options: [
      { label: text.urutanJenjang, value: "activity" },
      { label: text.urutanJudulAZ, value: "title" },
      { label: text.urutanPembimbingAZ, value: "mentor" },
    ],
  };
}

function pageSizeConfig(text: AcademicText): NexusSelectConfig {
  return {
    defaultValue: "10",
    id: "academic-page-size",
    label: text.jumlahDataPerHalaman,
    options: [
      { label: text.t10PerHalaman, value: "10" },
      { label: text.t20PerHalaman, value: "20" },
      { label: text.t50PerHalaman, value: "50" },
    ],
  };
}

function searchableText(text: AcademicText, record: NexusAcademicView) {
  return normalizeWorkspaceSearch(
    [
      record.title,
      record.publicId,
      record.participantCode,
      academicMentorNames(text, record),
      text.activities[record.activity],
      record.programStudy ?? "",
      record.kmLinks.flatMap((link) => [
        link.indicator.id,
        link.indicator.label,
      ]),
    ]
      .flat()
      .join(" "),
  );
}

function createIndicatorConfig(
  text: AcademicText,
  records: readonly NexusAcademicView[],
): NexusSelectConfig {
  const indicators = records
    .flatMap((record) => record.kmLinks)
    .map((link) => link.indicator)
    .filter(
      (indicator, index, list) =>
        list.findIndex((item) => item.id === indicator.id) === index,
    )
    .toSorted((first, second) => first.number - second.number);
  const hasUnlinked = records.some((record) => record.kmLinks.length === 0);
  const options: [NexusSelectOption, ...NexusSelectOption[]] = [
    { label: text.semuaIndikatorKm, value: "all" },
    ...indicators.map((indicator) => ({
      label: `${indicator.id} · ${indicator.label}`,
      value: indicator.id,
    })),
    ...(hasUnlinked
      ? [{ label: text.belumDikaitkan, value: unlinkedIndicatorValue }]
      : []),
  ];

  return {
    defaultValue: "all",
    id: "indicator",
    label: text.filterIndikatorKm,
    options,
  };
}

function createActivityConfig(
  text: AcademicText,
  records: readonly NexusAcademicView[],
): NexusSelectConfig {
  const activities = Array.from(
    new Set(records.map((record) => record.activity)),
  ).toSorted(
    (first, second) =>
      (activityOrder[first] ?? 0) - (activityOrder[second] ?? 0),
  );
  const options: [NexusSelectOption, ...NexusSelectOption[]] = [
    { label: text.semuaKegiatan, value: "all" },
    ...activities.map((activity) => ({
      label: text.activities[activity],
      value: activity,
    })),
  ];

  return {
    defaultValue: "all",
    id: "activity",
    label: text.filterBentukKegiatan,
    options,
  };
}

export function NexusAcademic({
  canReadMembers,
  content,
  initialMemberId,
}: NexusAcademicProps) {
  const locale = useLocale();
  const text = academicText(locale);
  const recordsText = officialRecordsText(locale);
  const columns = academicColumns(text);
  const catalog = useNexusAcademicCatalog(initialMemberId);
  const memberName = useNexusMemberName(initialMemberId, canReadMembers);
  const reviewSession = useOptionalNexusReviewSession();
  const [completionError, setCompletionError] = useState("");
  const records = catalog.records;
  const isCatalogLoading = catalog.state === "loading";
  const [currentPage, setCurrentPage] = useState(1);
  const [filterValues, setFilterValues] =
    useState<FilterValues>(defaultFilterValues);
  const [openFilterId, setOpenFilterId] = useState<string | null>(null);
  const [pageSizeValue, setPageSizeValue] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const isSearchUpdating = searchQuery !== deferredSearchQuery;
  /* The server already applies the member filter through `memberPublicId`. */
  const contextRecords = records;

  const indicatorConfig = useMemo(
    () => createIndicatorConfig(text, contextRecords),
    [contextRecords, text],
  );
  const activityConfig = useMemo(
    () => createActivityConfig(text, contextRecords),
    [contextRecords, text],
  );

  const filtered = useMemo(() => {
    const needle = normalizeWorkspaceSearch(deferredSearchQuery);
    const matching = contextRecords.filter(
      (record) =>
        (filterValues.indicator === "all" ||
          (filterValues.indicator === unlinkedIndicatorValue
            ? record.kmLinks.length === 0
            : record.kmLinks.some(
                (link) => link.indicator.id === filterValues.indicator,
              ))) &&
        (filterValues.activity === "all" ||
          record.activity === filterValues.activity) &&
        (filterValues.completeness === "all" ||
          record.quality === filterValues.completeness) &&
        (needle.length === 0 || searchableText(text, record).includes(needle)),
    );

    return matching.toSorted((first, second) => {
      if (filterValues.sort === "mentor") {
        return academicMentorNames(text, first).localeCompare(
          academicMentorNames(text, second),
          locale,
        );
      }
      if (filterValues.sort === "title") {
        return academicDisplayTitle(text, first).localeCompare(
          academicDisplayTitle(text, second),
          locale,
        );
      }
      const byActivity =
        (activityOrder[first.activity] ?? 0) -
        (activityOrder[second.activity] ?? 0);
      return byActivity !== 0
        ? byActivity
        : academicDisplayTitle(text, first).localeCompare(
            academicDisplayTitle(text, second),
            locale,
          );
    });
  }, [contextRecords, deferredSearchQuery, filterValues, locale, text]);

  const coveredIndicatorCount = academicIndicatorScope.filter((indicator) =>
    contextRecords.some((record) =>
      record.kmLinks.some((link) => link.indicator.id === indicator.id),
    ),
  ).length;
  const needsCompletionCount = contextRecords.filter(
    (record) => record.quality === "incomplete",
  ).length;
  const pageSize = Number(pageSizeValue);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const visible = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const recordDetail = useNexusAcademicDetail(selectedId);
  const selectedSummary = contextRecords.find(
    (record) => record.id === selectedId,
  );
  const selected = recordDetail.record ?? selectedSummary;
  const activeFilterCount = Object.entries(defaultFilterValues).filter(
    ([filterId, defaultValue]) =>
      filterValues[filterId as FilterId] !== defaultValue,
  ).length;
  const hasActiveFilters = activeFilterCount > 0 || searchQuery.length > 0;
  const evaluationPeriods = Array.from(
    new Set(
      (contextRecords.length > 0 ? contextRecords : records).map(
        (record) => record.evaluationPeriod,
      ),
    ),
  )
    .toSorted()
    .join(", ");
  const resultSummary = [
    ...(evaluationPeriods
      ? [fill(text.periodeEvaluasiEvaluationperiods, { evaluationPeriods })]
      : []),
    fill(text.lengthDariLength2RekamSesuai, {
      length: filtered.length,
      length2: contextRecords.length,
    }),
    activeFilterCount > 0
      ? fill(text.activeFilters, { count: activeFilterCount })
      : text.tanpaFilterTambahan,
  ].join(" · ");

  const resetFilters = () => {
    setFilterValues(defaultFilterValues);
    setSearchQuery("");
    setCurrentPage(1);
  };

  const submitProposal = (
    recordId: string,
    resolutions: MetadataCompletionResolutions,
    note: string,
  ) => {
    if (!reviewSession) return;
    setCompletionError("");
    requestHouseRecordCompletion("academics", recordId, {
      note,
      proposals: toCompletionProposals(resolutions),
    })
      .then(() => {
        reviewSession.createCompletionProposal(
          "PLG-AKD-2026",
          recordId,
          resolutions,
          note,
        );
      })
      .catch((error: unknown) => {
        setCompletionError(
          apiErrorMessage(error, text.usulanPelengkapanBelumDapatDikirim),
        );
      });
  };

  const rows = visible.map((record) => {
    const open = () => setSelectedId(record.id);
    const displayTitle = academicDisplayTitle(text, record);
    const qualityBadge = (
      <NexusWorkspaceTableBadge
        key={`${record.id}-quality`}
        tone={record.quality === "complete" ? "success" : "danger"}
      >
        {recordsText.quality[record.quality]}
      </NexusWorkspaceTableBadge>
    );
    const activityBadge = (
      <NexusWorkspaceTableBadge key={`${record.id}-activity`} tone="info">
        {text.activities[record.activity]}
      </NexusWorkspaceTableBadge>
    );

    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={fill(text.lihatRincianKegiatanAkademikDisplaytitle, {
              displayTitle,
            })}
            onClick={open}
          >
            {text.rincian}
          </NexusWorkspaceTableAction>
        ),
        evidence: (
          <NexusWorkspaceTableText>
            {academicEvidenceLabel(locale, record)}
          </NexusWorkspaceTableText>
        ),
        participant: (
          <NexusWorkspaceTableText>
            {record.participantCode}
          </NexusWorkspaceTableText>
        ),
        primary: (
          <NexusWorkspaceTablePrimary
            onClick={open}
            subtitle={academicMentorNames(text, record)}
            title={displayTitle}
          />
        ),
        programStudy: (
          <NexusWorkspaceTableText>
            {record.programStudy ?? text.belumTercatat}
          </NexusWorkspaceTableText>
        ),
        signal: (
          <NexusWorkspaceTableSignal
            {...officialKpiTableSignal(
              locale,
              record.kmLinks,
              record.kpiResolutionStatus,
            )}
            secondary={text.activities[record.activity]}
          />
        ),
        status: qualityBadge,
      },
      id: record.id,
      mobile: (
        <NexusWorkspaceMobileCard
          action={
            <NexusWorkspaceMobileAction
              label={fill(text.lihatRincianKegiatanAkademikDisplaytitle, {
                displayTitle,
              })}
              onClick={open}
            >
              {text.lihatRincian}
            </NexusWorkspaceMobileAction>
          }
          eyebrow={
            <>
              {activityBadge}
              {qualityBadge}
            </>
          }
          meta={
            <dl>
              <div>
                <dt>{text.indikator}</dt>
                <dd>{academicKmLabel(locale, record)}</dd>
              </div>
              <div>
                <dt>{text.mahasiswa}</dt>
                <dd>{record.participantCode}</dd>
              </div>
              <div>
                <dt>{text.programStudi}</dt>
                <dd>{record.programStudy ?? text.belumTercatat}</dd>
              </div>
              <div>
                <dt>{text.bukti}</dt>
                <dd>{academicEvidenceLabel(locale, record)}</dd>
              </div>
            </dl>
          }
          title={displayTitle}
        >
          <NexusWorkspaceMobileSubtitle>
            {academicMentorNames(text, record)}
          </NexusWorkspaceMobileSubtitle>
        </NexusWorkspaceMobileCard>
      ),
    };
  });

  return (
    <NexusWorkspacePage
      clusterScope
      actions={
        <NexusManualSubmissionLink
          domain="academic"
          label={text.ajukanKegiatanAkademik}
        />
      }
      description={content.description}
      descriptionId="academic-description"
      meta={
        catalog.loadedAt ? formatPageUpdatedLabel(catalog.loadedAt) : undefined
      }
      title={content.title}
      titleId="academic-title"
    >
      {completionError ? (
        <NexusWorkspaceNotice tone="danger">
          {completionError}
        </NexusWorkspaceNotice>
      ) : null}
      <NexusMemberContextFilter
        clearHref={workspaceHref(locale, "academic")}
        memberId={initialMemberId}
        memberName={memberName}
      />
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <NexusAcademicIcon name="mentoring" />,
            id: "official-records",
            label: text.rekamResmi,
            tone: "completed",
            unit: text.data,
            value: isCatalogLoading ? null : contextRecords.length,
          },
          {
            icon: <NexusAcademicIcon name="indicator" />,
            id: "covered-indicators",
            label: text.indikatorTerisi,
            tone: "waiting",
            unit: fill(text.dariLengthIndikatorAkademik, {
              length: academicIndicatorScope.length,
            }),
            value: isCatalogLoading ? null : coveredIndicatorCount,
          },
          {
            icon: <NexusAcademicIcon name="alert" />,
            id: "needs-completion",
            label: text.perluDilengkapi2,
            tone: "needs-fix",
            unit: text.data,
            value: isCatalogLoading ? null : needsCompletionCount,
          },
        ]}
        unavailable={catalog.state === "error"}
      />

      <NexusWorkspaceCatalog
        className={styles.catalog}
        labelledBy="official-academic-title"
      >
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label={text.cariKegiatanAkademikResmi}
            name="academic-search"
            onValueChange={(value) => {
              setSearchQuery(value);
              setCurrentPage(1);
            }}
            placeholder={text.cariTopikPembimbingMahasiswaAtau}
            value={searchQuery}
          />
          {[
            indicatorConfig,
            activityConfig,
            completenessConfig(text, recordsText.quality),
            sortConfig(text),
          ].map((config) => (
            <NexusWorkspaceSelect
              config={config}
              isOpen={openFilterId === config.id}
              key={config.id}
              name={`academic-${config.id}`}
              onOpenChange={(isOpen) =>
                setOpenFilterId(isOpen ? config.id : null)
              }
              onValueChange={(value) => {
                setFilterValues((current) => ({
                  ...current,
                  [config.id as FilterId]: value,
                }));
                setCurrentPage(1);
              }}
              placement="top-on-narrow"
              value={filterValues[config.id as FilterId] ?? config.defaultValue}
            />
          ))}
        </NexusWorkspaceToolbar>

        {catalog.state === "error" ? null : (
          <NexusWorkspaceResultMeta
            locale={locale}
            isUpdating={isSearchUpdating}
            onResetFilters={hasActiveFilters ? resetFilters : undefined}
            resultLabel={fill(text.resultsFound, { count: filtered.length })}
            updatingLabel={text.memperbaruiHasilPencarian}
          />
        )}

        <NexusWorkspaceTableSection
          guidance={content.officialNote}
          summary={catalog.state === "error" ? undefined : resultSummary}
          title={text.daftarKegiatanAkademikResmi}
          titleId="official-academic-title"
        >
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={text.kegiatanAkademikResmiCoeBht}
            columns={columns}
            empty={
              <NexusWorkspaceEmptyState
                locale={locale}
                description={
                  records.length > 0
                    ? text.ubahKataKunciAtauFilter
                    : initialMemberId
                      ? text.anggotaIniBelumTercatatSebagai
                      : text.rekamAkanMunculSetelahKegiatan
                }
                onResetFilters={hasActiveFilters ? resetFilters : undefined}
                title={
                  records.length > 0
                    ? text.tidakAdaRekamYangCocok
                    : initialMemberId
                      ? text.belumAdaKegiatanAkademikUntuk
                      : text.belumAdaKegiatanAkademikResmi
                }
              />
            }
            error={
              catalog.state === "error" ? (
                <NexusWorkspaceLoadError
                  locale={locale}
                  description={
                    catalog.errorMessage ?? text.kegiatanAkademikResmiBelumDapat
                  }
                  onRetry={catalog.retry}
                  title={text.kegiatanAkademikResmiBelumDapat2}
                />
              ) : undefined
            }
            isLoading={isSearchUpdating || isCatalogLoading}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filtered.length}
                navigationLabel={text.navigasiHalamanKegiatanAkademik}
                nextPageLabel={text.halamanBerikutnya}
                onPageChange={setCurrentPage}
                onPageSizeChange={(value) => {
                  setPageSizeValue(value);
                  setCurrentPage(1);
                }}
                pageLabel={text.halaman}
                pageSizeConfig={pageSizeConfig(text)}
                pageSizeValue={pageSizeValue}
                previousPageLabel={text.halamanSebelumnya}
                rangePrefix={text.showing}
                totalUnit={text.data}
              />
            }
            rows={rows}
          />
        </NexusWorkspaceTableSection>
      </NexusWorkspaceCatalog>

      {selected ? (
        <NexusAcademicDetail
          mentorsState={
            recordDetail.state === "error"
              ? "error"
              : recordDetail.record
                ? "ready"
                : "loading"
          }
          onClose={() => setSelectedId(null)}
          onSubmitProposal={
            reviewSession?.capabilities.canSubmitCompletionProposal
              ? submitProposal
              : undefined
          }
          proposal={reviewSession?.completionProposals[selected.id]}
          record={selected}
        />
      ) : null}
    </NexusWorkspacePage>
  );
}
