// Alamat server BHT-Nexus yang dipakai web. Nilainya diisi lewat `.env.local` atau pengaturan proyek Vercel, lihat `.env.example`.

export const DEFAULT_API_BASE_URL = "http://localhost:3000/api";

// Alamat yang dipanggil browser
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL;

// Alamat yang dipanggil server Next.js, bila berbeda dari alamat browser
export const API_SERVER_BASE_URL =
  process.env.API_INTERNAL_BASE_URL ?? API_BASE_URL;
