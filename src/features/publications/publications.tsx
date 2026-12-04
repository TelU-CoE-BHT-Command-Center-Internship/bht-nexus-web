"use client";

import dynamic from "next/dynamic";
import { useDeferredValue, useMemo, useState } from "react";
import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceTabs,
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
import { NexusManualSubmissionLink } from "@/features/manual-submission/manual-submission-link";
import { NexusMemberContextFilter } from "@/features/members/member-context";
import { toCompletionProposals } from "@/features/metadata-completion/metadata-completion-proposals";
import {
  type OfficialRecordsText,
  officialRecordsText,
} from "@/features/official-records/official-records-text";
import {
  useNexusMemberName,
  useNexusPublicationCatalog,
  useNexusPublicationDetail,
} from "@/features/publications/publication-server";
import styles from "@/features/publications/publications.module.css";
import type { PublicationSourceCode } from "@/features/publications/publications-content";
import {
  type NexusPublicationsContent,
  type NexusPublicationView,
  type PublicationCompletionResolutions,
  publicationAuthorNames,
  publicationDisplayTitle,
  publicationQuartileLabel,
  publicationQuartileState,
} from "@/features/publications/publications-content";
import { NexusPublicationsIcon } from "@/features/publications/publications-icons";
import {
  type PublicationsText,
  publicationsText,
} from "@/features/publications/publications-text";
import {
  getPublicationSourceId,
  getPublicationSourceTabs,
  type PublicationSourceId,
  publicationHasSource,
} from "@/features/publications/publications-utils";
import { useOptionalNexusReviewSession } from "@/features/review-session/review-session";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import { requestPublicationCompletion } from "@/lib/api-publications";
import { workspaceHref } from "@/lib/nexus-routes";

const NexusPublicationDetail = dynamic(() =>
  import("@/features/publications/publication-detail").then(
    (module) => module.NexusPublicationDetail,
  ),
);

type NexusPublicationsProps = {
  /** The Review queue can be opened by this account. */
  canOpenReviews: boolean;
  /** The member directory can be read, so the member filter shows names. */
  canReadMembers: boolean;
  content: Pick<
    NexusPublicationsContent,
    "description" | "officialNote" | "title"
  >;
  initialMemberId?: string;
};

type PublicationFilterId =
  | "completeness"
  | "indicator"
  | "quartile"
  | "sort"
  | "year";
type PublicationFilterValues = Record<PublicationFilterId, string>;

function publicationColumns(
  text: PublicationsText,
): readonly NexusWorkspaceRecordColumn[] {
  return [
    { id: "primary", label: text.publikasi, primary: true },
    { id: "signal", label: text.indikatorKm },
    { id: "quartile", label: text.kuartil },
    { id: "year", label: text.tahun },
    { id: "source", label: text.sumber },
    { id: "citations", label: text.sitasi },
    { id: "status", label: text.kelengkapan },
    { id: "action", label: text.aksi },
  ];
}

const defaultFilterValues: PublicationFilterValues = {
  completeness: "all",
  indicator: "all",
  quartile: "all",
  sort: "newest",
  year: "all",
};

const unknownYearValue = "unknown";
const unlinkedIndicatorValue = "unlinked";

function quartileConfig(text: PublicationsText): NexusSelectConfig {
  return {
    defaultValue: "all",
    id: "quartile",
    label: text.filterKuartilJurnal,
    options: [
      { label: text.semuaKuartil, value: "all" },
      { label: text.setaraQ1Q2, tone: "completed", value: "q1-q2" },
      { label: "Q1", value: "Q1" },
      { label: "Q2", value: "Q2" },
      { label: "Q3", value: "Q3" },
      { label: "Q4", value: "Q4" },
      { label: text.tidakTersedia, value: "not-available" },
      {
        label: text.belumDiverifikasi2,
        tone: "needs-fix",
        value: "unverified",
      },
      { label: text.tidakBerlakuBelumDapatDinilai, value: "not-applicable" },
    ],
  };
}

function completenessConfig(
  text: PublicationsText,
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

function sortConfig(text: PublicationsText): NexusSelectConfig {
  return {
    defaultValue: "newest",
    id: "sort",
    label: text.urutkanPublikasi,
    options: [
      { label: text.urutanTahunTerbaru, value: "newest" },
      { label: text.urutanTahunTerlama, value: "oldest" },
      { label: text.urutanKuartilTertinggi, value: "quartile" },
      { label: text.urutanJudulAZ, value: "title" },
    ],
  };
}

function pageSizeConfig(text: PublicationsText): NexusSelectConfig {
  return {
    defaultValue: "10",
    id: "publication-page-size",
    label: text.jumlahDataPerHalaman,
    options: [
      { label: text.t10PerHalaman, value: "10" },
      { label: text.t20PerHalaman, value: "20" },
      { label: text.t50PerHalaman, value: "50" },
    ],
  };
}

const quartileRank: Record<string, number> = { Q1: 1, Q2: 2, Q3: 3, Q4: 4 };

function sourceTone(source: PublicationSourceCode) {
  if (source === "sinta") return "success" as const;
  if (source === "google_scholar") return "info" as const;
  if (source === "workbook") return "waiting" as const;
  return "neutral" as const;
}

function isTopQuartile(publication: NexusPublicationView) {
  return publication.quartile === "Q1" || publication.quartile === "Q2";
}

function matchesIndicatorFilter(
  publication: NexusPublicationView,
  value: string,
) {
  if (value === "all") return true;
  if (value === unlinkedIndicatorValue) return publication.kmLinks.length === 0;
  return publication.kmLinks.some((link) => link.indicator.id === value);
}

function matchesQuartileFilter(
  publication: NexusPublicationView,
  value: string,
) {
  const state = publicationQuartileState(publication);
  if (value === "all") return true;
  if (value === "not-applicable")
    return state === "not_applicable" || state === "pending_type";
  if (value === "not-available") return state === "not_available";
  if (value === "unverified") return state === "unresolved";
  if (value === "q1-q2") return isTopQuartile(publication);
  return publication.quartile === value;
}

function matchesYearFilter(publication: NexusPublicationView, value: string) {
  if (value === "all") return true;
  if (value === unknownYearValue) return publication.year === undefined;
  return publication.year === Number(value);
}

function searchableText(
  text: PublicationsText,
  publication: NexusPublicationView,
) {
  return normalizeWorkspaceSearch(
    [
      publicationDisplayTitle(text, publication),
      publication.publicId,
      publicationAuthorNames(publication),
      publication.venue,
      text.types[publication.type],
      publication.doi ?? "",
      publication.quartile ?? "",
      publication.kmLinks.flatMap((link) => [
        link.indicator.id,
        link.indicator.label,
      ]),
      publication.provenance.map((source) => source.source).join(" "),
    ]
      .flat()
      .join(" "),
  );
}

function createIndicatorConfig(
  text: PublicationsText,
  publications: readonly NexusPublicationView[],
): NexusSelectConfig {
  const indicators = publications
    .flatMap((publication) => publication.kmLinks)
    .map((link) => link.indicator)
    .filter(
      (indicator, index, list) =>
        list.findIndex((item) => item.id === indicator.id) === index,
    )
    .toSorted((first, second) => first.number - second.number);
  const hasUnlinked = publications.some(
    (publication) => publication.kmLinks.length === 0,
  );
  const options: [NexusSelectOption, ...NexusSelectOption[]] = [
    { label: text.semuaIndikatorKm, value: "all" },
    ...indicators.map((indicator) => ({
      label: `${indicator.id} · ${
        text.indicatorLabels[
          indicator.id as keyof PublicationsText["indicatorLabels"]
        ] ?? indicator.label
      }`,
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

function createYearConfig(
  text: PublicationsText,
  publications: readonly NexusPublicationView[],
): NexusSelectConfig {
  const years = Array.from(
    new Set(
      publications.flatMap((publication) =>
        publication.year === undefined ? [] : [publication.year],
      ),
    ),
  ).toSorted((first, second) => second - first);
  const hasUnknownYear = publications.some(
    (publication) => publication.year === undefined,
  );
  const options: [NexusSelectOption, ...NexusSelectOption[]] = [
    { label: text.semuaTahunTerbit, value: "all" },
    ...years.map((year) => ({ label: String(year), value: String(year) })),
    ...(hasUnknownYear
      ? [
          {
            label: text.tahunBelumTercatat,
            tone: "needs-fix" as const,
            value: unknownYearValue,
          },
        ]
      : []),
  ];

  return {
    defaultValue: "all",
    id: "year",
    label: text.filterTahunTerbit,
    options,
  };
}

/**
 * Deliberately quiet text, not `NexusWorkspaceTableSignal`. The KM indicator is only a reporting
 * classification so it must not look heavier than the identity of the work itself.
 */
function KmLinkCell({ publication }: { publication: NexusPublicationView }) {
  const locale = useLocale();
  const text = publicationsText(locale);
  const [firstLink, ...otherLinks] = publication.kmLinks;

  if (!firstLink) {
    /* This column is narrow: a compact marker in the table, a full sentence in the detail. */
    const emptyCopy = officialKpiEmptyCopy(
      locale,
      publication.kpiResolutionStatus,
    );
    return (
      <span className={styles.kmCell} title={emptyCopy.label}>
        <strong data-empty="true">{emptyCopy.shortLabel}</strong>
        <small>{text.types[publication.type]}</small>
      </span>
    );
  }

  return (
    <span className={styles.kmCell}>
      <strong>
        {otherLinks.length > 0
          ? `${firstLink.indicator.id} +${otherLinks.length}`
          : firstLink.indicator.id}
      </strong>
      <small>{text.types[publication.type]}</small>
    </span>
  );
}

function QuartileCell({ publication }: { publication: NexusPublicationView }) {
  const text = publicationsText(useLocale());
  const state = publicationQuartileState(publication);
  if (state !== "available" && state !== "unresolved") {
    return (
      <NexusWorkspaceTableText>
        {publicationQuartileLabel(text, publication)}
      </NexusWorkspaceTableText>
    );
  }
  if (state === "unresolved") {
    return (
      <NexusWorkspaceTableBadge tone="danger">
        {text.belumDiverifikasi2}
      </NexusWorkspaceTableBadge>
    );
  }

  return (
    <NexusWorkspaceTableBadge
      tone={isTopQuartile(publication) ? "success" : "info"}
    >
      {publication.quartile}
    </NexusWorkspaceTableBadge>
  );
}

export function NexusPublications({
  canOpenReviews,
  canReadMembers,
  content,
  initialMemberId,
}: NexusPublicationsProps) {
  const locale = useLocale();
  const text = publicationsText(locale);
  const recordsText = officialRecordsText(locale);
  const columns = publicationColumns(text);
  const catalog = useNexusPublicationCatalog(initialMemberId);
  const reviewSession = useOptionalNexusReviewSession();
  const [completionError, setCompletionError] = useState("");
  const records = catalog.records;
  const isCatalogLoading = catalog.state === "loading";
  const memberName = useNexusMemberName(initialMemberId, canReadMembers);
  const [activeSourceId, setActiveSourceId] =
    useState<PublicationSourceId>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [filterValues, setFilterValues] =
    useState<PublicationFilterValues>(defaultFilterValues);
  const [openFilterId, setOpenFilterId] = useState<string | null>(null);
  const [pageSizeValue, setPageSizeValue] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPublicationId, setSelectedPublicationId] = useState<
    string | null
  >(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const isSearchUpdating = searchQuery !== deferredSearchQuery;
  /* The server already applied the member filter through `memberPublicId`. */
  const contextRecords = records;

  const sourceTabs = useMemo(
    () => getPublicationSourceTabs(text, recordsText.sources, contextRecords),
    [contextRecords, recordsText.sources, text],
  );
  const indicatorConfig = useMemo(
    () => createIndicatorConfig(text, contextRecords),
    [contextRecords, text],
  );
  const yearConfig = useMemo(
    () => createYearConfig(text, contextRecords),
    [contextRecords, text],
  );
  const activeSource =
    sourceTabs.find((source) => source.id === activeSourceId) ?? sourceTabs[0];

  const filteredPublications = useMemo(() => {
    const needle = normalizeWorkspaceSearch(deferredSearchQuery);
    const matching = contextRecords.filter(
      (publication) =>
        publicationHasSource(
          publication,
          activeSource.id as PublicationSourceId,
        ) &&
        matchesIndicatorFilter(publication, filterValues.indicator) &&
        matchesQuartileFilter(publication, filterValues.quartile) &&
        matchesYearFilter(publication, filterValues.year) &&
        (filterValues.completeness === "all" ||
          publication.quality === filterValues.completeness) &&
        (needle.length === 0 ||
          searchableText(text, publication).includes(needle)),
    );

    return matching.toSorted((first, second) => {
      if (filterValues.sort === "title") {
        return publicationDisplayTitle(text, first).localeCompare(
          publicationDisplayTitle(text, second),
          locale,
        );
      }
      if (filterValues.sort === "quartile") {
        return (
          (quartileRank[first.quartile ?? ""] ?? 9) -
          (quartileRank[second.quartile ?? ""] ?? 9)
        );
      }
      // Records without a publication year always sort last.
      if (first.year === undefined || second.year === undefined) {
        return (
          (first.year === undefined ? 1 : 0) -
          (second.year === undefined ? 1 : 0)
        );
      }
      return filterValues.sort === "oldest"
        ? first.year - second.year
        : second.year - first.year;
    });
  }, [
    activeSource.id,
    contextRecords,
    deferredSearchQuery,
    filterValues,
    locale,
    text,
  ]);

  const evaluationPeriods = Array.from(
    new Set(
      (contextRecords.length > 0 ? contextRecords : records).map(
        (publication) => publication.evaluationPeriod,
      ),
    ),
  )
    .toSorted()
    .join(", ");
  const topQuartileCount = contextRecords.filter(isTopQuartile).length;
  const needsCompletionCount = contextRecords.filter(
    (publication) => publication.quality === "incomplete",
  ).length;
  const pageSize = Number(pageSizeValue);
  const totalPages = Math.max(
    1,
    Math.ceil(filteredPublications.length / pageSize),
  );
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const visiblePublications = filteredPublications.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const publicationDetail = useNexusPublicationDetail(selectedPublicationId);
  const selectedSummary = contextRecords.find(
    (publication) => publication.id === selectedPublicationId,
  );
  const selectedPublication = publicationDetail.record ?? selectedSummary;
  const activeFilterCount = Object.entries(defaultFilterValues).filter(
    ([filterId, defaultValue]) =>
      filterValues[filterId as PublicationFilterId] !== defaultValue,
  ).length;
  // REQ-FUNC-026: the active filter, period, unit, source and update time must be readable in the
  // result, not only on the controls.
  const resultSummary = [
    fill(text.sumberLabel, { label: activeSource.label }),
    ...(evaluationPeriods
      ? [fill(text.periodeEvaluasiEvaluationperiods, { evaluationPeriods })]
      : []),
    fill(text.lengthDariCountPublikasiSesuai, {
      length: filteredPublications.length,
      count: activeSource.count,
    }),
    activeFilterCount > 0
      ? fill(text.activeFilters, { count: activeFilterCount })
      : text.tanpaFilterTambahan,
  ].join(" · ");

  const hasActiveFilters =
    activeSource.id !== "all" ||
    searchQuery.length > 0 ||
    Object.entries(defaultFilterValues).some(
      ([filterId, defaultValue]) =>
        filterValues[filterId as PublicationFilterId] !== defaultValue,
    );

  const resetFilters = () => {
    setActiveSourceId("all");
    setFilterValues(defaultFilterValues);
    setSearchQuery("");
    setCurrentPage(1);
  };

  const changeFilterValue = (filterId: string, value: string) => {
    setFilterValues((currentValues) => ({
      ...currentValues,
      [filterId as PublicationFilterId]: value,
    }));
    setCurrentPage(1);
  };

  const submitCompletionProposal = (
    publicationId: string,
    resolutions: PublicationCompletionResolutions,
    note: string,
  ) => {
    if (!reviewSession) return;
    setCompletionError("");
    requestPublicationCompletion(publicationId, {
      note,
      proposals: toCompletionProposals(resolutions),
    })
      .then(() => {
        reviewSession.createCompletionProposal(
          "PLG-2026",
          publicationId,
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

  const rows = visiblePublications.map((publication) => {
    const title = publicationDisplayTitle(text, publication);
    const primary =
      publication.provenance.find(
        (item) => getPublicationSourceId(item.sourceCode) === activeSource.id,
      ) ?? publication.provenance[0];
    const primarySource = primary?.source;
    const subtitle = [publicationAuthorNames(publication), publication.venue]
      .filter(Boolean)
      .join(" · ");
    // Glaucoma has two workbook rows from ONE source system. The +N badge must count distinct
    // source systems, not trail entries.
    const extraSourceCount =
      new Set(publication.provenance.map((item) => item.source)).size - 1;
    const open = () => setSelectedPublicationId(publication.id);
    const sourceBadge = primarySource ? (
      <NexusWorkspaceTableBadge
        key={`${publication.id}-source`}
        tone={sourceTone(primary?.sourceCode ?? "manual")}
      >
        {primarySource}
        {extraSourceCount > 0 ? ` +${extraSourceCount}` : ""}
      </NexusWorkspaceTableBadge>
    ) : (
      <NexusWorkspaceTableBadge key={`${publication.id}-source`}>
        {text.belumTercatat}
      </NexusWorkspaceTableBadge>
    );
    const qualityBadge = (
      <NexusWorkspaceTableBadge
        key={`${publication.id}-quality`}
        tone={publication.quality === "complete" ? "success" : "danger"}
      >
        {recordsText.quality[publication.quality]}
      </NexusWorkspaceTableBadge>
    );

    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={fill(text.lihatRincianPublikasiTitle, { title })}
            onClick={open}
          >
            {text.rincian}
          </NexusWorkspaceTableAction>
        ),
        citations: (
          <NexusWorkspaceTableSignal
            primary={publication.citations ?? "—"}
            secondary={
              publication.citations === null
                ? text.belumTersinkron
                : publication.citationProvider
                  ? `${publication.citationProvider} · berkala`
                  : "sitasi tercatat"
            }
            tone={publication.citations === null ? "neutral" : "info"}
          />
        ),
        primary: (
          <NexusWorkspaceTablePrimary
            onClick={open}
            subtitle={subtitle || undefined}
            title={title}
          />
        ),
        quartile: <QuartileCell publication={publication} />,
        signal: <KmLinkCell publication={publication} />,
        source: sourceBadge,
        status: qualityBadge,
        year: (
          <NexusWorkspaceTableText>
            {publication.year ?? text.belumTercatat}
          </NexusWorkspaceTableText>
        ),
      },
      id: publication.id,
      mobile: (
        <NexusWorkspaceMobileCard
          action={
            <NexusWorkspaceMobileAction
              label={fill(text.lihatRincianPublikasiTitle, { title })}
              onClick={open}
            >
              {text.lihatRincian}
            </NexusWorkspaceMobileAction>
          }
          eyebrow={
            <>
              {/* Without a column title, the "Not recorded" marker explains nothing. */}
              {primarySource ? sourceBadge : null}
              {qualityBadge}
            </>
          }
          meta={
            <dl>
              <div>
                <dt>{text.indikator}</dt>
                <dd>
                  {publication.kmLinks.length === 0
                    ? officialKpiEmptyCopy(
                        locale,
                        publication.kpiResolutionStatus,
                      ).label
                    : publication.kmLinks
                        .map((link) => link.indicator.id)
                        .join(", ")}{" "}
                  · {text.types[publication.type]}
                </dd>
              </div>
              <div>
                <dt>{text.kuartil}</dt>
                <dd>{publicationQuartileLabel(text, publication)}</dd>
              </div>
              <div>
                <dt>{text.tahun}</dt>
                <dd>{publication.year ?? text.belumTercatat}</dd>
              </div>
              <div>
                <dt>{text.sitasi}</dt>
                <dd>
                  {publication.citations === null
                    ? text.belumTersinkron2
                    : publication.citationProvider
                      ? `${publication.citations} · ${publication.citationProvider}`
                      : publication.citations}
                </dd>
              </div>
            </dl>
          }
          title={title}
        >
          {subtitle ? (
            <NexusWorkspaceMobileSubtitle>
              {subtitle}
            </NexusWorkspaceMobileSubtitle>
          ) : null}
        </NexusWorkspaceMobileCard>
      ),
    };
  });

  return (
    <NexusWorkspacePage
      clusterScope
      actions={
        <NexusManualSubmissionLink
          domain="publication"
          label={text.ajukanPublikasi}
        />
      }
      description={content.description}
      descriptionId="publications-description"
      meta={
        catalog.loadedAt ? formatPageUpdatedLabel(catalog.loadedAt) : undefined
      }
      title={content.title}
      titleId="publications-title"
    >
      {completionError ? (
        <NexusWorkspaceNotice tone="danger">
          {completionError}
        </NexusWorkspaceNotice>
      ) : null}
      <NexusMemberContextFilter
        clearHref={workspaceHref(locale, "publications")}
        memberId={initialMemberId}
        memberName={memberName}
      />
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <NexusPublicationsIcon name="book" />,
            id: "official-publications",
            label: text.publikasiResmi,
            tone: "completed",
            unit: text.data,
            value: isCatalogLoading ? null : contextRecords.length,
          },
          {
            icon: <NexusPublicationsIcon name="quartile" />,
            id: "top-quartile",
            label: text.setaraQ1Q2,
            tone: "waiting",
            unit: text.data,
            value: isCatalogLoading ? null : topQuartileCount,
          },
          {
            icon: <NexusPublicationsIcon name="alert" />,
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
        labelledBy="official-publications-title"
      >
        <NexusWorkspaceTabs
          activeId={activeSource.id}
          label={text.filterPublikasiBerdasarkanSumberPembentuk}
          onActiveChange={(sourceId) => {
            setActiveSourceId(sourceId as PublicationSourceId);
            setCurrentPage(1);
          }}
          panelId="publication-source-panel"
          tabs={sourceTabs}
        />

        <NexusWorkspaceToolbar id="publication-source-panel" role="tabpanel">
          <NexusWorkspaceSearch
            label={text.cariPublikasiResmi}
            name="publication-search"
            onValueChange={(value) => {
              setSearchQuery(value);
              setCurrentPage(1);
            }}
            placeholder={text.cariJudulPenulisJurnalDoi}
            value={searchQuery}
          />
          {[
            indicatorConfig,
            quartileConfig(text),
            yearConfig,
            completenessConfig(text, recordsText.quality),
            sortConfig(text),
          ].map((config) => (
            <NexusWorkspaceSelect
              config={config}
              isOpen={openFilterId === config.id}
              key={config.id}
              name={`publication-${config.id}`}
              onOpenChange={(isOpen) =>
                setOpenFilterId(isOpen ? config.id : null)
              }
              onValueChange={(value) => changeFilterValue(config.id, value)}
              placement="top-on-narrow"
              value={
                filterValues[config.id as PublicationFilterId] ??
                config.defaultValue
              }
            />
          ))}
        </NexusWorkspaceToolbar>

        {catalog.state === "error" ? null : (
          <NexusWorkspaceResultMeta
            locale={locale}
            isUpdating={isSearchUpdating}
            onResetFilters={hasActiveFilters ? resetFilters : undefined}
            resultLabel={fill(text.lengthPublikasiDitemukan, {
              length: filteredPublications.length,
            })}
            updatingLabel={text.memperbaruiHasilPencarian}
          />
        )}

        <NexusWorkspaceTableSection
          guidance={content.officialNote}
          summary={catalog.state === "error" ? undefined : resultSummary}
          title={text.daftarPublikasiResmi}
          titleId="official-publications-title"
        >
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={text.publikasiResmiCoeBhtBeserta}
            columns={columns}
            empty={
              <NexusWorkspaceEmptyState
                locale={locale}
                description={
                  records.length > 0
                    ? text.ubahKataKunciAtauFilter
                    : initialMemberId
                      ? text.anggotaIniBelumTercatatSebagai
                      : text.publikasiAkanMunculSetelahKandidat
                }
                onResetFilters={hasActiveFilters ? resetFilters : undefined}
                title={
                  records.length > 0
                    ? text.tidakAdaPublikasiYangCocok
                    : initialMemberId
                      ? text.belumAdaPublikasiUntukAnggota
                      : text.belumAdaPublikasiResmi
                }
              />
            }
            error={
              catalog.state === "error" ? (
                <NexusWorkspaceLoadError
                  locale={locale}
                  description={
                    catalog.errorMessage ?? text.publikasiResmiBelumDapatDimuat
                  }
                  onRetry={catalog.retry}
                  title={text.publikasiResmiBelumDapatDimuat2}
                />
              ) : undefined
            }
            isLoading={isSearchUpdating || isCatalogLoading}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filteredPublications.length}
                navigationLabel={text.navigasiHalamanPublikasi}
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

      {selectedPublication ? (
        <NexusPublicationDetail
          authorsState={
            publicationDetail.state === "error"
              ? "error"
              : publicationDetail.record
                ? "ready"
                : "loading"
          }
          canOpenReviews={canOpenReviews}
          onClose={() => setSelectedPublicationId(null)}
          onRetryAuthors={publicationDetail.retry}
          onSubmitCompletionProposal={
            reviewSession?.capabilities.canSubmitCompletionProposal
              ? submitCompletionProposal
              : undefined
          }
          proposal={reviewSession?.completionProposals[selectedPublication.id]}
          publication={selectedPublication}
        />
      ) : null}
    </NexusWorkspacePage>
  );
}
