export type NexusMemberId = string;

const SINTA_AUTHOR_PATH_RE = /^\/authors\/(?:profile\/(\d+)\/?|detail\/?)$/;
const SCHOLAR_HOST_RE =
  /^scholar\.google\.(?:[a-z]{2,3}|com?\.[a-z]{2}|[a-z]{2}\.[a-z]{2})$/;
const SCRAPER_PERSON_NAME_RE = /^[\p{L}\p{M}\s.,'-]+$/u;

export function relatedDataHref(pathname: string, memberId: NexusMemberId) {
  return `${pathname}?member=${encodeURIComponent(memberId)}`;
}

export function isSintaHost(hostname: string) {
  const host = hostname.trim().toLowerCase();
  return (
    host === "sinta.kemdiktisaintek.go.id" ||
    host.endsWith(".sinta.kemdiktisaintek.go.id")
  );
}

export function isGoogleScholarHost(hostname: string) {
  return SCHOLAR_HOST_RE.test(hostname.trim().toLowerCase());
}

export function sintaProfileUrl(id: string | null | undefined) {
  const trimmed = id?.trim();
  return trimmed
    ? `https://sinta.kemdiktisaintek.go.id/authors/profile/${trimmed}`
    : undefined;
}

export function scholarProfileUrl(id: string | null | undefined) {
  const trimmed = id?.trim();
  return trimmed
    ? `https://scholar.google.com/citations?user=${encodeURIComponent(trimmed)}`
    : undefined;
}

export function parseSintaAuthorId(urlValue: string) {
  try {
    const url = new URL(urlValue);
    if (url.protocol !== "https:" || !isSintaHost(url.hostname)) {
      return undefined;
    }
    const match = url.pathname.match(SINTA_AUTHOR_PATH_RE);
    if (!match) return undefined;
    if (match[1]) return match[1];
    for (const [key, value] of url.searchParams) {
      if (key === "id") return value.trim() || undefined;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function parseGoogleScholarUserId(
  urlValue: string,
  { requireCitationsPath = false }: { requireCitationsPath?: boolean } = {},
) {
  try {
    const url = new URL(urlValue);
    if (url.protocol !== "https:" || !isGoogleScholarHost(url.hostname)) {
      return undefined;
    }
    if (requireCitationsPath && url.pathname !== "/citations") {
      return undefined;
    }
    return url.searchParams.get("user")?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export function isValidScraperPersonName(value: string) {
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= 200 &&
    SCRAPER_PERSON_NAME_RE.test(trimmed)
  );
}
