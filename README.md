# BHT-Nexus web

Web interface of BHT-Nexus, the workspace of the Center of Excellence Biomedical & Healthcare Technology, Telkom University. Live at https://coe-bht-nexus.vercel.app. The interface defaults to Indonesian (`id` at `/nexus/...`) with an English mode (`en` at `/en/nexus/...`).

Login, sessions, permissions and data live in [`bht-nexus-server`](https://github.com/TelU-CoE-BHT-Command-Center-Internship/bht-nexus-server). This repository only calls its API and keeps no token in the browser (the session is an HTTP-only cookie from the server). Pages whose server service is not ready use preview data, listed in `docs/web/frontend/preview-data.md` of the `bht-nexus-docs` repository.

## Run

Needs Node 24 and, to sign in, a running `bht-nexus-server`. The web starts on http://localhost:3001, because the local server holds port 3000.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

To keep the packages out of this folder, run in Podman instead: `podman compose -f compose.dev.yaml up`. The command for the checks is in `compose.dev.yaml`.

## Checks

```bash
npm run check        # lint, types, tests and build
npm run check:leaks  # secrets in tracked files, needs Git
npm run audit:deps   # packages with a known weakness
npm run format       # repairs format and import order
```

`npm test` checks the page addresses, the rights of the system roles, equal words in both languages, the field rules of the forms and the colour contrast.

## Settings

Server addresses are set in `.env.local`, see `.env.example`. Limits, sizes and timings are in `configs/limits.ts`, server addresses in `configs/api.ts`; change values there, not in components.

| Variable                   | Use                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL` | API address called by the browser                                                         |
| `API_INTERNAL_BASE_URL`    | Optional, API address called by the Next.js server                                        |
| `API_PROXY_TARGET`         | Optional, forwards `/api/*` to that server so the session cookie stays on the web address |
| `NEXT_PUBLIC_LANDING_URL`  | Optional, address of the public landing page (default `https://coe-bht.vercel.app`)       |

## Folders

| Folder            | Holds                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/`        | One route tree, `[locale]/nexus/...`, for both languages; global styles and colour tokens                                                                    |
| `src/features/`   | One folder per screen feature: its parts, server adapter, types and logic (isolated; no cross-feature imports)                                               |
| `src/shared/`     | Shared cross-feature modules (`members`, `official-records`, `review-session`, `accounts`, `access-policy`, `cluster-scope`, `dashboard`, `content` helpers) |
| `src/components/` | Shared UI parts: `workspace/` (tables, forms, drawer, states) and `shell/` (header, sidebar)                                                                 |
| `src/i18n/`       | Locales, dictionary readers, text interpolation, and workspace route helpers (`nexus-routes.ts`)                                                             |
| `src/lib/`        | Server API client and session helpers                                                                                                                        |
| `data/`           | `assets/` (brand, icons, posters, stock images), `content/` (`{ id, en }` `.json` dictionaries), and root `.json` reference data                             |
| `configs/`        | Settings: limits, server addresses, landing page address, and `routes.ts` (page addresses in both languages)                                                 |
| `scripts/`        | The checks behind `npm test` and `npm run check:leaks`                                                                                                       |

Server data enters through small adapters (for example `src/shared/members/member-server.ts`), which translate API answers into the shape the components already use.

## Docs

Product scope, design guide and the data boundary are in the `bht_nexus-docs` repository, under `docs/web/`. The public landing page is a separate site (`bht_landing_page`); routes that used to serve it here redirect there.

## Publishing

`main` is the live site, https://coe-bht-nexus.vercel.app. Vercel builds a preview for each pull request, and it puts each merge into `main` live. The preview opens only for a person who is signed in to the Vercel account.

Vercel holds the web only. The backend, the database and the worker run on a server. The web reaches that server through two settings of the Vercel project `bht-nexus-web`:

- `NEXT_PUBLIC_API_BASE_URL=/api`
- `API_PROXY_TARGET`, the HTTPS address of the server without `/api`. The web is published again after a change of this value.

Without `API_PROXY_TARGET` the pages open, but nobody can sign in.

The `bht-nexus-deployment` repository also builds an image of the web from `Containerfile`, for a server that holds all parts.

To undo a bad version, open the project in Vercel and press **Instant Rollback** on the production deployment. Vercel then stops putting new merges live. Correct `main` with a new pull request, then promote its deployment in Vercel.

## Rules

The same rules hold in `bht-landing_page` and `bht-nexus-web`.

- Code, comments, commits, pull requests and documents are in English. Texts of the site are in Indonesian and English, in `data/`.
- One branch per change, named `feat/...`, `fix/...`, `chore/...` or `docs/...`, and one pull request to `main`. A direct push to `main` is refused.
- The title of a pull request follows [Conventional Commits](https://www.conventionalcommits.org), for example `fix(members): keep the filter after a reload`. The pull request is squashed, and its title becomes the commit on `main`.
- A pull request is merged when the job `quality` in `.github/workflows/ci.yml` has passed on a branch that contains the newest `main`. The job looks for secrets, then runs lint, types, tests and the build. On `main` it also fails on a package with a known weakness of level high or critical.
- Lint accepts no warning. An exception is a `biome-ignore` line with its reason.
- Package versions are exact, and a package or file without a user is removed.
- Passwords, tokens, personal data and `.env` files are never committed.
- `ci.yml`, `tsconfig.json`, `components.json`, `check-leaks.mjs` and the settings files of Git, npm, Node and the editor are equal in both repositories, except that the landing page also ignores its two generated files. A change to one is made in both.

The repository is public for review only; no reuse licence is set.
