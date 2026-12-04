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
import styles from "@/features/contract-proposals/contract-proposals.module.css";
import type { ContractProposalKind } from "@/features/contract-proposals/contract-proposals-content";
import {
  contractProposalDisplayTitle,
  contractProposalEvidenceLabel,
  contractProposalIndicatorScope,
  contractProposalKmLabel,
  contractProposalPrimaryParty,
  type NexusContractProposalContent,
  type NexusContractProposalView,
} from "@/features/contract-proposals/contract-proposals-content";
import { NexusContractProposalIcon } from "@/features/contract-proposals/contract-proposals-icons";
import { useNexusContractProposalCatalog } from "@/features/contract-proposals/contract-proposals-server";
import {
  type ContractProposalsText,
  contractProposalsText,
} from "@/features/contract-proposals/contract-proposals-text";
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

const NexusContractProposalDetail = dynamic(() =>
  import("@/features/contract-proposals/contract-proposals-detail").then(
    (module) => module.NexusContractProposalDetail,
  ),
);

type NexusContractProposalsProps = {
  canReadMembers: boolean;
  content: NexusContractProposalContent;
  initialMemberId?: string;
};

type FilterId = "completeness" | "group" | "indicator" | "sort";
type FilterValues = Record<FilterId, string>;

function contractColumns(
  text: ContractProposalsText,
): readonly NexusWorkspaceRecordColumn[] {
  return [
    { id: "primary", label: text.kontrakProposal2, primary: true },
    { id: "signal", label: text.indikatorKm },
    { id: "kind", label: text.jenis },
    { id: "scheme", label: text.skemaProgram },
    { id: "party", label: text.pihakUtama },
    { id: "evidence", label: text.bukti },
    { id: "status", label: text.kelengkapan },
    { id: "action", label: text.aksi },
  ];
}

const defaultFilterValues: FilterValues = {
  completeness: "all",
  group: "all",
  indicator: "all",
  sort: "kind",
};

const kindOrder: Record<ContractProposalKind, number> = {
  national_research_contract: 0,
  international_research_contract: 1,
  commercialization_business_contract: 2,
  national_research_proposal: 3,
  international_research_proposal: 4,
  non_research_proposal: 5,
};

function groupConfig(text: ContractProposalsText): NexusSelectConfig {
  return {
    defaultValue: "all",
    id: "group",
    label: text.filterKelompokRekam,
    options: [
      { label: text.semuaKelompok, value: "all" },
      { label: text.groups.contract, value: "contract" },
      { label: text.groups.proposal, value: "proposal" },
    ],
  };
}

function completenessConfig(
  text: ContractProposalsText,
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

function sortConfig(text: ContractProposalsText): NexusSelectConfig {
  return {
    defaultValue: "kind",
    id: "sort",
    label: text.urutkanKontrakDanProposal,
    options: [
      { label: text.urutanJenis, value: "kind" },
      { label: text.urutanJudulAZ, value: "title" },
      { label: text.urutanPihakAZ, value: "party" },
    ],
  };
}

function pageSizeConfig(text: ContractProposalsText): NexusSelectConfig {
  return {
    defaultValue: "10",
    id: "contract-proposal-page-size",
    label: text.jumlahDataPerHalaman,
    options: [
      { label: text.t10PerHalaman, value: "10" },
      { label: text.t20PerHalaman, value: "20" },
      { label: text.t50PerHalaman, value: "50" },
    ],
  };
}

function searchableText(
  text: ContractProposalsText,
  record: NexusContractProposalView,
) {
  return normalizeWorkspaceSearch(
    [
      record.title,
      record.publicId,
      record.applicant,
      text.kinds[record.kind],
      text.groups[record.group],
      record.scheme ?? "",
      record.partner ?? "",
      record.funder ?? "",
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
  text: ContractProposalsText,
  records: readonly NexusContractProposalView[],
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

export function NexusContractProposals({
  canReadMembers,
  content,
  initialMemberId,
}: NexusContractProposalsProps) {
  const locale = useLocale();
  const text = contractProposalsText(locale);
  const recordsText = officialRecordsText(locale);
  const columns = contractColumns(text);
  const catalog = useNexusContractProposalCatalog(initialMemberId);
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

  const filtered = useMemo(() => {
    const needle = normalizeWorkspaceSearch(deferredSearchQuery);
    const matching = contextRecords.filter(
      (record) =>
        (filterValues.indicator === "all" ||
          record.kmLinks.some(
            (link) => link.indicator.id === filterValues.indicator,
          )) &&
        (filterValues.group === "all" || record.group === filterValues.group) &&
        (filterValues.completeness === "all" ||
          record.quality === filterValues.completeness) &&
        (needle.length === 0 || searchableText(text, record).includes(needle)),
    );

    return matching.toSorted((first, second) => {
      if (filterValues.sort === "party") {
        return contractProposalPrimaryParty(first).localeCompare(
          contractProposalPrimaryParty(second),
          locale,
        );
      }
      if (filterValues.sort === "title") {
        return contractProposalDisplayTitle(text, first).localeCompare(
          contractProposalDisplayTitle(text, second),
          locale,
        );
      }
      const byKind =
        (kindOrder[first.kind] ?? 0) - (kindOrder[second.kind] ?? 0);
      return byKind !== 0
        ? byKind
        : contractProposalDisplayTitle(text, first).localeCompare(
            contractProposalDisplayTitle(text, second),
            locale,
          );
    });
  }, [contextRecords, deferredSearchQuery, filterValues, locale, text]);

  const coveredIndicatorCount = contractProposalIndicatorScope.filter(
    (indicator) =>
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
  const selected = contextRecords.find((record) => record.id === selectedId);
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
    requestHouseRecordCompletion("contracts-proposals", recordId, {
      note,
      proposals: toCompletionProposals(resolutions),
    })
      .then(() => {
        reviewSession.createCompletionProposal(
          "PLG-KPR-2026",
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
    const displayTitle = contractProposalDisplayTitle(text, record);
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
        tone={record.group === "contract" ? "info" : "waiting"}
      >
        {text.groups[record.group]}
      </NexusWorkspaceTableBadge>
    );

    return {
      cells: {
        action: (
          <NexusWorkspaceTableAction
            label={fill(text.lihatRincianKontrakAtauProposal, { displayTitle })}
            onClick={open}
          >
            {text.rincian}
          </NexusWorkspaceTableAction>
        ),
        evidence: (
          <NexusWorkspaceTableText>
            {contractProposalEvidenceLabel(locale, record)}
          </NexusWorkspaceTableText>
        ),
        kind: (
          <span className={styles.stackedCell}>
            <strong>{text.kinds[record.kind]}</strong>
            <small>{text.statuses[record.recordStatus]}</small>
          </span>
        ),
        party: (
          <NexusWorkspaceTableText>
            {contractProposalPrimaryParty(record)}
          </NexusWorkspaceTableText>
        ),
        primary: (
          <NexusWorkspaceTablePrimary
            onClick={open}
            subtitle={
              record.applicant && record.partner
                ? `${record.applicant} · ${record.partner}`
                : contractProposalPrimaryParty(record)
            }
            title={displayTitle}
          />
        ),
        scheme: (
          <NexusWorkspaceTableText>
            {record.kind === "commercialization_business_contract"
              ? text.tidakBerlaku
              : (record.scheme ?? text.belumTercatat)}
          </NexusWorkspaceTableText>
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
              label={fill(text.lihatRincianKontrakAtauProposal, {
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
                <dd>{contractProposalKmLabel(record)}</dd>
              </div>
              <div>
                <dt>{text.jenis}</dt>
                <dd>{text.kinds[record.kind]}</dd>
              </div>
              <div>
                <dt>{text.pihakUtama}</dt>
                <dd>{contractProposalPrimaryParty(record)}</dd>
              </div>
              <div>
                <dt>{text.bukti}</dt>
                <dd>{contractProposalEvidenceLabel(locale, record)}</dd>
              </div>
            </dl>
          }
          title={displayTitle}
        >
          <NexusWorkspaceMobileSubtitle>
            {record.kind === "commercialization_business_contract"
              ? text.masaKontrakDiperiksaPadaRincian
              : (record.scheme ?? text.skemaBelumTercatat)}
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
          domain="contract"
          label={text.ajukanKontrakProposal}
        />
      }
      description={content.description}
      descriptionId="contract-proposals-description"
      meta={
        catalog.loadedAt ? formatPageUpdatedLabel(catalog.loadedAt) : undefined
      }
      title={content.title}
      titleId="contract-proposals-title"
    >
      {completionError ? (
        <NexusWorkspaceNotice tone="danger">
          {completionError}
        </NexusWorkspaceNotice>
      ) : null}
      <NexusMemberContextFilter
        clearHref={workspaceHref(locale, "contracts")}
        memberId={initialMemberId}
        memberName={memberName}
      />
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <NexusContractProposalIcon name="contract" />,
            id: "official-records",
            label: text.rekamResmi,
            tone: "completed",
            unit: text.data,
            value: isCatalogLoading ? null : contextRecords.length,
          },
          {
            icon: <NexusContractProposalIcon name="indicator" />,
            id: "covered-indicators",
            label: text.indikatorTerisi,
            tone: "waiting",
            unit: fill(text.dariLengthIndikator, {
              length: contractProposalIndicatorScope.length,
            }),
            value: isCatalogLoading ? null : coveredIndicatorCount,
          },
          {
            icon: <NexusContractProposalIcon name="alert" />,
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
        labelledBy="official-contract-proposals-title"
      >
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label={text.cariKontrakDanProposalResmi}
            name="contract-proposals-search"
            onValueChange={(value) => {
              setSearchQuery(value);
              setCurrentPage(1);
            }}
            placeholder={text.cariJudulPihakMitraSkema}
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
              name={`contract-proposals-${config.id}`}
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
          title={text.daftarKontrakDanProposalResmi}
          titleId="official-contract-proposals-title"
        >
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={text.kontrakDanProposalResmiCoe}
            columns={columns}
            empty={
              <NexusWorkspaceEmptyState
                locale={locale}
                description={
                  records.length > 0
                    ? text.ubahKataKunciAtauFilter
                    : initialMemberId
                      ? text.anggotaIniBelumTercatatPada
                      : text.rekamAkanMunculSetelahKontrak
                }
                onResetFilters={hasActiveFilters ? resetFilters : undefined}
                title={
                  records.length > 0
                    ? text.tidakAdaRekamYangCocok
                    : initialMemberId
                      ? text.belumAdaKontrakAtauProposal
                      : text.belumAdaKontrakAtauProposal2
                }
              />
            }
            error={
              catalog.state === "error" ? (
                <NexusWorkspaceLoadError
                  locale={locale}
                  description={
                    catalog.errorMessage ?? text.kontrakDanProposalResmiBelum
                  }
                  onRetry={catalog.retry}
                  title={text.kontrakDanProposalResmiBelum2}
                />
              ) : undefined
            }
            isLoading={isSearchUpdating || isCatalogLoading}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filtered.length}
                navigationLabel={text.navigasiHalamanKontrakDanProposal}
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
        <NexusContractProposalDetail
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
