// Batas, ukuran, dan waktu tunggu web dalam satu tempat. Ubah nilainya di sini, bukan di dalam komponen.

// Baris per halaman pada tabel Administrasi
export const ADMINISTRATION_PAGE_SIZE = 6;

// Jendela bawaan tampilan penolakan audit, dalam menit
export const AUDIT_DEFAULT_WINDOW = "60";

// Gambar Broadcast terbesar, dalam byte
export const BROADCAST_IMAGE_MAX_BYTES = 1024 * 1024;

// Jumlah anggota yang ditampilkan pada panel Broadcast
export const BROADCAST_MEMBER_LIST_LIMIT = 6;

// Sisi foto avatar yang disimpan, dalam piksel
export const AVATAR_OUTPUT_SIZE = 768;

// Sisi terpanjang kanvas penyunting foto, dalam piksel
export const MAX_WORKING_CANVAS_EDGE = 4096;

// Pembesaran terbesar penyunting avatar
export const AVATAR_MAX_ZOOM = 4;

// Foto profil terbesar, dalam byte
export const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;

// Kartu per halaman pada daftar anggota
export const MEMBERS_PAGE_SIZE = 6;

// Jumlah indikator yang ditampilkan sebagai kesenjangan pada ikhtisar domain
export const MONITORING_GAP_LIMIT = 5;

// Lama animasi hitung naik sebuah angka, dalam milidetik
export const COUNT_UP_DURATION_MS = 900;

// Lama catatan resmi disimpan sementara, dalam milidetik
export const OFFICIAL_RECORDS_CACHE_TTL_MS = 60_000;

// Selang antar permintaan status ekstraksi, dalam milidetik
export const RAG_EXTRACTION_POLL_MS = 5000;

// Lama pemberitahuan worker tampil, dalam milidetik
export const WORKER_NOTICE_VISIBLE_MS = 6000;

// Jeda yang mengosongkan huruf ketikan pada pilihan, dalam milidetik
export const TYPEAHEAD_RESET_MS = 600;

// Halaman terbesar yang dijawab server untuk sebuah daftar
export const MAX_PAGE_SIZE = 100;

// Unggahan dokumen terbesar, dalam byte
export const DOCUMENT_UPLOAD_LIMIT_BYTES = 50 * 1024 * 1024;
