# Bifrost

**Bifrost** ("Bridge to your future") is a static web app for planning postgraduate study abroad. It combines a researched catalogue of master's programmes, scholarships, deadlines and country information with a personal application planner. The planner stores its data only in the visitor's own browser.

| | |
|---|---|
| Live site | https://youth-of-future.github.io/bifrost/ |
| Release | 1.0.0, catalogue snapshot 2026-12-25 |
| Repository | https://github.com/youth-of-future/bifrost (public) |
| Status | MVP published; repository organised and public source established at REL-01.2 |

The catalogue is a research snapshot, not an official source. Confirm every deadline, fee and requirement on the official page before acting on it.

## Branches

| Branch | Holds | Changed by |
|---|---|---|
| `main` | Only the verified production build: the contents of a release candidate, served by GitHub Pages | The release procedure, after the owner approves each release |
| `source` | Reviewed, public-safe development source: the app, its tests, brand assets, public documentation and public tools | Reviewed commits that pass `scripts/check_public_source.py --staged` |

Both branches are public. The complete project, including the research catalogue, research originals and private records, is kept locally by the owner and is never pushed. See [docs/governance/public-source-policy.md](docs/governance/public-source-policy.md).

## Directory layout

```text
app/                  the Bifrost web app (React 19, react-router 7 HashRouter, TypeScript, Vite)
  src/                pages, components, planner (IndexedDB), data access, styles, unit tests
  public/             runtime files: icons, manifest, theme script, data/ (published catalogue and research partitions)
  e2e/                Playwright specs, synthetic fixtures, approved visual baselines, local server, production check
assets/brand/         brand source assets (logo set, icons, social card) and history/ (earlier brands)
docs/                 public documentation (index: docs/README.md)
scripts/              public tools: brand asset builder, public-source checker
```

These folders exist only in the owner's local project and are excluded from Git: `data/` (authoritative catalogue), `research/` (research originals and integration registers), `private/` (applicant material and private configuration), `archive/` (review screenshots, design explorations, rollback archives), `outputs/` and `release/` (generated), plus internal documents under `docs/`.

## Develop the app

Requires Node.js with npm.

```text
cd app
npm ci                 install exactly what package-lock.json records
npm run dev            development server
npm test               unit and component tests (vitest)
npx tsc -b             type check
npm run lint           oxlint
npm run build          production build in app/dist/
npm run e2e            build, then Playwright: smoke, flows, accessibility, features, visual and performance
```

The app runs entirely on the published catalogue in `app/public/data/`. Tests, screenshots and demonstrations use the synthetic applicant "Alex Example" (`app/e2e/fixtures/`).

A public checkout cannot regenerate the catalogue. The research pipeline needs the local catalogue and research originals, which are not published. Details: [docs/development/development.md](docs/development/development.md).

## Documentation

| Topic | Document |
|---|---|
| What the product does | [docs/product/overview.md](docs/product/overview.md) |
| Architecture | [docs/architecture/overview.md](docs/architecture/overview.md) |
| Development, tests and the data pipeline | [docs/development/development.md](docs/development/development.md) |
| Release and rollback | [docs/operations/release-and-rollback.md](docs/operations/release-and-rollback.md) |
| Repository governance, privacy boundaries | [docs/governance/repository-governance.md](docs/governance/repository-governance.md) |
| What may be published | [docs/governance/public-source-policy.md](docs/governance/public-source-policy.md) |
| Design system and brand | [docs/design/design-system.md](docs/design/design-system.md), [docs/design/brand-guidelines.md](docs/design/brand-guidelines.md) |
| AI assistants | [CLAUDE.md](CLAUDE.md), [AGENTS.md](AGENTS.md) |

## Current milestone and outstanding work

Completed: the MVP (release 1.0.0, published), and REL-01.1/REL-01.2 (repository organisation and the public `source` branch).

Outstanding:
- AP-09.2, deferred catalogue work: deadline deduplication audit, correction precedence, formal publication-rights review, GPA-threshold modelling, sports-relevance restoration, final artefact verification.
- AP-10, the owner moving an existing planner to the public address (not started).
- DOT-11, further research (deferred).
- Formal trademark search for the name before any promoted use.

## Privacy

There are no accounts, no backend, no analytics and no third-party requests; fonts are self-hosted. Planner data stays in the visitor's browser (IndexedDB, unencrypted) until the visitor exports a backup file. Clearing site data removes it. An unlisted URL is not access control.

## Licence

No licence has been granted yet. All rights reserved by the owner until one is added. Vendored fonts keep their own licences (SIL OFL 1.1; see `app/src/assets/fonts/`).
