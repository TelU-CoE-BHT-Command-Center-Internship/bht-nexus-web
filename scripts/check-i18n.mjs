// Checks the two languages: equal keys in every data/content/*.json, and no Indonesian word,
// fixed-language marker or inline language branch in the features that already read their words
// from data. Run: npm run check:i18n
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const problems = [];

const keysOf = (value, path = "") =>
  value && typeof value === "object"
    ? Object.entries(value).flatMap(([key, child]) =>
        keysOf(child, `${path}.${key}`),
      )
    : [path];

for (const file of readdirSync("data/content").filter((f) =>
  f.endsWith(".json"),
)) {
  const { id, en } = JSON.parse(
    readFileSync(join("data/content", file), "utf8"),
  );
  const inEn = new Set(keysOf(en));
  const inId = new Set(keysOf(id));
  for (const key of inId)
    if (!inEn.has(key)) problems.push(`${file}: "en" lacks ${key}`);
  for (const key of inEn)
    if (!inId.has(key)) problems.push(`${file}: "id" lacks ${key}`);
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });

// Modules with a words getter (`*-text.ts`) in features or shared modules are converted.
const convertedDirs = ["src/features", "src/shared"].flatMap((root) =>
  readdirSync(root).flatMap((name) => {
    const dir = join(root, name);
    return readdirSync(dir).some((f) => f.endsWith("-text.ts")) ? [dir] : [];
  }),
);
const marker = /locale="id"|\bisId\b|\(\s*"id"\s*[,)]/;
const indonesian =
  /"[^"\n]*\b(dan|yang|untuk|tidak|belum|akan|dari|pada|atau|dengan|sudah|Memuat|Kembali|Nomor|Dana|Tanggal|Nama|Jenis|Judul|Pihak|Kegiatan|Rekam|Sumber|Bukti|Masyarakat|Mitra|Lihat|Buka|Tutup|Cari|Pilih|Simpan|Batal|Hapus|Ubah|Tambah|Semua|Halaman|Daftar|Periode|Tahun|Lengkap)\b[^"\n]*"/;

for (const dir of [...convertedDirs, "src/components"]) {
  for (const file of walk(dir).filter((f) => /\.tsx?$/.test(f))) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, index) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
        if (marker.test(line))
          problems.push(`${file}:${index + 1}: fixed-language marker`);
        else if (dir !== "src/components" && indonesian.test(line))
          problems.push(`${file}:${index + 1}: Indonesian word in code`);
      });
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `i18n ok: ${convertedDirs.length} converted directories, word files have equal keys`,
);
