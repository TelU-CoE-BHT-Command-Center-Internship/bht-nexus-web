# BHT-Nexus web

Web interface of BHT-Nexus, the workspace of the Center of Excellence Biomedical & Healthcare Technology, Telkom University. Live at https://coe-bht-nexus.vercel.app. The interface defaults to Indonesian (`id` at `/nexus/...`) with an English mode (`en` at `/en/nexus/...`).

Login, sessions, permissions and data live in [`bht-nexus-server`](https://github.com/TelU-CoE-BHT-Command-Center-Internship/bht-nexus-server). This repository only calls its API and keeps no token in the browser (the session is an HTTP-only cookie from the server). Pages whose server service is not ready use preview data, listed in `docs/preview-data.md`.

## Run

Needs Node 24 and, to sign in, a running `bht-nexus-server`.

```bash
npm ci
cp .env.example .env.local
npm run dev -- --port 3001
```

Port 3001 because the local server usually holds 3000. Run the backend separately via `bht_nexus-backend` or `bht_nexus-deployment`.

To keep the packages out of this folder, run in Podman instead: `podman compose -f compose.dev.yaml up` starts the web on port 3001, and the checks command is in `compose.dev.yaml`. `node_modules` and `.next` then live in Podman volumes.

Before a change is proposed:

```bash
npm run check
npm run audit:deps
```

`npm run check` validates the GitHub config, the route table, colour contrast, leaked secrets, lint, types and the production build.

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
| `scripts/`        | Quality checks, including `check-routes.mjs`, `check-roles.mjs`, and `check-i18n.mjs`                                                                        |

Server data enters through small adapters (for example `src/shared/members/member-server.ts`), which translate API answers into the shape the components already use.

## Docs

Product scope, design guide and the data boundary are in the `bht_nexus-docs` repository, under `docs/web/`. The public landing page is a separate site (`bht_landing_page`); routes that used to serve it here redirect there.

## Deploy

`main` deploys manually via the Vercel CLI (`vercel deploy --prod`) under `liamours-projects`. GitHub Actions auto-deploy was removed on 2026-12-05.

## Rules

Work goes through a branch and a pull request, except maintenance by the administrator. Never commit passwords, tokens, personal data or `.env` files; `npm run hooks:install` adds a pre-commit check for leaks. The repository is public for review only; no reuse licence is set.
