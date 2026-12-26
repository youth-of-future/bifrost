# Architecture overview

Bifrost is a static single-page app with no backend. GitHub Pages serves the built files. Everything personal is stored in the visitor's browser.

```text
local research pipeline (not public)                public repository
  data/*.csv  ->  validate  ->  build outputs  ->  publication gates  ->  app/public/data/  ->  vite build  ->  release candidate  ->  main (Pages)
```

## App (`app/`)

| Concern | Choice |
|---|---|
| Framework | React 19, TypeScript, Vite with `base: './'`, so the build works from any sub-path |
| Routing | react-router 7 with `HashRouter`. Routes survive refreshes on static hosting |
| Catalogue | `public/data/explorer-data.json` (programmes, scholarships, countries, deadlines, claims, sources), loaded once. Research partitions under `public/data/research/` load lazily per profile |
| Personal data | IndexedDB through `idb`, in `src/planner/`. Stores cover profile, applications, tasks, documents, referees, courses, expenses and history. Versioned schemas with migrations; validated JSON backup and restore (replace or merge, rejected in full when invalid); CSV export; reset with confirmation |
| Optional private overlay | A visitor may load a local overlay file in the browser for their own assessments. It is never bundled or fetched |
| Styling | Plain CSS with design tokens (`src/styles/`); two themes; self-hosted Cormorant Garamond and Hanken Grotesk (SIL OFL 1.1) |
| Security | Content-Security-Policy and `noindex` meta tags; no third-party requests; external links are checked before rendering (`src/data/safeUrl.ts`) |
| Version | Read from `package.json` at build time and shown on the About page |

Information architecture: Workspace, Discover, Decide, Apply and Settings. Phones get five group tabs plus a sub-navigation.

## Tests

- **Unit and component tests:** vitest with Testing Library, about 420 tests next to the code.
- **Browser tests:** Playwright on desktop, tablet and mobile against the production build served on a sub-path. The suites are smoke, flows, accessibility (axe), features, visual baselines and performance. Every browser test blocks and counts requests outside the local origin.
- **Production check:** `e2e/prod-check.mjs` checks a deployed address in fresh browser contexts.

## Data contract

The app reads the catalogue as published and never infers missing values. Deadline times come only from the generated feed, together with a zone note when a conversion is ambiguous. Record ids, routes, storage keys and the backup format are stable across releases.
