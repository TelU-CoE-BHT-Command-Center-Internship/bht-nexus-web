import { type NextRequest, NextResponse } from "next/server";
import { NEXUS_REQUEST_PATH_HEADER } from "@/lib/nexus-request-path";

/**
 * Workspace layouts do not receive the pathname. This header carries the requested page so a user
 * whose session ended returns to the same page after signing in. The session check is still done
 * entirely by the layout.
 */
export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    NEXUS_REQUEST_PATH_HEADER,
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  );
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/nexus/:path*", "/en/nexus/:path*"],
};
