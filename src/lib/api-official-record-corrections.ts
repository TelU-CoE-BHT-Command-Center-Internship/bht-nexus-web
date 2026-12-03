import { apiFetch } from "@/lib/api-client";
import type { RecordTrailHouse } from "@/lib/api-record-trail";

export type OfficialRecordCorrectionResult = {
  appliedFields: string[];
  correctionPublicId: string;
  targetEntityPublicId: string;
};

/**
 * Direct correction of one official record by a holder of the review decision permission. The
 * correction applies at once, and the server records the corrector, reason and values in the record
 * trail. If one value is invalid, the whole correction is rejected.
 */
export function correctOfficialRecord(
  house: RecordTrailHouse,
  publicId: string,
  body: { changes: Record<string, string>; reason: string },
): Promise<OfficialRecordCorrectionResult> {
  return apiFetch(`/${house}/${encodeURIComponent(publicId)}/correction`, {
    body: JSON.stringify(body),
    method: "POST",
  });
}
