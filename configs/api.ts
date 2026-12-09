// Server address used by the web. Values come from `.env.local` or the Vercel settings, see
// `.env.example`.

export const DEFAULT_API_BASE_URL = "http://localhost:3000/api";

// Address called by the browser
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL;

// Address called by the Next.js server, when it differs from the browser address
export const API_SERVER_BASE_URL =
  process.env.API_INTERNAL_BASE_URL ?? API_BASE_URL;

/** Access class given to a document uploaded from the library page. */
export const DOCUMENT_UPLOAD_CLASSIFICATION = "internal";
