"use client";

import Link from "next/link";
import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import badgeStyles from "@/components/workspace/workspace-badges.module.css";
import detail from "@/components/workspace/workspace-detail.module.css";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import { displayRecordId } from "@/components/workspace/workspace-format";
import {
  type ContractProposalCompletionFieldKey,
  type ContractProposalProposal,
  contractProposalDisplayTitle,
  contractProposalEvidenceLabel,
  contractProposalPrimaryParty,
  formatContractProposalDate,
  type NexusContractProposalView,
} from "@/features/contract-proposals/contract-proposals-content";
import { NexusContractProposalIcon } from "@/features/contract-proposals/contract-proposals-icons";
import {
  type ContractProposalsText,
  contractProposalsText,
} from "@/features/contract-proposals/contract-proposals-text";
import {
  type NexusMetadataCompletenessItem,
  NexusMetadataCompletenessList,
} from "@/features/metadata-completion/metadata-completeness-list";
import { NexusMetadataCompletionForm } from "@/features/metadata-completion/metadata-completion-form";
import {
  isMetadataCompletionFieldKey,
  type MetadataCompletionResolutions,
  metadataCompletionFieldState,
  metadataCompletionResolvedValue,
} from "@/features/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/features/metadata-completion/metadata-completion-text";
import { officialReportedQuarterItems } from "@/features/official-records/official-record-corrections";
import { officialRecordsText } from "@/features/official-records/official-records-text";
import {
  nexusRecordTrailCorrectionCount,
  nexusRecordTrailReviewMessage,
  nexusRecordTrailSourcesMessage,
  useNexusRecordTrail,
} from "@/features/official-records/record-trail";
import { NexusRecordTrailCorrections } from "@/features/official-records/record-trail-corrections";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

type NexusContractProposalDetailProps = {
  onClose: () => void;
  /** Without a requester, this section is not shown. */
  onSubmitProposal?: (
    recordId: string,
    resolutions: MetadataCompletionResolutions,
    note: string,
  ) => void;
  proposal?: ContractProposalProposal;
  record: NexusContractProposalView;
};

type MetadataItem = NexusMetadataCompletenessItem & {
  href?: string;
  key: string;
  label: string;
  missingFieldKey?: ContractProposalCompletionFieldKey;
  value: string;
  wide?: boolean;
};

function ArrowIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

function getMetadataItems(
  locale: Locale,
  text: ContractProposalsText,
  record: NexusContractProposalView,
): MetadataItem[] {
  const isMissing = (key: ContractProposalCompletionFieldKey) =>
    record.missingFields.includes(key);
  const resolved = (
    key: ContractProposalCompletionFieldKey,
    fallback: string,
  ) =>
    metadataCompletionResolvedValue(
      metadataCompletionText(locale),
      record.resolvedMetadata,
      key,
      fallback,
    );
  const items: MetadataItem[] = [
    {
      key: "title",
      label: text.judulKontrakProposal,
      missingFieldKey: isMissing("title") ? "title" : undefined,
      value: resolved("title", record.title || text.belumTercatatPadaSumber),
      wide: true,
    },
    {
      key: "kind",
      label: text.jenisRekam,
      value: text.kinds[record.kind],
    },
    {
      key: "partner",
      label: text.mitra,
      value: record.partner ?? text.tidakTercatatBukanBidangWajib,
    },
  ];

  if (record.kind !== "commercialization_business_contract") {
    items.splice(2, 0, {
      key: "applicant",
      label: text.namaUnitTerkait,
      missingFieldKey: isMissing("applicant") ? "applicant" : undefined,
      value: resolved("applicant", record.applicant || text.belumTercatat),
    });
  }

  if (record.kind !== "commercialization_business_contract") {
    items.push({
      key: "scheme",
      label: text.skemaProgram,
      missingFieldKey: isMissing("scheme") ? "scheme" : undefined,
      value: resolved("scheme", record.scheme ?? text.belumTercatat),
      wide: true,
    });
  }

  if (record.group === "proposal") {
    items.push({
      key: "funder",
      label: text.instansiPemberiHibah,
      missingFieldKey: isMissing("funder") ? "funder" : undefined,
      value: resolved("funder", record.funder ?? text.belumTercatat),
      wide: true,
    });
  }

  if (record.kind === "commercialization_business_contract") {
    items.push(
      {
        key: "contractStart",
        label: text.tanggalMulaiKontrak,
        missingFieldKey: isMissing("contractStart")
          ? "contractStart"
          : undefined,
        value: resolved(
          "contractStart",
          formatContractProposalDate(locale, record.contractStart),
        ),
      },
      {
        key: "contractEnd",
        label: text.tanggalSelesaiKontrak,
        missingFieldKey: isMissing("contractEnd") ? "contractEnd" : undefined,
        value: resolved(
          "contractEnd",
          formatContractProposalDate(locale, record.contractEnd),
        ),
      },
    );
  }

  if (record.referenceNumber) {
    items.push({
      key: "referenceNumber",
      label:
        record.group === "proposal" ? text.proposalNumber : text.nomorKontrak,
      value: record.referenceNumber,
    });
  }

  if (record.group === "proposal" && record.submittedOn) {
    items.push({
      key: "submittedOn",
      label: text.tanggalPengajuan,
      value: formatContractProposalDate(locale, record.submittedOn),
    });
  }

  items.push(
    {
      href:
        record.evidenceStatus !== "internal" ? record.evidenceUrl : undefined,
      key: "evidenceUrl",
      label: text.dokumenBukti,
      missingFieldKey: isMissing("evidenceUrl") ? "evidenceUrl" : undefined,
      value: resolved(
        "evidenceUrl",
        contractProposalEvidenceLabel(locale, record),
      ),
      wide: true,
    },
    {
      key: "evaluationPeriod",
      label: text.periodeEvaluasiKm,
      value: record.evaluationPeriod,
    },
  );

  items.push(
    ...(record.sourceMetadata ?? []).map((item) => ({
      ...item,
      key: `source-${item.key}`,
    })),
  );

  items.push(...officialReportedQuarterItems(record, locale));
  return items.map((item) => ({
    ...item,
    fieldState: isMetadataCompletionFieldKey(item.key)
      ? metadataCompletionFieldState(
          record.resolvedMetadata,
          item.key,
          isMissing(item.key as ContractProposalCompletionFieldKey),
        )
      : "available",
  }));
}

export function NexusContractProposalDetail({
  onClose,
  onSubmitProposal,
  proposal,
  record,
}: NexusContractProposalDetailProps) {
  const locale = useLocale();
  const text = contractProposalsText(locale);
  const trail = useNexusRecordTrail("contracts-proposals", record.publicId);
  const provenance: typeof record.provenance =
    trail.state === "ready" ? trail.provenance : record.provenance;
  const review: typeof record.review =
    trail.state === "ready" ? trail.review : record.review;
  const metadataItems = getMetadataItems(locale, text, record);
  const displayTitle = contractProposalDisplayTitle(text, record);

  return (
    <NexusWorkspaceDrawer
      closeLabel={text.tutupRincianKontrakAtauProposal}
      description={text.telusuriPihakTerkaitKlasifikasiKm}
      eyebrow={displayRecordId(record.publicId)}
      onClose={onClose}
      steps={[
        { active: true, complete: true, label: text.metadata, number: 1 },
        { active: true, complete: true, label: text.sumber, number: 2 },
        { active: true, label: text.tinjauan, number: 3 },
      ]}
      title={text.rincianKontrakProposal}
    >
      <section
        aria-labelledby="contract-proposal-overview-title"
        className={detail.overview}
      >
        <div className={detail.overviewTop}>
          <div>
            <span className={badgeStyles.officialBadge}>
              <NexusContractProposalIcon name="check" />
              {text.dataResmi}
            </span>
            <span
              className={badgeStyles.qualityBadge}
              data-quality={record.quality}
            >
              {officialRecordsText(locale).quality[record.quality]}
            </span>
          </div>
          <time>
            {text.diperbarui} {record.updatedAt}
          </time>
        </div>
        <h3 id="contract-proposal-overview-title">{displayTitle}</h3>
        <p>
          {contractProposalPrimaryParty(record)}
          {record.partner ? ` · ${record.partner}` : ""}
        </p>

        <dl className={detail.metaGrid}>
          <div className={detail.metaItem}>
            <dt>{text.kelompok}</dt>
            <dd>{text.groups[record.group]}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.statusRekam}</dt>
            <dd>{text.statuses[record.recordStatus]}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.jenis}</dt>
            <dd>{text.kinds[record.kind]}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.indikatorKm}</dt>
            <dd>
              {record.kmLinks.map((link) => link.indicator.id).join(", ")}
            </dd>
          </div>
        </dl>
      </section>

      {record.missingFields.length > 0 ? (
        <aside className={detail.completenessNotice}>
          <NexusContractProposalIcon name="alert" />
          <div>
            <strong>{text.metadataResmiMasihPerluDilengkapi}</strong>
            <p>
              {text.bidangYangBelumSelesai}{" "}
              {record.missingFields
                .map(
                  (field) => metadataCompletionText(locale).fieldLabels[field],
                )
                .join(", ")}
              .
            </p>
          </div>
        </aside>
      ) : null}

      <section
        aria-labelledby="contract-proposal-metadata-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>01</span>
            <h3 id="contract-proposal-metadata-title">{text.metadataRekam}</h3>
          </div>
          <p>{text.bidangMengikutiJenisKontrakAtau}</p>
        </div>
        <dl className={detail.metadataDetails}>
          {metadataItems.map((item) => (
            <div
              className={item.wide ? detail.wideMetadata : undefined}
              data-missing={item.missingFieldKey ? "true" : undefined}
              key={item.key}
            >
              <dt>{item.label}</dt>
              <dd>
                {item.href ? (
                  <a href={item.href} rel="noreferrer" target="_blank">
                    {item.value}
                  </a>
                ) : (
                  item.value
                )}
              </dd>
            </div>
          ))}
        </dl>
        <p className={detail.explanationTrailing}>{record.evidenceNote}</p>
      </section>

      <section
        aria-labelledby="contract-proposal-classification-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>02</span>
            <h3 id="contract-proposal-classification-title">
              {text.klasifikasiPelaporan}
            </h3>
          </div>
          <p>{text.keterkaitanIndikatorKm}</p>
        </div>
        <p className={detail.explanation}>
          {text.proposalTetapDicatatSebagaiPengajuan}
        </p>
        <ul className={detail.kmLinkList}>
          {record.kmLinks.length === 0 ? (
            <li data-empty="true">
              <strong>
                {officialKpiEmptyCopy(locale, record.kpiResolutionStatus).label}
              </strong>
              <small>
                {
                  officialKpiEmptyCopy(locale, record.kpiResolutionStatus)
                    .detail
                }
              </small>
            </li>
          ) : (
            record.kmLinks.map((link) => (
              <li key={link.indicator.id}>
                <strong>
                  {link.indicator.id} · {link.indicator.label}
                </strong>
                <small>
                  {link.indicator.category} — {link.note}
                </small>
              </li>
            ))
          )}
        </ul>
      </section>

      <section
        aria-labelledby="contract-proposal-completeness-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>03</span>
            <h3 id="contract-proposal-completeness-title">
              {text.kelengkapanMetadata}
            </h3>
          </div>
          <p>
            {record.missingFields.length > 0
              ? fill(text.lengthBidangBelumSelesai, {
                  length: record.missingFields.length,
                })
              : text.semuaBidangPadaPemeriksaanIni}
          </p>
        </div>
        <p className={detail.explanation}>
          {text.dokumenYangTersimpanInternalBukan}
        </p>
        <NexusMetadataCompletenessList
          items={metadataItems}
          proposal={proposal}
        />
      </section>

      <section
        aria-labelledby="contract-proposal-sources-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>04</span>
            <h3 id="contract-proposal-sources-title">
              {text.sumberDanJejakData}
            </h3>
          </div>
          <p>{text.asalUsulRekamTetapDapat}</p>
        </div>
        {provenance.length === 0 ? (
          <p className={detail.explanation}>
            {nexusRecordTrailSourcesMessage(trail, locale)}
          </p>
        ) : null}
        <div className={detail.provenanceGrid}>
          {provenance.map((source) => (
            <article className={detail.provenanceCard} key={source.identifier}>
              <header>
                <span className={detail.sourceIcon}>
                  <NexusContractProposalIcon name="database" />
                </span>
                <div>
                  <strong>{source.source}</strong>
                  <span className={badgeStyles.sourceBadge}>
                    {text.sumberPembentuk}
                  </span>
                </div>
              </header>
              <dl>
                <div>
                  <dt>{text.lokasiSumber}</dt>
                  <dd>{source.identifier}</dd>
                </div>
                <div>
                  <dt>{text.diambil}</dt>
                  <dd>{source.capturedAt}</dd>
                </div>
              </dl>
              {source.note ? (
                <p className={detail.provenanceNote}>{source.note}</p>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="contract-proposal-review-title"
        className={detail.reviewSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>05</span>
            <h3 id="contract-proposal-review-title">
              {text.keputusanTinjauan}
            </h3>
          </div>
          <p>{text.riwayatKeputusanTersimpan}</p>
        </div>
        {review ? (
          <div className={detail.reviewDecision}>
            <span className={detail.reviewCheck}>
              <NexusContractProposalIcon name="check" />
            </span>
            <div>
              <strong>{review.decision}</strong>
              <p>{review.note}</p>
              <small>
                {review.reviewer} · {review.reviewedAt} · {review.candidateId}
              </small>
            </div>
          </div>
        ) : (
          <p className={detail.explanation}>
            {nexusRecordTrailReviewMessage(trail, locale)}
          </p>
        )}
        <Link
          className={detail.reviewLink}
          href={workspaceHref(locale, "reviews")}
          prefetch={false}
        >
          {text.bukaAntreanTinjauan} <ArrowIcon />
        </Link>
      </section>

      <NexusRecordTrailCorrections
        sectionIndex="06"
        titleId="contract-proposal-corrections-title"
        trail={trail}
      />

      {record.missingFields.length > 0 && onSubmitProposal ? (
        <NexusMetadataCompletionForm
          missingFields={record.missingFields}
          onClose={onClose}
          onSubmitProposal={onSubmitProposal}
          proposal={proposal}
          recordId={record.id}
          sectionIndex={
            nexusRecordTrailCorrectionCount(trail) > 0 ? "07" : "06"
          }
        />
      ) : null}
    </NexusWorkspaceDrawer>
  );
}
