# Development

## Setup

Node.js with npm for the app. Python 3.10+ only for the owner's local pipeline and for `scripts/check_public_source.py`.

```text
git clone --branch source https://github.com/youth-of-future/bifrost.git
cd bifrost/app
npm ci
npm run dev
```

## App checks

```text
npm test               vitest (unit and component)
npx tsc -b             type check
npm run lint           oxlint
npm run build          production build in app/dist/
npm run e2e            build, then all Playwright projects (desktop, tablet, mobile)
npm run e2e:only       Playwright against an existing build
npm run e2e:update     regenerate visual baselines after an intended change; review every changed image
```

Use only the synthetic fixtures in `app/e2e/fixtures/` and `app/src/tests/`. Never use real planner data or a real backup.

## Data pipeline (owner's local project)

The published catalogue in `app/public/data/` is generated. The pipeline runs only in the owner's local project, because its inputs are not published: the authoritative catalogue (`data/`), the research originals (`research/`) and the private configuration (`private/`).

```text
python scripts/validate_inventory.py                       integrity, provenance and privacy checks
python scripts/build_outputs.py --date <snapshot>           outputs/ (workbook, report, explorer JSON, research partitions)
python scripts/sync_frontend_data.py --date <snapshot> --frontend
                                                            privacy gate, public wording pass, publication gate,
                                                            copy to app/public/data/, then npm test and build
python scripts/verify_research_inputs.py                   research originals against the recorded sha256 manifest
python -m pytest scripts/                                   pipeline and release regression tests
```

**Limitation of a public checkout.** It cannot regenerate the catalogue or run the pipeline tests. App development, unit tests, browser tests and builds all work against the committed `app/public/data/`. Catalogue changes come from the owner through the pipeline and its publication gates.

## Before committing to `source`

```text
python scripts/check_public_source.py --staged
```

It checks the staged paths against the allowlist, and the staged content for secrets, contact details, local paths and, on the owner's machine, private terms and identifiers. See [the public-source policy](../governance/public-source-policy.md).

## Brand assets

`python scripts/build_brand_assets.py` regenerates `assets/brand/` and the icons in `app/public/` from the brand geometry and the vendored fonts. It needs `fontTools` and Playwright for the raster set.
