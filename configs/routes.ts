// Workspace pages in both languages. One page folder serves both: `en` is the folder under
// src/app/[locale]/nexus and the public English address (/en/nexus/<en>); `id` is the public Indonesian
// address (/nexus/<id>). ":name" stands for a value that passes through unchanged.
// Order does not matter; an address must match exactly one row.
export const NEXUS_ROUTES = [
  { id: "masuk", en: "sign-in" },
  { id: "dashboard", en: "dashboard" },
  { id: "monitoring", en: "monitoring" },
  { id: "monitoring/:domain", en: "monitoring/:domain" },
  { id: "monitoring/:domain/:indicator", en: "monitoring/:domain/:indicator" },
  { id: "broadcast", en: "broadcast" },
  { id: "konten", en: "content" },
  { id: "pengumpulan", en: "collection" },
  { id: "dokumen", en: "documents" },
  { id: "tanya-dokumen", en: "ask-documents" },
  { id: "ekstraksi", en: "extraction" },
  { id: "tinjauan", en: "reviews" },
  { id: "kandidat", en: "candidates" },
  { id: "pencarian", en: "search" },
  { id: "ajukan/:domain", en: "submit/:domain" },
  { id: "publikasi", en: "publications" },
  { id: "kekayaan-intelektual", en: "intellectual-property" },
  { id: "kontrak-proposal", en: "contracts" },
  { id: "akademik", en: "academic" },
  { id: "kegiatan", en: "activities" },
  { id: "anggota", en: "members" },
  { id: "profil", en: "profile" },
  { id: "administrasi", en: "administration" },
  { id: "administrasi/akses", en: "administration/access" },
  { id: "administrasi/audit", en: "administration/denials" },
  { id: "administrasi/peran", en: "administration/roles" },
] as const;

// English pages that are finished, by their first address segment. Any other English workspace page
// leads to the status page until its words exist. Add a page here when its English words are in.
export const NEXUS_ENGLISH_READY: readonly string[] = [
  "sign-in",
  "dashboard",
  "broadcast",
  "content",
  "collection",
  "search",
  "documents",
  "ask-documents",
  "extraction",
  "reviews",
  "candidates",
  "publications",
  "intellectual-property",
  "contracts",
  "academic",
  "activities",
  "submit",
  "profile",
  "members",
  "administration",
  "monitoring",
];

export const NEXUS_ENGLISH_STATUS_ROUTE = "/en/nexus/coming-soon";
