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
import styles from "@/features/activities/activities.module.css";
import {
  activityContextLabel,
  activityDisplayTitle,
  activityEvidenceLabel,
  activityIndicatorScope,
  activityKmLabel,
  type NexusActivitiesContent,
  type NexusActivityView,
} from "@/features/activities/activities-content";
import { NexusActivitiesIcon } from "@/features/activities/activities-icons";
import {
  type ActivitiesText,
  activitiesText,
} from "@/features/activities/activities-text";
import {
  useNexusActivityCatalog,
  useNexusActivityDetail,
} from "@/features/activities/activity-server";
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
import { requestActivityCompletion } from "@/lib/api-activities";
import { apiErrorMessage } from "@/lib/api-client";
import { workspaceHref } from "@/lib/nexus-routes";

const NexusActivityDetail = dynamic(() =>
  import("@/features/activities/activity-detail").then(
    (module) => module.NexusActivityDetail,
  ),
);

type NexusActivitiesProps = {
  /** The Review queue can be opened by this account. */
  canOpenReviews: boolean;
  /** The member directory can be read, so the filter card shows names. */
  canReadMembers: boolean;
  content: Pick<
    NexusActivitiesContent,
    "description" | "officialNote" | "title"
  >;
  initialMemberId?: string;
};

type FilterId = "completeness" | "group" | "indicator" | "sort";
type FilterValues = Record<FilterId, string>;

const unlinkedIndicatorValue = "unlinked";

function activityColumns(
  text: ActivitiesText,
): readonly NexusWorkspaceRecordColumn[] {
  return [
    { id: "primary", label: text.kegiatanProgram, primary: true },
    { id: "signal", label: text.indikatorKm },
    { id: "kind", label: text.jenis },
    { id: "party", label: text.pihakUtama },
    { id: "context", label: text.konteks },
    { id: "evidence", label: text.bukti },
    { id: "status", label: text.kelengkapan },
    { id: "action", label: text.aksi },
  ];
}

const defaultFilterValues: FilterValues = {
  completeness: "all",
  group: "all",
  indicator: "all",
  sort: "indicator",
};

function groupConfig(text: ActivitiesText): NexusSelectConfig {
  return {
    defaultValue: "all",
    id: "group",
    label: text.filterKelompokKegiatan,
    options: [
      { label: text.semuaKelompok, value: "all" },
      { label: text.groups.business, value: "business" },
      { label: text.groups.community_service, value: "community_service" },
      { label: text.groups.research_network, value: "research_network" },
    ],
  };
}

function completenessConfig(
  text: ActivitiesText,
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

function sortConfig(text: ActivitiesText): NexusSelectConfig {
  return {
    defaultValue: "indicator",
    id: "sort",
    label: text.urutkanKegiatanDanPengabdian,
    options: [
      { label: text.urutanIndikator, value: "indicator" },
      { label: text.urutanJudulAZ, value: "title" },
      { label: text.urutanPihakAZ, value: "party" },
    ],
  };
}

function pageSizeConfig(text: ActivitiesText): NexusSelectConfig {
  return {
    defaultValue: "10",
    id: "activities-page-size",
    label: text.jumlahDataPerHalaman,
    options: [
      { label: text.t10PerHalaman, value: "10" },
      { label: text.t20PerHalaman, value: "20" },
      { label: text.t50PerHalaman, value: "50" },
    ],
  };
}

function searchableText(text: ActivitiesText, record: NexusActivityView) {
  return normalizeWorkspaceSearch(
    [
      record.title,
      record.publicId,
      record.primaryParty,
      text.kinds[record.kind],
      text.groups[record.group],
      record.organization ?? "",
      record.role ?? "",
      record.scheme ?? "",
      record.targetGroup ?? "",
      record.location ?? "",
      record.issn ?? "",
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
  text: ActivitiesText,
  records: readonly NexusActivityView[],
): NexusSelectConfig {
  const indicators = records
    .flatMap((record) => record.kmLinks)
    .map((link) => link.indicator)
    .filter(
      (indicator, index, list) =>
        list.findIndex((item) => item.id === indicator.id) === index,
    )
    .toSorted((first, second) => first.number - second.number);
  const options: [NexusSelectOption, ...NexusSelectOption[]] = [
    { label: text.semuaIndikatorKm, value: "all" },
    ...(records.some((record) => record.kmLinks.length === 0)
      ? [
          {
            label: text.belumDikaitkanDenganIndikator,
            value: unlinkedIndicatorValue,
          },
        ]
      : []),
    ...indicators.map((indicator) => ({
      label: `${indicator.id} · ${indicator.label}`,
      value: indicator.id,
    })),
  ];

  return {
    defaultValue: "all",
    id: "indicator",
    label: text.filterIndikatorKm,
    options,
  };
}

export function NexusActivities({
  canOpenReviews,
  canReadMembers,
  content,
  initialMemberId,
}: NexusActivitiesProps) {
  const locale = useLocale();
  const text = activitiesText(locale);
  const recordsText = officialRecordsText(locale);
  const columns = activityColumns(text);
  const catalog = useNexusActivityCatalog();
  const reviewSession = useOptionalNexusReviewSession();
  const [completionError, setCompletionError] = useState("");
  const records = catalog.records;
  const isCatalogLoading = catalog.state === "loading";
  const memberName = useNexusMemberName(initialMemberId, canReadMembers);
  const [currentPage, setCurrentPage] = useState(1);
  const [filterValues, setFilterValues] =
    useState<FilterValues>(defaultFilterValues);
  const [openFilterId, setOpenFilterId] = useState<string | null>(null);
  const [pageSizeValue, setPageSizeValue] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const isSearchUpdating = searchQuery !== deferredSearchQuery;
  /*
   * The server activity list cannot be filtered per member yet; the filter card says so and the
   * list still shows all official records.
   */
  const contextRecords = records;

  const submitCompletionProposal = (
    activityId: string,
    resolutions: MetadataCompletionResolutions,
    note: string,
  ) => {
    if (!reviewSession) return;
    setCompletionError("");
    requestActivityCompletion(activityId, {
      note,
      proposals: toCompletionProposals(resolutions),
    })
      .then(() => {
        reviewSession.createCompletionProposal(
          "PLG-KGT-2026",
          activityId,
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

  const indicatorConfig = useMemo(
    () => createIndicatorConfig(text, contextRecords),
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
        (filterValues.group === "all" || record.group === filterValues.group) &&
        (filterValues.completeness === "all" ||
          record.quality === filterValues.completeness) &&
        (needle.length === 0 || searchableText(text, record).includes(needle)),
    );

    return matching.toSorted((first, second) => {
      if (filterValues.sort === "party") {
        return first.primaryParty.localeCompare(second.primaryParty, locale);
      }
      if (filterValues.sort === "title") {
        return activityDisplayTitle(text, first).localeCompare(
          activityDisplayTitle(text, second),
          locale,
        );
      }
      const firstIndicator =
        first.kmLinks[0]?.indicator.number ?? Number.MAX_SAFE_INTEGER;
      const secondIndicator =
        second.kmLinks[0]?.indicator.number ?? Number.MAX_SAFE_INTEGER;
      return firstIndicator - secondIndicator;
    });
  }, [contextRecords, deferredSearchQuery, filterValues, locale, text]);

  const coveredIndicatorCount = activityIndicatorScope.filter((indicator) =>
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
  const activityDetail = useNexusActivityDetail(selectedId);
  const selected =
    activityDetail.record ??
    contextRecords.find((record) => record.id === selectedId);
  const activeFilterCount = Object.entries(defaultFilterValues).filter(
    ([filterId, defaultValue]) =>
      filterValues[filterId as FilterId] !== defaultValue,
  ).length;
  const hasActiveFilters = activeFilterCount > 0 || searchQuery.length > 0;
  const evaluationPeriod =
    contextRecords.find((record) => record.evaluationPeriod)
      ?.evaluationPeriod ?? "";
  const resultSummary = [
    ...(evaluationPeriod
      ? [fill(text.periodeEvaluasiEvaluationperiod, { evaluationPeriod })]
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

  const rows = visible.map((record) => {
    const open = () => setSelectedId(record.id);
    const displayTitle = activityDisplayTitle(text, record);
    const context = activityContextLabel(locale, record) || text.belumTercatat;
    const party = record.primaryParty || text.belumTercatat;
    const qualityBadge = (
      <NexusWorkspaceTableBadge
        key={`${record.id}-quality`}
        tone={record.quality === "complete" ? "success" : "danger"}
      >
        {recordsText.quality[record.quality]}
      </NexusWorkspaceTableBadge>
    );
    const groupBadge = (
      <NexusWorkspaceTableBadge
        key={`${record.id}-group`}
        tone={record.group === "business" ? "info" : "waiting"}
      >
        {text.groups[record.group]}
      </NexusWorkspaceTableBadge>
    );

    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={fill(text.lihatRincianKegiatanDisplaytitle, {
              displayTitle,
            })}
            onClick={open}
          >
            {text.rincian}
          </NexusWorkspaceTableAction>
        ),
        context: <NexusWorkspaceTableText>{context}</NexusWorkspaceTableText>,
        evidence: (
          <NexusWorkspaceTableText>
            {activityEvidenceLabel(locale, record)}
          </NexusWorkspaceTableText>
        ),
        kind: (
          <span className={styles.stackedCell}>
            <strong>{text.kinds[record.kind]}</strong>
            <small>{text.statuses[record.recordStatus]}</small>
          </span>
        ),
        party: <NexusWorkspaceTableText>{party}</NexusWorkspaceTableText>,
        primary: (
          <NexusWorkspaceTablePrimary
            onClick={open}
            subtitle={[record.primaryParty, text.groups[record.group]]
              .filter(Boolean)
              .join(" · ")}
            title={displayTitle}
          />
        ),
        signal: (
          <NexusWorkspaceTableSignal
            {...officialKpiTableSignal(
              locale,
              record.kmLinks,
              record.kpiResolutionStatus,
            )}
            secondary={text.groups[record.group]}
          />
        ),
        status: qualityBadge,
      },
      id: record.id,
      mobile: (
        <NexusWorkspaceMobileCard
          action={
            <NexusWorkspaceMobileAction
              label={fill(text.lihatRincianKegiatanDisplaytitle, {
                displayTitle,
              })}
              onClick={open}
            >
              {text.lihatRincian}
            </NexusWorkspaceMobileAction>
          }
          eyebrow={
            <>
              {groupBadge}
              {qualityBadge}
            </>
          }
          meta={
            <dl>
              <div>
                <dt>{text.indikator}</dt>
                <dd>{activityKmLabel(locale, record)}</dd>
              </div>
              <div>
                <dt>{text.jenis}</dt>
                <dd>{text.kinds[record.kind]}</dd>
              </div>
              <div>
                <dt>{text.pihakUtama}</dt>
                <dd>{party}</dd>
              </div>
              <div>
                <dt>{text.bukti}</dt>
                <dd>{activityEvidenceLabel(locale, record)}</dd>
              </div>
            </dl>
          }
          title={displayTitle}
        >
          <NexusWorkspaceMobileSubtitle>{context}</NexusWorkspaceMobileSubtitle>
        </NexusWorkspaceMobileCard>
      ),
    };
  });

  return (
    <NexusWorkspacePage
      clusterScope
      actions={
        <NexusManualSubmissionLink
          domain="activity"
          label={text.ajukanKegiatanPengabdian}
        />
      }
      description={content.description}
      descriptionId="activities-description"
      meta={
        catalog.loadedAt ? formatPageUpdatedLabel(catalog.loadedAt) : undefined
      }
      title={content.title}
      titleId="activities-title"
    >
      {completionError ? (
        <NexusWorkspaceNotice tone="danger">
          {completionError}
        </NexusWorkspaceNotice>
      ) : null}
      <NexusMemberContextFilter
        clearHref={workspaceHref(locale, "activities")}
        memberId={initialMemberId}
        memberName={memberName}
        unsupportedDescription={text.kegiatanBelumDapatDisaringPer}
      />
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <NexusActivitiesIcon name="activity" />,
            id: "official-records",
            label: text.rekamResmi,
            tone: "completed",
            unit: text.data,
            value: isCatalogLoading ? null : contextRecords.length,
          },
          {
            icon: <NexusActivitiesIcon name="indicator" />,
            id: "covered-indicators",
            label: text.indikatorTerisi,
            tone: "waiting",
            unit: fill(text.dariLengthIndikator, {
              length: activityIndicatorScope.length,
            }),
            value: isCatalogLoading ? null : coveredIndicatorCount,
          },
          {
            icon: <NexusActivitiesIcon name="alert" />,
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
        labelledBy="official-activities-title"
      >
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label={text.cariKegiatanDanPengabdianResmi}
            name="activities-search"
            onValueChange={(value) => {
              setSearchQuery(value);
              setCurrentPage(1);
            }}
            placeholder={text.cariJudulPihakSasaranJenis}
            value={searchQuery}
          />
          {[
            indicatorConfig,
            groupConfig(text),
            completenessConfig(text, recordsText.quality),
            sortConfig(text),
          ].map((config) => (
            <NexusWorkspaceSelect
              config={config}
              isOpen={openFilterId === config.id}
              key={config.id}
              name={`activities-${config.id}`}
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
          title={text.daftarKegiatanDanPengabdianResmi}
          titleId="official-activities-title"
        >
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={text.kegiatanDanPengabdianResmiCoe}
            columns={columns}
            empty={
              <NexusWorkspaceEmptyState
                locale={locale}
                description={
                  records.length > 0
                    ? text.ubahKataKunciAtauFilter
                    : initialMemberId
                      ? text.anggotaIniBelumTercatatPada
                      : text.rekamAkanMunculSetelahKegiatan
                }
                onResetFilters={hasActiveFilters ? resetFilters : undefined}
                title={
                  records.length > 0
                    ? text.tidakAdaRekamYangCocok
                    : initialMemberId
                      ? text.belumAdaKegiatanAtauPengabdian
                      : text.belumAdaKegiatanAtauPengabdian2
                }
              />
            }
            error={
              catalog.state === "error" ? (
                <NexusWorkspaceLoadError
                  locale={locale}
                  description={
                    catalog.errorMessage ?? text.kegiatanResmiBelumDapatDimuat
                  }
                  onRetry={catalog.retry}
                  title={text.kegiatanResmiBelumDapatDimuat2}
                />
              ) : undefined
            }
            isLoading={isSearchUpdating || isCatalogLoading}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filtered.length}
                navigationLabel={text.navigasiHalamanKegiatanDanPengabdian}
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
        <NexusActivityDetail
          canOpenReviews={canOpenReviews}
          onClose={() => setSelectedId(null)}
          onSubmitProposal={
            reviewSession?.capabilities.canSubmitCompletionProposal
              ? submitCompletionProposal
              : undefined
          }
          proposal={reviewSession?.completionProposals[selected.id]}
          record={selected}
        />
      ) : null}
    </NexusWorkspacePage>
  );
}
