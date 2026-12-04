"use client";

import Link from "next/link";
import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import badgeStyles from "@/components/workspace/workspace-badges.module.css";
import detail from "@/components/workspace/workspace-detail.module.css";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import { displayRecordId } from "@/components/workspace/workspace-format";
import {
  type IntellectualPropertyCompletionFieldKey,
  type IntellectualPropertyProposal,
  intellectualPropertyCreatorNames,
  type NexusIntellectualPropertyView,
} from "@/features/intellectual-property/intellectual-property-content";
import { NexusIntellectualPropertyIcon } from "@/features/intellectual-property/intellectual-property-icons";
import {
  type IntellectualPropertyText,
  intellectualPropertyText,
} from "@/features/intellectual-property/intellectual-property-text";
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

type NexusIntellectualPropertyDetailProps = {
  creatorsState?: "error" | "loading" | "ready";
  onClose: () => void;
  /** Without a requester, this section is not shown. */
  onSubmitProposal?: (
    recordId: string,
    resolutions: MetadataCompletionResolutions,
    note: string,
  ) => void;
  proposal?: IntellectualPropertyProposal;
  record: NexusIntellectualPropertyView;
};

type MetadataItem = NexusMetadataCompletenessItem & {
  href?: string;
  key: string;
  label: string;
  missingFieldKey?: IntellectualPropertyCompletionFieldKey;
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

function documentValue(
  text: IntellectualPropertyText,
  record: NexusIntellectualPropertyView,
) {
  if (record.documentAccess !== "internal" && record.documentUrl) {
    return record.documentUrl;
  }
  if (record.documentAccess === "internal") return text.internalStorageCoe;
  return text.belumTercatat;
}

function creatorsValue(
  text: IntellectualPropertyText,
  record: NexusIntellectualPropertyView,
  creatorsState: NexusIntellectualPropertyDetailProps["creatorsState"],
) {
  const names = intellectualPropertyCreatorNames(record);
  if (names) return names;
  if (creatorsState === "loading") return text.memuatPencipta;
  if (creatorsState === "error") return text.penciptaBelumDapatDimuat;
  return text.belumTercatat;
}

function getMetadataItems(
  locale: Locale,
  text: IntellectualPropertyText,
  record: NexusIntellectualPropertyView,
  creatorsState: NexusIntellectualPropertyDetailProps["creatorsState"],
): MetadataItem[] {
  const isMissing = (key: IntellectualPropertyCompletionFieldKey) =>
    record.missingFields.includes(key);
  const resolved = (
    key: IntellectualPropertyCompletionFieldKey,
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
      label: text.judulKarya,
      missingFieldKey: isMissing("title") ? "title" : undefined,
      value: resolved("title", record.title || text.belumTercatatPadaSumber),
      wide: true,
    },
    {
      key: "creators",
      label: text.penciptaInventor,
      value: creatorsValue(text, record, creatorsState),
      wide: true,
    },
    {
      key: "protectionType",
      label: text.jenisPerlindungan,
      missingFieldKey: isMissing("protectionType")
        ? "protectionType"
        : undefined,
      value: resolved("protectionType", text.protections[record.protection]),
    },
    {
      key: "registrationNumber",
      label: text.nomorPencatatan,
      missingFieldKey: isMissing("registrationNumber")
        ? "registrationNumber"
        : undefined,
      value: resolved(
        "registrationNumber",
        record.registrationNumber ?? text.belumTercatat,
      ),
    },
    {
      key: "year",
      label: text.tahunPengajuan,
      missingFieldKey: isMissing("year") ? "year" : undefined,
      value: resolved(
        "year",
        record.year ? String(record.year) : text.belumTercatat,
      ),
    },
    {
      key: "filedOn",
      label: text.tanggalPengajuan,
      value: record.filedOn ?? text.belumTercatat,
    },
    {
      key: "registry",
      label: text.lembagaPencatatan,
      value: record.registry,
      wide: true,
    },
    {
      href:
        record.documentAccess !== "internal" ? record.documentUrl : undefined,
      key: "documentUrl",
      label: text.dokumenPendaftaran,
      missingFieldKey: isMissing("documentUrl") ? "documentUrl" : undefined,
      value: resolved("documentUrl", documentValue(text, record)),
      wide: true,
    },
    {
      key: "evaluationPeriod",
      label: text.periodeEvaluasiKm,
      value: record.evaluationPeriod,
    },
  ];

  items.push(...officialReportedQuarterItems(record, locale));
  return items.map((item) => ({
    ...item,
    fieldState: isMetadataCompletionFieldKey(item.key)
      ? metadataCompletionFieldState(
          record.resolvedMetadata,
          item.key,
          isMissing(item.key as IntellectualPropertyCompletionFieldKey),
        )
      : "available",
  }));
}

export function NexusIntellectualPropertyDetail({
  creatorsState,
  onClose,
  onSubmitProposal,
  proposal,
  record,
}: NexusIntellectualPropertyDetailProps) {
  const locale = useLocale();
  const text = intellectualPropertyText(locale);
  const trail = useNexusRecordTrail("intellectual-properties", record.publicId);
  const provenance: typeof record.provenance =
    trail.state === "ready" ? trail.provenance : record.provenance;
  const review: typeof record.review =
    trail.state === "ready" ? trail.review : record.review;
  const metadataItems = getMetadataItems(locale, text, record, creatorsState);

  return (
    <NexusWorkspaceDrawer
      closeLabel={text.tutupRincianKekayaanIntelektual}
      description={text.telusuriMetadataPengajuanKeterkaitanIndikator}
      eyebrow={displayRecordId(record.publicId)}
      onClose={onClose}
      steps={[
        { active: true, complete: true, label: text.metadata, number: 1 },
        { active: true, complete: true, label: text.sumber, number: 2 },
        { active: true, label: text.tinjauan, number: 3 },
      ]}
      title={text.rincianKekayaanIntelektual}
    >
      <section
        aria-labelledby="intellectual-property-overview-title"
        className={detail.overview}
      >
        <div className={detail.overviewTop}>
          <div>
            <span className={badgeStyles.officialBadge}>
              <NexusIntellectualPropertyIcon name="check" />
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
        <h3 id="intellectual-property-overview-title">{record.title}</h3>
        <p>{creatorsValue(text, record, creatorsState)}</p>

        <dl className={detail.metaGrid}>
          <div className={detail.metaItem}>
            <dt>{text.perlindungan}</dt>
            <dd>{text.protections[record.protection]}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.nomor}</dt>
            <dd>{record.registrationNumber ?? text.belumTercatat}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.tahun}</dt>
            <dd>{record.year ?? text.belumTercatat}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.indikatorKm}</dt>
            <dd>
              {record.kmLinks.length === 0
                ? officialKpiEmptyCopy(locale, record.kpiResolutionStatus).label
                : record.kmLinks.map((link) => link.indicator.id).join(", ")}
            </dd>
          </div>
        </dl>
      </section>

      {record.missingFields.length > 0 ? (
        <aside className={detail.completenessNotice}>
          <NexusIntellectualPropertyIcon name="alert" />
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
        aria-labelledby="intellectual-property-metadata-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>01</span>
            <h3 id="intellectual-property-metadata-title">
              {text.metadataPengajuan}
            </h3>
          </div>
          <p>{text.identitasRekamResmi}</p>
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

        {record.documentNote ? (
          <p className={detail.explanationTrailing}>{record.documentNote}</p>
        ) : null}
      </section>

      <section
        aria-labelledby="intellectual-property-classification-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>02</span>
            <h3 id="intellectual-property-classification-title">
              {text.klasifikasiPelaporan}
            </h3>
          </div>
          <p>{text.keterkaitanIndikatorKm}</p>
        </div>

        <p className={detail.explanation}>
          {text.klasifikasiHanyaMenentukanBagaimanaRekam}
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
        aria-labelledby="intellectual-property-completeness-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>03</span>
            <h3 id="intellectual-property-completeness-title">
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
          {text.nomorPencatatanMenentukanApakahPengajuan}
        </p>

        <NexusMetadataCompletenessList
          items={metadataItems}
          proposal={proposal}
        />
      </section>

      <section
        aria-labelledby="intellectual-property-sources-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>04</span>
            <h3 id="intellectual-property-sources-title">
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
                  <NexusIntellectualPropertyIcon name="database" />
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
        aria-labelledby="intellectual-property-review-title"
        className={detail.reviewSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>05</span>
            <h3 id="intellectual-property-review-title">
              {text.keputusanTinjauan}
            </h3>
          </div>
          <p>{text.riwayatKeputusanTersimpan}</p>
        </div>
        {review ? (
          <div className={detail.reviewDecision}>
            <span className={detail.reviewCheck}>
              <NexusIntellectualPropertyIcon name="check" />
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
        titleId="intellectual-property-corrections-title"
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
