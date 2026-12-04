"use client";

import Link from "next/link";
import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import badgeStyles from "@/components/workspace/workspace-badges.module.css";
import detail from "@/components/workspace/workspace-detail.module.css";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import { displayRecordId } from "@/components/workspace/workspace-format";
import {
  type ActivityCompletionFieldKey,
  type ActivityProposal,
  activityDisplayTitle,
  activityEvidenceLabel,
  activityKmLabel,
  type NexusActivityView,
} from "@/features/activities/activities-content";
import { NexusActivitiesIcon } from "@/features/activities/activities-icons";
import {
  type ActivitiesText,
  activitiesText,
} from "@/features/activities/activities-text";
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
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

type NexusActivityDetailProps = {
  /** The Review queue can be opened by this account. */
  canOpenReviews?: boolean;
  onClose: () => void;
  /** Without this, the submission section is not shown. */
  onSubmitProposal?: (
    recordId: string,
    resolutions: MetadataCompletionResolutions,
    note: string,
  ) => void;
  proposal?: ActivityProposal;
  record: NexusActivityView;
};

type MetadataItem = NexusMetadataCompletenessItem & {
  href?: string;
  key: string;
  label: string;
  missingFieldKey?: ActivityCompletionFieldKey;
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

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00Z`));
}

function getMetadataItems(
  locale: Locale,
  text: ActivitiesText,
  record: NexusActivityView,
): MetadataItem[] {
  const isMissing = (key: ActivityCompletionFieldKey) =>
    record.missingFields.includes(key);
  const resolved = (key: ActivityCompletionFieldKey, fallback: string) =>
    metadataCompletionResolvedValue(
      metadataCompletionText(locale),
      record.resolvedMetadata,
      key,
      fallback,
    );
  const field = (
    key: ActivityCompletionFieldKey,
    label: string,
    value?: string,
    wide = false,
  ): MetadataItem => ({
    key,
    label,
    missingFieldKey: isMissing(key) ? key : undefined,
    value: resolved(key, value || text.belumTercatatPadaSumber),
    wide,
  });
  const items: MetadataItem[] = [
    { key: "kind", label: text.jenisRekam, value: text.kinds[record.kind] },
  ];

  if (record.kind === "business_unit") {
    items.push(
      field("primaryParty", text.namaDosen, record.primaryParty),
      field("role", text.involvement, record.role),
      field("organization", text.businessUnit, record.organization),
    );
  } else if (record.kind === "community_development") {
    items.push(
      field("primaryParty", text.namaDosen, record.primaryParty),
      field("organization", text.msmeCommunity, record.organization, true),
    );
  } else if (record.kind === "conference_management") {
    items.push(
      field("title", text.namaAcaraInternasional, record.title, true),
      field(
        "eventDate",
        text.tanggalKegiatan,
        record.eventDate ? formatDate(locale, record.eventDate) : undefined,
      ),
      field("location", text.venue, record.location),
    );
  } else if (record.kind === "journal_management") {
    items.push(
      field("title", text.namaJurnalNasionalTerakreditasi, record.title, true),
      field("journalVolume", text.volumeNumber, record.journalVolume),
      field("issn", "ISSN", record.issn),
      field(
        "publicationFrequency",
        text.publicationFrequency,
        record.publicationFrequency,
      ),
    );
  } else {
    items.push(
      field("scheme", text.scheme, record.scheme),
      field("team", text.namaDosenDanTimPelaksana, record.team, true),
      field("title", text.judulKegiatan, record.title, true),
      field("targetGroup", text.targetCommunity, record.targetGroup, true),
      field("funding", text.funding, record.funding),
    );
  }

  if (record.referenceNumber) {
    items.push({
      key: "referenceNumber",
      label:
        record.kind === "proposal_drtpm" || record.kind === "proposal_sdgs"
          ? text.proposalNumber
          : text.referenceNumber,
      value: record.referenceNumber,
    });
  }

  if (record.submittedOn) {
    items.push({
      key: "submittedOn",
      label: text.tanggalPengajuan,
      value: formatDate(locale, record.submittedOn),
    });
  }

  items.push(
    {
      href:
        record.evidenceStatus !== "internal" ? record.evidenceUrl : undefined,
      key: "evidenceUrl",
      label: text.dokumenBukti,
      missingFieldKey: isMissing("evidenceUrl") ? "evidenceUrl" : undefined,
      value: resolved("evidenceUrl", activityEvidenceLabel(locale, record)),
      wide: true,
    },
    {
      key: "evaluationPeriod",
      label: text.periodeEvaluasiKm,
      value: record.evaluationPeriod || text.belumTercatat,
    },
    ...(record.periodLabel
      ? [
          {
            key: "period",
            label: text.periodePelaksanaan,
            value: record.periodLabel,
          },
        ]
      : []),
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
          isMissing(item.key as ActivityCompletionFieldKey),
        )
      : "available",
  }));
}

export function NexusActivityDetail({
  canOpenReviews = true,
  onClose,
  onSubmitProposal,
  proposal,
  record,
}: NexusActivityDetailProps) {
  const locale = useLocale();
  const text = activitiesText(locale);
  const trail = useNexusRecordTrail("activities", record.publicId);
  const provenance: typeof record.provenance =
    trail.state === "ready" ? trail.provenance : record.provenance;
  const review: typeof record.review =
    trail.state === "ready" ? trail.review : record.review;
  const metadataItems = getMetadataItems(locale, text, record);
  const displayTitle = activityDisplayTitle(text, record);

  return (
    <NexusWorkspaceDrawer
      closeLabel={text.tutupRincianKegiatanDanPengabdian}
      description={text.telusuriBentukKegiatanPihakTerkait}
      eyebrow={displayRecordId(record.publicId)}
      onClose={onClose}
      steps={[
        { active: true, complete: true, label: text.metadata, number: 1 },
        { active: true, complete: true, label: text.sumber, number: 2 },
        { active: true, label: text.tinjauan, number: 3 },
      ]}
      title={text.rincianKegiatanPengabdian}
    >
      <section
        aria-labelledby="activity-overview-title"
        className={detail.overview}
      >
        <div className={detail.overviewTop}>
          <div>
            <span className={badgeStyles.officialBadge}>
              <NexusActivitiesIcon name="check" />
              {text.dataResmi}
            </span>
            <span
              className={badgeStyles.qualityBadge}
              data-quality={record.quality}
            >
              {officialRecordsText(locale).quality[record.quality]}
            </span>
          </div>
          {record.updatedAt ? (
            <time>
              {text.diperbarui} {record.updatedAt}
            </time>
          ) : record.recordedAt ? (
            <time>
              {text.tercatat} {record.recordedAt}
            </time>
          ) : null}
        </div>
        <h3 id="activity-overview-title">{displayTitle}</h3>
        <p>
          {[record.primaryParty, text.groups[record.group]]
            .filter(Boolean)
            .join(" · ")}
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
            <dd>{activityKmLabel(locale, record)}</dd>
          </div>
        </dl>
      </section>

      {record.missingFields.length > 0 ? (
        <aside className={detail.completenessNotice}>
          <NexusActivitiesIcon name="alert" />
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
        aria-labelledby="activity-metadata-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>01</span>
            <h3 id="activity-metadata-title">{text.metadataRekam}</h3>
          </div>
          <p>{text.bidangMenyesuaikanJenisKegiatan}</p>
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
        aria-labelledby="activity-classification-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>02</span>
            <h3 id="activity-classification-title">
              {text.klasifikasiPelaporan}
            </h3>
          </div>
          <p>{text.keterkaitanIndikatorKm}</p>
        </div>
        <p className={detail.explanation}>
          {text.jenisKegiatanMenentukanBidangYang}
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
        aria-labelledby="activity-completeness-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>03</span>
            <h3 id="activity-completeness-title">{text.kelengkapanMetadata}</h3>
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
          {text.buktiYangTersimpanInternalTidak}
        </p>
        <NexusMetadataCompletenessList
          items={metadataItems}
          proposal={proposal}
        />
      </section>

      <section
        aria-labelledby="activity-sources-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>04</span>
            <h3 id="activity-sources-title">{text.sumberDanJejakData}</h3>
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
                  <NexusActivitiesIcon name="database" />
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
        aria-labelledby="activity-review-title"
        className={detail.reviewSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>05</span>
            <h3 id="activity-review-title">{text.keputusanTinjauan}</h3>
          </div>
          <p>{text.riwayatKeputusanTersimpan}</p>
        </div>
        {review ? (
          <div className={detail.reviewDecision}>
            <span className={detail.reviewCheck}>
              <NexusActivitiesIcon name="check" />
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
        {canOpenReviews ? (
          <Link
            className={detail.reviewLink}
            href={workspaceHref(locale, "reviews")}
            prefetch={false}
          >
            {text.bukaAntreanTinjauan} <ArrowIcon />
          </Link>
        ) : null}
      </section>

      <NexusRecordTrailCorrections
        sectionIndex="06"
        titleId="activity-corrections-title"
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
