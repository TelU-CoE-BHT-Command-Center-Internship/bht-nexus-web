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
import styles from "@/features/intellectual-property/intellectual-property.module.css";
import {
  intellectualPropertyCreatorNames,
  intellectualPropertyKmLabel,
  type NexusIntellectualPropertyContent,
  type NexusIntellectualPropertyView,
} from "@/features/intellectual-property/intellectual-property-content";
import { NexusIntellectualPropertyIcon } from "@/features/intellectual-property/intellectual-property-icons";
import {
  useNexusIntellectualPropertyCatalog,
  useNexusIntellectualPropertyDetail,
} from "@/features/intellectual-property/intellectual-property-server";
import {
  type IntellectualPropertyText,
  intellectualPropertyText,
} from "@/features/intellectual-property/intellectual-property-text";
import { NexusManualSubmissionLink } from "@/features/manual-submission/manual-submission-link";
import { NexusMemberContextFilter } from "@/features/members/member-context";
import {
  type MetadataCompletionResolutions,
  metadataCompletionAvailabilityLabel,
} from "@/features/metadata-completion/metadata-completion-model";
import { toCompletionProposals } from "@/features/metadata-completion/metadata-completion-proposals";
import { metadataCompletionText } from "@/features/metadata-completion/metadata-completion-text";
import {
  type OfficialRecordsText,
  officialRecordsText,
} from "@/features/official-records/official-records-text";
import { useNexusMemberName } from "@/features/publications/publication-server";
import { useOptionalNexusReviewSession } from "@/features/review-session/review-session";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import { requestHouseRecordCompletion } from "@/lib/api-house-records";
import { workspaceHref } from "@/lib/nexus-routes";

const NexusIntellectualPropertyDetail = dynamic(() =>
  import("@/features/intellectual-property/intellectual-property-detail").then(
    (module) => module.NexusIntellectualPropertyDetail,
  ),
);

type NexusIntellectualPropertyProps = {
  canReadMembers: boolean;
  content: NexusIntellectualPropertyContent;
  initialMemberId?: string;
};

type FilterId = "completeness" | "indicator" | "protection" | "sort";
type FilterValues = Record<FilterId, string>;

function ipColumns(
  text: IntellectualPropertyText,
): readonly NexusWorkspaceRecordColumn[] {
  return [
    { id: "primary", label: text.kekayaanIntelektual2, primary: true },
    { id: "signal", label: text.indikatorKm },
    { id: "registration", label: text.nomorPencatatan },
    { id: "year", label: text.tahun },
    { id: "document", label: text.dokumen },
    { id: "status", label: text.kelengkapan },
    { id: "action", label: text.aksi },
  ];
}

const defaultFilterValues: FilterValues = {
  completeness: "all",
  indicator: "all",
  protection: "all",
  sort: "newest",
};

const unlinkedIndicatorValue = "unlinked";

function completenessConfig(
  text: IntellectualPropertyText,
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

function sortConfig(text: IntellectualPropertyText): NexusSelectConfig {
  return {
    defaultValue: "newest",
    id: "sort",
    label: text.urutkanKekayaanIntelektual,
    options: [
      { label: text.urutanTahunTerbaru, value: "newest" },
      { label: text.urutanTahunTerlama, value: "oldest" },
      { label: text.urutanJudulAZ, value: "title" },
    ],
  };
}

function pageSizeConfig(text: IntellectualPropertyText): NexusSelectConfig {
  return {
    defaultValue: "10",
    id: "intellectual-property-page-size",
    label: text.jumlahDataPerHalaman,
    options: [
      { label: text.t10PerHalaman, value: "10" },
      { label: text.t20PerHalaman, value: "20" },
      { label: text.t50PerHalaman, value: "50" },
    ],
  };
}

/** An internal document is not missing metadata, so its tone is not a warning. */
function documentLabel(
  locale: Locale,
  text: IntellectualPropertyText,
  record: NexusIntellectualPropertyView,
) {
  const availableLabel =
    record.documentAccess === "internal"
      ? text.internalStorage
      : text.tautanTersedia;
  return metadataCompletionAvailabilityLabel(
    metadataCompletionText(locale),
    record.resolvedMetadata,
    "documentUrl",
    record.missingFields.includes("documentUrl"),
    availableLabel,
  );
}

function searchableText(
  text: IntellectualPropertyText,
  record: NexusIntellectualPropertyView,
) {
  return normalizeWorkspaceSearch(
    [
      record.title,
      record.publicId,
      intellectualPropertyCreatorNames(record),
      text.protections[record.protection],
      record.registrationNumber ?? "",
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
  text: IntellectualPropertyText,
  records: readonly NexusIntellectualPropertyView[],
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

function createProtectionConfig(
  text: IntellectualPropertyText,
  locale: Locale,
  records: readonly NexusIntellectualPropertyView[],
): NexusSelectConfig {
  const protections = Array.from(
    new Set(records.map((record) => record.protection)),
  ).toSorted((first, second) =>
    text.protections[first].localeCompare(text.protections[second], locale),
  );
  const options: [NexusSelectOption, ...NexusSelectOption[]] = [
    { label: text.semuaJenisPerlindungan, value: "all" },
    ...protections.map((protection) => ({
      label: text.protections[protection],
      value: protection,
    })),
  ];

  return {
    defaultValue: "all",
    id: "protection",
    label: text.filterJenisPerlindungan,
    options,
  };
}

export function NexusIntellectualProperty({
  canReadMembers,
  content,
  initialMemberId,
}: NexusIntellectualPropertyProps) {
  const locale = useLocale();
  const text = intellectualPropertyText(locale);
  const recordsText = officialRecordsText(locale);
  const columns = ipColumns(text);
  const catalog = useNexusIntellectualPropertyCatalog(initialMemberId);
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
  const protectionConfig = useMemo(
    () => createProtectionConfig(text, locale, contextRecords),
    [contextRecords, locale, text],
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
        (filterValues.protection === "all" ||
          record.protection === filterValues.protection) &&
        (filterValues.completeness === "all" ||
          record.quality === filterValues.completeness) &&
        (needle.length === 0 || searchableText(text, record).includes(needle)),
    );

    return matching.toSorted((first, second) => {
      if (filterValues.sort === "title") {
        return first.title.localeCompare(second.title, locale);
      }
      // Records without a submission year are always placed last.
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
  }, [contextRecords, deferredSearchQuery, filterValues, locale, text]);

  const registeredCount = contextRecords.filter(
    (record) => record.registrationNumber,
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
  const recordDetail = useNexusIntellectualPropertyDetail(selectedId);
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
    requestHouseRecordCompletion("intellectual-properties", recordId, {
      note,
      proposals: toCompletionProposals(resolutions),
    })
      .then(() => {
        reviewSession.createCompletionProposal(
          "PLG-KI-2026",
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
    const qualityBadge = (
      <NexusWorkspaceTableBadge
        key={`${record.id}-quality`}
        tone={record.quality === "complete" ? "success" : "danger"}
      >
        {recordsText.quality[record.quality]}
      </NexusWorkspaceTableBadge>
    );
    const protectionBadge = (
      <NexusWorkspaceTableBadge key={`${record.id}-protection`} tone="info">
        {text.protections[record.protection]}
      </NexusWorkspaceTableBadge>
    );

    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={fill(text.lihatRincianKekayaanIntelektualTitle, {
              title: record.title,
            })}
            onClick={open}
          >
            {text.rincian}
          </NexusWorkspaceTableAction>
        ),
        document: (
          <NexusWorkspaceTableText>
            {documentLabel(locale, text, record)}
          </NexusWorkspaceTableText>
        ),
        primary: (
          <NexusWorkspaceTablePrimary
            onClick={open}
            subtitle={`${intellectualPropertyCreatorNames(record)} · ${text.protections[record.protection]}`}
            title={record.title}
          />
        ),
        registration: (
          <NexusWorkspaceTableText>
            {record.registrationNumber ?? text.belumTercatat}
          </NexusWorkspaceTableText>
        ),
        signal: (
          <NexusWorkspaceTableSignal
            {...officialKpiTableSignal(
              locale,
              record.kmLinks,
              record.kpiResolutionStatus,
            )}
            secondary={text.protections[record.protection]}
          />
        ),
        status: qualityBadge,
        year: (
          <NexusWorkspaceTableText>
            {record.year ?? text.belumTercatat}
          </NexusWorkspaceTableText>
        ),
      },
      id: record.id,
      mobile: (
        <NexusWorkspaceMobileCard
          action={
            <NexusWorkspaceMobileAction
              label={fill(text.lihatRincianKekayaanIntelektualTitle, {
                title: record.title,
              })}
              onClick={open}
            >
              {text.lihatRincian}
            </NexusWorkspaceMobileAction>
          }
          eyebrow={
            <>
              {protectionBadge}
              {qualityBadge}
            </>
          }
          meta={
            <dl>
              <div>
                <dt>{text.indikator}</dt>
                <dd>{intellectualPropertyKmLabel(locale, record)}</dd>
              </div>
              <div>
                <dt>{text.nomor}</dt>
                <dd>{record.registrationNumber ?? text.belumTercatat}</dd>
              </div>
              <div>
                <dt>{text.tahun}</dt>
                <dd>{record.year ?? text.belumTercatat}</dd>
              </div>
              <div>
                <dt>{text.dokumen}</dt>
                <dd>{documentLabel(locale, text, record)}</dd>
              </div>
            </dl>
          }
          title={record.title}
        >
          <NexusWorkspaceMobileSubtitle>
            {intellectualPropertyCreatorNames(record)}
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
          domain="intellectual-property"
          label={text.ajukanKekayaanIntelektual}
        />
      }
      description={content.description}
      descriptionId="intellectual-property-description"
      meta={
        catalog.loadedAt ? formatPageUpdatedLabel(catalog.loadedAt) : undefined
      }
      title={content.title}
      titleId="intellectual-property-title"
    >
      {completionError ? (
        <NexusWorkspaceNotice tone="danger">
          {completionError}
        </NexusWorkspaceNotice>
      ) : null}
      <NexusMemberContextFilter
        clearHref={workspaceHref(locale, "intellectual-property")}
        memberId={initialMemberId}
        memberName={memberName}
      />
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <NexusIntellectualPropertyIcon name="shield" />,
            id: "official-records",
            label: text.rekamResmi,
            tone: "completed",
            unit: text.data,
            value: isCatalogLoading ? null : contextRecords.length,
          },
          {
            icon: <NexusIntellectualPropertyIcon name="certificate" />,
            id: "registered",
            label: text.bernomorRegistrasi,
            tone: "waiting",
            unit: text.data,
            value: isCatalogLoading ? null : registeredCount,
          },
          {
            icon: <NexusIntellectualPropertyIcon name="alert" />,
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
        labelledBy="official-intellectual-property-title"
      >
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label={text.cariKekayaanIntelektualResmi}
            name="intellectual-property-search"
            onValueChange={(value) => {
              setSearchQuery(value);
              setCurrentPage(1);
            }}
            placeholder={text.cariJudulPenciptaNomorAtau}
            value={searchQuery}
          />
          {[
            indicatorConfig,
            protectionConfig,
            completenessConfig(text, recordsText.quality),
            sortConfig(text),
          ].map((config) => (
            <NexusWorkspaceSelect
              config={config}
              isOpen={openFilterId === config.id}
              key={config.id}
              name={`intellectual-property-${config.id}`}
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
          title={text.daftarKekayaanIntelektualResmi}
          titleId="official-intellectual-property-title"
        >
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={text.kekayaanIntelektualResmiCoeBht}
            columns={columns}
            empty={
              <NexusWorkspaceEmptyState
                locale={locale}
                description={
                  records.length > 0
                    ? text.ubahKataKunciAtauFilter
                    : initialMemberId
                      ? text.anggotaIniBelumTercatatSebagai
                      : text.rekamAkanMunculSetelahPengajuan
                }
                onResetFilters={hasActiveFilters ? resetFilters : undefined}
                title={
                  records.length > 0
                    ? text.tidakAdaRekamYangCocok
                    : initialMemberId
                      ? text.belumAdaKekayaanIntelektualUntuk
                      : text.belumAdaKekayaanIntelektualResmi
                }
              />
            }
            error={
              catalog.state === "error" ? (
                <NexusWorkspaceLoadError
                  locale={locale}
                  description={
                    catalog.errorMessage ??
                    text.kekayaanIntelektualResmiBelumDapat
                  }
                  onRetry={catalog.retry}
                  title={text.kekayaanIntelektualResmiBelumDapat2}
                />
              ) : undefined
            }
            isLoading={isSearchUpdating || isCatalogLoading}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filtered.length}
                navigationLabel={text.navigasiHalamanKekayaanIntelektual}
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
        <NexusIntellectualPropertyDetail
          creatorsState={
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
