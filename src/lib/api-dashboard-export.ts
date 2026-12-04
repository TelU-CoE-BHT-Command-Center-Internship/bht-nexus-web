import { API_BASE_URL } from "@configs/api";
import { EXPORT_BLOB_REVOKE_MS } from "@configs/limits";
import { LOCALES, type Locale } from "@/i18n/locales";
import { ApiRequestError, apiErrorMessage } from "@/lib/api-client";
import { apiErrorsText } from "@/lib/api-errors-text";

export type DashboardExportFormat = "xlsx" | "csv";

class ExportFormatUnavailableError extends Error {}

export function dashboardExportErrorMessage(
  error: unknown,
  locale: Locale = LOCALES[0],
): string {
  return error instanceof ExportFormatUnavailableError
    ? error.message
    : apiErrorMessage(error, apiErrorsText(locale).export.fallback, locale);
}

/** Downloads the report for the year and scope checked by the server. */
export async function downloadDashboardExport(
  year: number,
  divisionPublicId?: string,
  format: DashboardExportFormat = "xlsx",
  locale: Locale = LOCALES[0],
): Promise<void> {
  let response: Response;
  try {
    const query = new URLSearchParams({ year: String(year), format });
    if (divisionPublicId) query.set("divisionPublicId", divisionPublicId);
    response = await fetch(`${API_BASE_URL}/dashboard/export?${query}`, {
      credentials: "include",
      headers: {
        Accept:
          format === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "text/csv",
      },
    });
  } catch {
    throw new ApiRequestError(0, "NETWORK_ERROR", "Network request failed");
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    throw new ApiRequestError(
      response.status,
      body?.code ?? "EXPORT_ERROR",
      body?.message ?? response.statusText,
    );
  }

  const contentType = response.headers
    .get("Content-Type")
    ?.split(";")[0]
    ?.trim();
  const expectedType =
    format === "xlsx"
      ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      : "text/csv";
  if (contentType !== expectedType) {
    const messages = apiErrorsText(locale).export;
    throw new ExportFormatUnavailableError(
      format === "xlsx" ? messages.excelUnavailable : messages.csvUnavailable,
    );
  }
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `bht-nexus-monitoring-${year}.${format}`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), EXPORT_BLOB_REVOKE_MS);
}
