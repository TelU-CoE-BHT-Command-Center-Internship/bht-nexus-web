"use client";

import Link from "next/link";
import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import badgeStyles from "@/components/workspace/workspace-badges.module.css";
import detail from "@/components/workspace/workspace-detail.module.css";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import { displayRecordId } from "@/components/workspace/workspace-format";
import {
  type AcademicCompletionFieldKey,
  type AcademicProposal,
  academicDisplayTitle,
  academicEvidenceLabel,
  academicMentorNames,
  type NexusAcademicView,
} from "@/features/academic/academic-content";
import { NexusAcademicIcon } from "@/features/academic/academic-icons";
import {
  type AcademicText,
  academicText,
} from "@/features/academic/academic-text";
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

type NexusAcademicDetailProps = {
  mentorsState?: "error" | "loading" | "ready";
  onClose: () => void;
  /** Without a requester, this section is not shown. */
  onSubmitProposal?: (
    recordId: string,
    resolutions: MetadataCompletionResolutions,
    note: string,
  ) => void;
  proposal?: AcademicProposal;
  record: NexusAcademicView;
};

type MetadataItem = NexusMetadataCompletenessItem & {
  href?: string;
  key: string;
  label: string;
  missingFieldKey?: AcademicCompletionFieldKey;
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

function mentorsValue(
  text: AcademicText,
  record: NexusAcademicView,
  mentorsState: NexusAcademicDetailProps["mentorsState"],
) {
  if (record.mentors.length === 0 && mentorsState === "loading") {
    return text.memuatPembimbing;
  }
  if (record.mentors.length === 0 && mentorsState === "error") {
    return text.pembimbingBelumDapatDimuat;
  }
  return academicMentorNames(text, record);
}

function getMetadataItems(
  locale: Locale,
  text: AcademicText,
  record: NexusAcademicView,
  mentorsState: NexusAcademicDetailProps["mentorsState"],
): MetadataItem[] {
  const isMissing = (key: AcademicCompletionFieldKey) =>
    record.missingFields.includes(key);
  const resolved = (key: AcademicCompletionFieldKey, fallback: string) =>
    metadataCompletionResolvedValue(
      metadataCompletionText(locale),
      record.resolvedMetadata,
      key,
      fallback,
    );

  const items: MetadataItem[] = [
    {
      key: "title",
      label: text.topikRisetNamaKegiatan,
      missingFieldKey: isMissing("title") ? "title" : undefined,
      value: resolved("title", record.title || text.belumTercatatPadaSumber),
      wide: true,
    },
    {
      key: "mentors",
      label: text.pembimbing,
      value: mentorsValue(text, record, mentorsState),
      wide: true,
    },
    {
      key: "activity",
      label: text.bentukKegiatan,
      value: text.activities[record.activity],
    },
    {
      key: "participantCode",
      label: text.penandaMahasiswa,
      value: record.participantCode,
    },
    {
      key: "programStudy",
      label: text.programStudi,
      missingFieldKey: isMissing("programStudy") ? "programStudy" : undefined,
      value: resolved(
        "programStudy",
        record.programStudy ?? text.belumTercatat,
      ),
    },
    {
      key: "evaluationPeriod",
      label: text.periodeEvaluasiKm,
      value: record.evaluationPeriod,
    },
  ];

  if (record.activity === "student_internship") {
    items.splice(
      items.length - 1,
      0,
      {
        key: "year",
        label: text.tahunKegiatan,
        missingFieldKey: isMissing("year") ? "year" : undefined,
        value: resolved(
          "year",
          record.year ? String(record.year) : text.belumTercatat,
        ),
      },
      {
        key: "duration",
        label: text.lamaKegiatan,
        missingFieldKey: isMissing("duration") ? "duration" : undefined,
        value: resolved("duration", record.duration ?? text.belumTercatat),
      },
    );
  }

  items.push({
    href: record.evidenceUrl,
    key: "evidenceUrl",
    label: text.buktiKegiatan,
    missingFieldKey: isMissing("evidenceUrl") ? "evidenceUrl" : undefined,
    value: resolved(
      "evidenceUrl",
      record.evidenceUrl ?? academicEvidenceLabel(locale, record),
    ),
    wide: true,
  });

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
          isMissing(item.key as AcademicCompletionFieldKey),
        )
      : "available",
  }));
}

export function NexusAcademicDetail({
  mentorsState,
  onClose,
  onSubmitProposal,
  proposal,
  record,
}: NexusAcademicDetailProps) {
  const locale = useLocale();
  const text = academicText(locale);
  const trail = useNexusRecordTrail("academics", record.publicId);
  const provenance: typeof record.provenance =
    trail.state === "ready" ? trail.provenance : record.provenance;
  const review: typeof record.review =
    trail.state === "ready" ? trail.review : record.review;
  const metadataItems = getMetadataItems(locale, text, record, mentorsState);
  const displayTitle = academicDisplayTitle(text, record);

  return (
    <NexusWorkspaceDrawer
      closeLabel={text.tutupRincianKegiatanAkademik}
      description={text.telusuriMetadataKegiatanKeterkaitanIndikator}
      eyebrow={displayRecordId(record.publicId)}
      onClose={onClose}
      steps={[
        { active: true, complete: true, label: text.metadata, number: 1 },
        { active: true, complete: true, label: text.sumber, number: 2 },
        { active: true, label: text.tinjauan, number: 3 },
      ]}
      title={text.rincianKegiatanAkademik}
    >
      <section
        aria-labelledby="academic-overview-title"
        className={detail.overview}
      >
        <div className={detail.overviewTop}>
          <div>
            <span className={badgeStyles.officialBadge}>
              <NexusAcademicIcon name="check" />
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
        <h3 id="academic-overview-title">{displayTitle}</h3>
        <p>{mentorsValue(text, record, mentorsState)}</p>

        <dl className={detail.metaGrid}>
          <div className={detail.metaItem}>
            <dt>{text.kegiatan}</dt>
            <dd>{text.activities[record.activity]}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.mahasiswa}</dt>
            <dd>{record.participantCode}</dd>
          </div>
          <div className={detail.metaItem}>
            <dt>{text.periodeEvaluasi}</dt>
            <dd>{record.evaluationPeriod}</dd>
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
          <NexusAcademicIcon name="alert" />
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
        aria-labelledby="academic-metadata-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>01</span>
            <h3 id="academic-metadata-title">{text.metadataKegiatan}</h3>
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

        <p className={detail.explanationTrailing}>
          {text.identitasMahasiswaDitampilkanSecaraTerbatas}{" "}
          {record.evidenceNote}
        </p>
      </section>

      <section
        aria-labelledby="academic-classification-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>02</span>
            <h3 id="academic-classification-title">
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
        aria-labelledby="academic-completeness-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>03</span>
            <h3 id="academic-completeness-title">{text.kelengkapanMetadata}</h3>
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
          {text.statusLengkapHanyaDapatDiberikan}
        </p>

        <NexusMetadataCompletenessList
          items={metadataItems}
          proposal={proposal}
        />
      </section>

      <section
        aria-labelledby="academic-sources-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>04</span>
            <h3 id="academic-sources-title">{text.sumberDanJejakData}</h3>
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
                  <NexusAcademicIcon name="database" />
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
        aria-labelledby="academic-review-title"
        className={detail.reviewSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>05</span>
            <h3 id="academic-review-title">{text.keputusanTinjauan}</h3>
          </div>
          <p>{text.riwayatKeputusanTersimpan}</p>
        </div>
        {review ? (
          <div className={detail.reviewDecision}>
            <span className={detail.reviewCheck}>
              <NexusAcademicIcon name="check" />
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
        titleId="academic-corrections-title"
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
