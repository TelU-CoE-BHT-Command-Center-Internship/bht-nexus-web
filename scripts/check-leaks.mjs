// Refuses secrets, .env files and assistant files in the tracked files. The repository is public, so
// it prints the place of a secret and never the secret. Run: npm run check:leaks
import { spawnSync } from "node:child_process";

const blockedFile =
  /(^|\/)(\.env(?!\.example$)[^/]*|AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.(claude|codex|cursor|opencode)\/.*|[^/]*\.(pem|p12|pfx))$/;

const secrets = {
  "private key": "-----BEGIN [A-Z ]*PRIVATE KEY-----",
  "database address with password":
    "(postgres(ql)?|mysql|redis|mongodb([+]srv)?)://[^:/[:space:]]*:[^@/[:space:]]+@",
  "AWS access key": "AKIA[0-9A-Z]{16}",
  "GitHub token": "gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}",
  "Google API key": "AIza[0-9A-Za-z_-]{35}",
  "key or password":
    "(api|secret|access)[-_]?key[\"']?[[:space:]]*[:=][[:space:]]*[\"'][A-Za-z0-9_-]{16,}[\"']",
};

// git grep ends with 1 when it finds nothing; anything above 1 is a real error.
function git(...args) {
  const { error, status, stderr, stdout } = spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (error || status > 1) throw error ?? new Error(stderr);
  return stdout.split("\n").filter(Boolean);
}

const problems = git("ls-files")
  .filter((file) => blockedFile.test(file))
  .map((file) => `file not allowed: ${file}`);

for (const [name, pattern] of Object.entries(secrets))
  for (const match of git("grep", "--cached", "-nIiE", "-e", pattern))
    problems.push(`${name}: ${match.split(":", 2).join(":")}`);

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("no secrets, .env files or assistant files");
