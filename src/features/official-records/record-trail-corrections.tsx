import detail from "@/components/workspace/workspace-detail.module.css";
import { officialRecordsText } from "@/features/official-records/official-records-text";
import type { NexusRecordTrailState } from "@/features/official-records/record-trail";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";

/**
 * History of direct corrections on an official record: who corrected, when, the new value and the
 * reason. Shown only when the record has ever been corrected.
 */
export function NexusRecordTrailCorrections({
  sectionIndex,
  titleId,
  trail,
}: {
  sectionIndex: string;
  titleId: string;
  trail: NexusRecordTrailState;
}) {
  const text = officialRecordsText(useLocale());
  if (trail.state !== "ready" || trail.corrections.length === 0) return null;

  return (
    <section aria-labelledby={titleId} className={detail.detailSection}>
      <div className={detail.sectionHeading}>
        <div>
          <span className={detail.sectionIndex}>{sectionIndex}</span>
          <h3 id={titleId}>{text.correctionHistory}</h3>
        </div>
        <p>{text.directCorrection}</p>
      </div>
      <ol className={detail.correctionHistory}>
        {trail.corrections.map((correction) => (
          <li key={correction.id}>
            <strong>{correction.corrector}</strong>
            <span className={detail.correctionMeta}>
              {correction.correctedAt}
            </span>
            <ul>
              {correction.changes.map((change) => (
                <li key={change.label}>
                  {fill(text.changedTo, {
                    label: change.label,
                    value: change.value,
                  })}
                </li>
              ))}
            </ul>
            <p>{correction.reason}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
