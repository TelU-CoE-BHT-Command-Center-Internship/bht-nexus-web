import { spawn } from "node:child_process";
import { appendFile } from "node:fs/promises";

/**
 * Checks dependencies against the npm advisory database. `npm audit` uses one exit code for both
 * vulnerabilities and an unreachable service, so they are told apart here: `high` or `critical`
 * findings fail the check, an unreachable service is a prominent warning and never passes silently.
 */

const LEVELS = ["info", "low", "moderate", "high", "critical"];
const THRESHOLD = "high";
const ATTEMPTS = 3;
const BACKOFF_MS = [0, 10_000, 20_000];

/**
 * Time limit of one attempt. Without it, three attempts could exceed the time budget of the job.
 * `--fetch-timeout` makes npm stop first; killing the process is the safeguard if npm hangs anyway.
 */
const ATTEMPT_TIMEOUT_MS = 45_000;
const FETCH_TIMEOUT_MS = 20_000;

function runAudit() {
  return new Promise((resolve) => {
    const child = spawn(
      "npm",
      [
        "audit",
        "--json",
        `--fetch-timeout=${FETCH_TIMEOUT_MS}`,
        "--fetch-retries=1",
      ],
      {
        shell: process.platform === "win32",
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    let stdout = "";
    let stderr = "";
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({
        code: null,
        stderr: `tidak selesai dalam ${ATTEMPT_TIMEOUT_MS / 1000} detik`,
        stdout: "",
      });
    }, ATTEMPT_TIMEOUT_MS);

    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      finish({ code: null, stderr: error.message, stdout: "" });
    });
    child.on("close", (code) => finish({ code, stderr, stdout }));
  });
}

/**
 * Vulnerabilities at the threshold level or above. `null` means the report could not be read, which
 * counts as an unreachable service, not as a clean result.
 */
function countAtOrAboveThreshold(stdout) {
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    return null;
  }

  if (report.error) return null;

  const counts = report.metadata?.vulnerabilities;
  if (!counts) return null;

  const from = LEVELS.indexOf(THRESHOLD);
  return LEVELS.slice(from).reduce(
    (total, level) => total + (counts[level] ?? 0),
    0,
  );
}

async function announce(message) {
  process.stdout.write(`${message}\n`);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) await appendFile(summary, `${message}\n`);
}

const failures = [];

for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
  const wait = BACKOFF_MS[attempt - 1] ?? 0;
  if (wait > 0) {
    process.stdout.write(
      `Percobaan ${attempt} dari ${ATTEMPTS} setelah menunggu ${wait / 1000} detik.\n`,
    );
    await new Promise((resolve) => setTimeout(resolve, wait));
  }

  const { stderr, stdout } = await runAudit();
  const found = countAtOrAboveThreshold(stdout);

  if (found === null) {
    const reason = (stderr || "laporan audit tidak dapat dibaca")
      .trim()
      .split("\n")
      .filter(Boolean)
      .at(-1);
    failures.push(`percobaan ${attempt}: ${reason}`);
    continue;
  }

  if (found > 0) {
    process.stdout.write(
      `Ditemukan ${found} kerentanan tingkat ${THRESHOLD} atau lebih tinggi.\n` +
        "Jalankan `npm audit` untuk melihat rinciannya.\n",
    );
    process.exit(1);
  }

  process.stdout.write(
    `Tidak ada kerentanan tingkat ${THRESHOLD} atau lebih tinggi.\n`,
  );
  process.exit(0);
}

await announce(
  "> [!WARNING]\n" +
    `> Layanan penasihat keamanan npm tidak dapat dihubungi setelah ${ATTEMPTS} percobaan, ` +
    "sehingga kerentanan dependency belum diperiksa pada run ini.\n" +
    ">\n" +
    `${failures.map((line) => `> - ${line}`).join("\n")}\n` +
    ">\n" +
    "> Isi `package-lock.json` tidak berubah karenanya. Jalankan ulang run ini " +
    "setelah layanan npm pulih, atau jalankan `npm audit --audit-level=high` " +
    "secara lokal untuk memeriksanya sekarang.",
);
