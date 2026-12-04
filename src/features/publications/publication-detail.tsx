"use client";

import Image from "next/image";
import Link from "next/link";
import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import badgeStyles from "@/components/workspace/workspace-badges.module.css";
import detail from "@/components/workspace/workspace-detail.module.css";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import {
  type NexusMetadataCompletenessItem,
  NexusMetadataCompletenessList,
} from "@/features/metadata-completion/metadata-completeness-list";
import { NexusMetadataCompletionForm } from "@/features/metadata-completion/metadata-completion-form";
import {
  isMetadataCompletionFieldKey,
  metadataCompletionFieldState,
  metadataCompletionResolvedValue,
} from "@/features/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/features/metadata-completion/metadata-completion-text";
import { parseBusinessDate } from "@/features/monitoring/monitoring-quarter";
import { officialReportedQuarterItems } from "@/features/official-records/official-record-corrections";
import { officialRecordsText } from "@/features/official-records/official-records-text";
import {
  nexusRecordTrailCorrectionCount,
  nexusRecordTrailReviewMessage,
  nexusRecordTrailSourcesMessage,
  useNexusRecordTrail,
} from "@/features/official-records/record-trail";
import { NexusRecordTrailCorrections } from "@/features/official-records/record-trail-corrections";
import styles from "@/features/publications/publication-detail.module.css";
import {
  type NexusPublicationView,
  type PublicationCompletionFieldKey,
  type PublicationCompletionResolutions,
  type PublicationMetadataProposal,
  publicationAuthorNames,
  publicationDisplayTitle,
  publicationQuartileLabel,
} from "@/features/publications/publications-content";
import { NexusPublicationsIcon } from "@/features/publications/publications-icons";
import {
  type PublicationsText,
  publicationsText,
} from "@/features/publications/publications-text";
import { getPublicationSourceId } from "@/features/publications/publications-utils";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

type NexusPublicationDetailProps = {
  /** Loading state of the author list from the record detail. */
  authorsState?: "error" | "loading" | "ready";
  /** The Review queue can be opened by this account. */
  canOpenReviews?: boolean;
  onClose: () => void;
  onRetryAuthors?: () => void;
  /** Metadata completion submission; without it the submission section is not shown. */
  onSubmitCompletionProposal?: (
    publicationId: string,
    resolutions: PublicationCompletionResolutions,
    note: string,
  ) => void;
  proposal?: PublicationMetadataProposal;
  publication: NexusPublicationView;
};

type PublicationMetadataItem = NexusMetadataCompletenessItem & {
  href?: string;
  key: string;
  label: string;
  missingFieldKey?: PublicationCompletionFieldKey;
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

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className={detail.metaItem}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function kmLinkLabel(locale: Locale, publication: NexusPublicationView) {
  if (publication.kmLinks.length === 0)
    return officialKpiEmptyCopy(locale, publication.kpiResolutionStatus).label;
  return publication.kmLinks.map((link) => link.indicator.id).join(", ");
}

/**
 * Optional fields appear only when they have a value or are marked as unfinished, so the detail is
 * not filled with empty rows.
 */
const optionalFieldOrder: readonly PublicationCompletionFieldKey[] = [
  "doi",
  "issue",
  "pages",
];

function getMetadataItems(
  locale: Locale,
  text: PublicationsText,
  publication: NexusPublicationView,
): PublicationMetadataItem[] {
  const isMissing = (key: PublicationCompletionFieldKey) =>
    publication.missingFields.includes(key);
  const resolved = (key: PublicationCompletionFieldKey, fallback: string) =>
    metadataCompletionResolvedValue(
      metadataCompletionText(locale),
      publication.resolvedMetadata,
      key,
      fallback,
    );
  const optionalValues: Partial<Record<PublicationCompletionFieldKey, string>> =
    {
      doi: publication.doi,
      issue: publication.issue,
      pages: publication.pages,
    };
  const optionalItems = optionalFieldOrder.flatMap<PublicationMetadataItem>(
    (key) => {
      const value = optionalValues[key];

      if (!value && !isMissing(key) && !publication.resolvedMetadata?.[key]) {
        return [];
      }

      return [
        {
          key,
          label: metadataCompletionText(locale).fieldLabels[key],
          missingFieldKey: isMissing(key) ? key : undefined,
          value: resolved(key, value || text.belumTersedia),
        },
      ];
    },
  );

  const items: PublicationMetadataItem[] = [
    {
      key: "title",
      label: text.judul,
      missingFieldKey: isMissing("title") ? "title" : undefined,
      value: resolved(
        "title",
        publication.title || text.belumTercatatPadaSumber,
      ),
      wide: true,
    },
    {
      key: "authors",
      label: text.penulis,
      value: publicationAuthorNames(publication) || text.belumTercatat,
      wide: true,
    },
    {
      key: "venue",
      label: text.namaJurnalProsiding,
      value: publication.venue || text.belumTercatat,
      wide: true,
    },
    {
      key: "type",
      label: text.jenisPublikasi,
      missingFieldKey: isMissing("type") ? "type" : undefined,
      value: resolved("type", text.types[publication.type]),
    },
    {
      key: "year",
      label: text.tahunTerbit,
      missingFieldKey: isMissing("year") ? "year" : undefined,
      value: resolved(
        "year",
        publication.year ? String(publication.year) : text.belumTercatat,
      ),
    },
    {
      key: "publishedOn",
      label: text.tanggalTerbit,
      value:
        parseBusinessDate(publication.publishedOn)?.label ??
        publication.publishedOn ??
        text.belumTercatat,
    },
    ...optionalItems,
    ...(publication.identifier && publication.identifier !== publication.doi
      ? [
          {
            key: "identifier",
            label: text.pengenalResmi,
            value: publication.identifier,
          },
        ]
      : []),
    {
      key: "quartile",
      label: text.kuartilJurnal,
      missingFieldKey: isMissing("quartile") ? "quartile" : undefined,
      value: resolved("quartile", publicationQuartileLabel(text, publication)),
    },
    {
      key: "evaluationPeriod",
      label: text.periodeEvaluasiKm,
      value: publication.evaluationPeriod || text.belumTercatat,
    },
    {
      href: publication.publisherUrl,
      key: "publisherUrl",
      label: text.tautanPenerbit,
      missingFieldKey: isMissing("publisherUrl") ? "publisherUrl" : undefined,
      value: resolved(
        "publisherUrl",
        publication.publisherUrl ?? text.belumTersedia,
      ),
      wide: true,
    },
  ];

  items.push(
    ...(publication.sourceMetadata ?? []).map((item) => ({
      ...item,
      key: `source-${item.key}`,
    })),
  );

  items.push(...officialReportedQuarterItems(publication, locale));
  return items.map((item) => ({
    ...item,
    fieldState: isMetadataCompletionFieldKey(item.key)
      ? metadataCompletionFieldState(
          publication.resolvedMetadata,
          item.key,
          isMissing(item.key as PublicationCompletionFieldKey),
        )
      : "available",
  }));
}

export function NexusPublicationDetail({
  authorsState = "ready",
  canOpenReviews = true,
  onClose,
  onRetryAuthors,
  onSubmitCompletionProposal,
  proposal,
  publication,
}: NexusPublicationDetailProps) {
  const locale = useLocale();
  const text = publicationsText(locale);
  const trail = useNexusRecordTrail("publications", publication.publicId);
  const provenance: typeof publication.provenance =
    trail.state === "ready" ? trail.provenance : publication.provenance;
  const review: typeof publication.review =
    trail.state === "ready" ? trail.review : publication.review;
  const metadataItems = getMetadataItems(locale, text, publication);
  const displayTitle = publicationDisplayTitle(text, publication);
  const isTopQuartile =
    publication.quartile === "Q1" || publication.quartile === "Q2";

  return (
    <NexusWorkspaceDrawer
      closeLabel={text.tutupRincianPublikasi}
      description={text.telusuriMetadataKaryaKlasifikasiKm}
      eyebrow={displayRecordId(publication.publicId)}
      onClose={onClose}
      steps={[
        { active: true, complete: true, label: text.metadata, number: 1 },
        { active: true, complete: true, label: text.sumber, number: 2 },
        { active: true, label: text.tinjauan, number: 3 },
      ]}
      title={text.rincianPublikasi}
    >
      <section
        aria-labelledby="publication-overview-title"
        className={detail.overview}
      >
        <div className={detail.overviewTop}>
          <div>
            <span className={badgeStyles.officialBadge}>
              <NexusPublicationsIcon name="check" />
              {text.dataResmi}
            </span>
            <span
              className={badgeStyles.qualityBadge}
              data-quality={publication.quality}
            >
              {officialRecordsText(locale).quality[publication.quality]}
            </span>
          </div>
          {publication.updatedAt ? (
            <time>
              {text.diperbarui} {publication.updatedAt}
            </time>
          ) : publication.recordedAt ? (
            <time>
              {text.tercatat} {publication.recordedAt}
            </time>
          ) : null}
        </div>
        <h3 id="publication-overview-title">{displayTitle}</h3>
        <p>{publicationAuthorNames(publication)}</p>

        <dl className={detail.metaGrid}>
          <MetaItem label={text.jenis} value={text.types[publication.type]} />
          <MetaItem
            label={text.tahunTerbit}
            value={
              publication.year ? String(publication.year) : text.belumTercatat
            }
          />
          <MetaItem
            label={text.tanggalTerbit}
            value={
              parseBusinessDate(publication.publishedOn)?.label ??
              publication.publishedOn ??
              text.belumTercatat
            }
          />
          <MetaItem
            label={text.kuartil}
            value={publicationQuartileLabel(text, publication)}
          />
          <MetaItem
            label={text.indikatorKm}
            value={kmLinkLabel(locale, publication)}
          />
        </dl>
      </section>

      {publication.missingFields.length > 0 ? (
        <aside className={detail.completenessNotice}>
          <NexusPublicationsIcon name="alert" />
          <div>
            <strong>{text.metadataResmiMasihPerluDilengkapi}</strong>
            <p>
              {text.bidangYangBelumSelesai}{" "}
              {publication.missingFields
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
        aria-labelledby="publication-metadata-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>01</span>
            <h3 id="publication-metadata-title">{text.metadataKarya}</h3>
          </div>
          <p>{text.identitasBibliografisRekamResmi}</p>
        </div>
        <dl
          aria-label={text.ringkasanRekamResmi}
          className={styles.metadataSummary}
        >
          <div>
            <dt>{text.idPublikasi}</dt>
            <dd>{publication.publicId}</dd>
          </div>
          <div data-quality={publication.quality}>
            <dt>{text.kelengkapan}</dt>
            <dd>{officialRecordsText(locale).quality[publication.quality]}</dd>
          </div>
        </dl>
        <dl
          aria-label={text.detailMetadataResmi}
          className={detail.metadataDetails}
        >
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
      </section>

      <section
        aria-labelledby="publication-classification-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>02</span>
            <h3 id="publication-classification-title">
              {text.klasifikasiPelaporan}
            </h3>
          </div>
          <p>{text.kuartilDanKeterkaitanIndikatorKm}</p>
        </div>

        <p className={detail.explanation}>
          {text.klasifikasiHanyaMenentukanBagaimanaPublikasi}
        </p>

        <ul className={detail.kmLinkList}>
          {publication.kmLinks.length === 0 ? (
            <li data-empty="true">
              <strong>
                {
                  officialKpiEmptyCopy(locale, publication.kpiResolutionStatus)
                    .label
                }
              </strong>
              <small>
                {
                  officialKpiEmptyCopy(locale, publication.kpiResolutionStatus)
                    .detail
                }
              </small>
            </li>
          ) : (
            publication.kmLinks.map((link) => (
              <li key={link.indicator.id}>
                <strong>
                  {link.indicator.id} · {link.indicator.label}
                </strong>
                <small>
                  {link.note
                    ? `${link.indicator.category} — ${link.note}`
                    : link.indicator.category}
                </small>
              </li>
            ))
          )}
        </ul>

        <aside
          aria-label={text.kuartilJurnal}
          className={styles.quartilePanel}
          data-tone={
            !publication.quartileApplies
              ? "neutral"
              : publication.quartile
                ? isTopQuartile
                  ? "success"
                  : "info"
                : "missing"
          }
        >
          <div className={styles.quartileValue}>
            <span>{text.kuartilJurnal}</span>
            <strong>
              {publication.quartileApplies
                ? (publication.quartile ?? "—")
                : text.notAvailableShort}
            </strong>
            <small>
              {publication.quartileApplies
                ? publication.quartile
                  ? isTopQuartile
                    ? text.topQuartile
                    : text.otherQuartile
                  : text.belumDiverifikasi
                : publication.type === "unclassified"
                  ? text.menungguBentukKaryaDipastikan
                  : text.tidakBerlakuUntukJenisKarya}
            </small>
          </div>
          <dl className={styles.quartileProvenance}>
            <div>
              <dt>{text.sumberKuartil}</dt>
              <dd>{publication.quartileSource ?? text.belumDitetapkan}</dd>
            </div>
            <div>
              <dt>{text.nilaiPadaSumber}</dt>
              <dd>
                {publication.sourceReportedQuartile ?? text.tidakTercatat}
              </dd>
            </div>
          </dl>
          <p>
            {text.kuartilTidakTersediaDiGoogle}
            {!publication.quartileApplies && publication.sourceReportedQuartile
              ? publication.type === "unclassified"
                ? fill(text.sumberMencatatSourcereportedquartilePadaKolom, {
                    sourceReportedQuartile: publication.sourceReportedQuartile,
                  })
                : fill(text.sumberMencatatSourcereportedquartilePadaKolom2, {
                    sourceReportedQuartile: publication.sourceReportedQuartile,
                    value:
                      text.types[publication.type].toLocaleLowerCase(locale),
                  })
              : ""}
          </p>
        </aside>

        <aside
          aria-label={text.metrikSitasiPublikasi}
          className={styles.citationMetric}
          data-available={publication.citations !== null}
        >
          <div className={styles.citationValue}>
            <span>{text.metrikTambahan}</span>
            <strong>{publication.citations ?? "—"}</strong>
            <small>
              {publication.citations === null
                ? text.angkaBelumTersinkron
                : "sitasi tercatat"}
            </small>
          </div>
          <dl className={styles.citationProvenance}>
            <div>
              <dt>{text.penyediaMetrik}</dt>
              <dd>{publication.citationProvider ?? text.belumDitetapkan}</dd>
            </div>
            <div>
              <dt>{text.diperbarui}</dt>
              <dd>
                {publication.citationUpdatedAt ??
                  (publication.citations === null
                    ? text.belumAdaPembaruan
                    : text.tidakTercatat)}
              </dd>
            </div>
          </dl>
          <p>{text.penyediaMetrikBerbedaDariSumber}</p>
        </aside>
      </section>

      <section
        aria-labelledby="publication-completeness-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>03</span>
            <h3 id="publication-completeness-title">
              {text.kelengkapanMetadata}
            </h3>
          </div>
          <p>
            {publication.missingFields.length > 0
              ? fill(text.lengthBidangBelumSelesai, {
                  length: publication.missingFields.length,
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
        aria-labelledby="publication-members-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>04</span>
            <h3 id="publication-members-title">{text.penulis}</h3>
          </div>
          <p>
            {authorsState === "loading"
              ? text.memuatPenulis
              : `${publication.authors.length} penulis tercatat`}
          </p>
        </div>
        <p className={detail.explanation}>
          {text.urutanPenulisMengikutiPencatatanSumber}
        </p>
        {authorsState === "error" ? (
          <p className={detail.explanation} role="alert">
            {text.daftarPenulisBelumDapatDimuat}{" "}
            {onRetryAuthors ? (
              <NexusWorkspaceButton onClick={onRetryAuthors} type="button">
                {text.cobaLagi}
              </NexusWorkspaceButton>
            ) : null}
          </p>
        ) : null}
        <div className={styles.memberGrid}>
          {publication.authors.map((author, index) => (
            <article className={styles.memberCard} key={author.id}>
              {author.avatarSrc ? (
                <Image
                  alt=""
                  height={40}
                  sizes="2.5rem"
                  src={author.avatarSrc}
                  width={40}
                />
              ) : (
                <span aria-hidden="true" className={styles.memberInitials}>
                  {author.initials}
                </span>
              )}
              <div>
                <strong>{author.name}</strong>
                <span>
                  {text.penulisKe}
                  {index + 1}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="publication-sources-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>05</span>
            <h3 id="publication-sources-title">{text.sumberDanJejakData}</h3>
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
            <article
              className={detail.provenanceCard}
              key={`${source.source}-${source.identifier}`}
            >
              <header>
                <span className={detail.sourceIcon}>
                  <NexusPublicationsIcon name="database" />
                </span>
                <div>
                  <strong>{source.source}</strong>
                  <span
                    className={badgeStyles.sourceBadge}
                    data-source={getPublicationSourceId(source.sourceCode)}
                  >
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
                {source.authorColumn ? (
                  <div>
                    <dt>{text.kolomPenulisPadaSumber}</dt>
                    <dd>{source.authorColumn}</dd>
                  </div>
                ) : null}
                {source.sourceUrl ? (
                  <div>
                    <dt>{text.urlSumber}</dt>
                    <dd>
                      <a
                        href={source.sourceUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {source.sourceUrl}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
              {source.note ? (
                <p className={detail.provenanceNote}>{source.note}</p>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="publication-review-title"
        className={detail.reviewSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>06</span>
            <h3 id="publication-review-title">{text.keputusanTinjauan}</h3>
          </div>
          <p>{text.riwayatKeputusanTersimpan}</p>
        </div>
        {review ? (
          <div className={detail.reviewDecision}>
            <span className={detail.reviewCheck}>
              <NexusPublicationsIcon name="check" />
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
        sectionIndex="07"
        titleId="publication-corrections-title"
        trail={trail}
      />

      {publication.missingFields.length > 0 && onSubmitCompletionProposal ? (
        <NexusMetadataCompletionForm
          missingFields={publication.missingFields}
          onClose={onClose}
          onSubmitProposal={onSubmitCompletionProposal}
          proposal={proposal}
          recordId={publication.id}
          sectionIndex={
            nexusRecordTrailCorrectionCount(trail) > 0 ? "08" : "07"
          }
        />
      ) : null}
    </NexusWorkspaceDrawer>
  );
}
