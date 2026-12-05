import { type NextRequest, NextResponse } from "next/server";
import { NEXUS_REQUEST_PATH_HEADER } from "@/i18n/nexus-request-path";
import { resolveNexusRoute } from "@/i18n/nexus-routes";

/**
 * Two jobs for workspace addresses. First, Indonesian addresses are rewritten to the shared page folder
 * under /[locale] (see configs/routes.ts). Second, the requested address goes into a header: workspace
 * layouts do not receive the pathname, and a user whose session ended returns to the same page after
 * signing in. The session check is still done entirely by the layout.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const decision = resolveNexusRoute(pathname);

  if (decision.kind === "redirect") {
    return NextResponse.redirect(
      new URL(`${decision.to}${search}`, request.url),
    );
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(NEXUS_REQUEST_PATH_HEADER, `${pathname}${search}`);
  const init = { request: { headers: requestHeaders } };
  return decision.kind === "rewrite"
    ? NextResponse.rewrite(
        new URL(`${decision.to}${search}`, request.url),
        init,
      )
    : NextResponse.next(init);
}

export const config = {
  matcher: ["/nexus/:path*", "/en/nexus/:path*", "/id/nexus/:path*"],
};
