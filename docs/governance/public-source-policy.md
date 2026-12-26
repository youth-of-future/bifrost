# Public-source policy

**Status:** current (REL-01.2). It applies to every commit on the public branches of `youth-of-future/bifrost`.

## Included (allowlist)

| Path | Why it is safe to publish |
|---|---|
| `app/` (without `node_modules/`, `dist/` and test results) | Own source code; tests and fixtures use the synthetic applicant only; visual baselines show synthetic data; `public/data/` is the catalogue already published on `main`; fonts are SIL OFL 1.1 with their licence files |
| `assets/brand/` | Original brand artwork, current and historical |
| `docs/README.md`, `docs/product/`, `docs/architecture/`, `docs/design/`, `docs/development/`, `docs/operations/`, `docs/governance/` | Written for publication; no personal details |
| `scripts/build_brand_assets.py`, `scripts/check_public_source.py` | Tools with no private values. The checker loads private terms at run time from local, ignored files |
| `README.md`, `CLAUDE.md`, `AGENTS.md`, `.gitignore`, `.gitattributes` | Entry points and repository configuration |

## Excluded

| Material | Where it lives locally | Reason |
|---|---|---|
| Applicant records, CVs, transcripts, certificates, letters, statements, application identifiers, identity documents, planner backups | `private/` | Confidential |
| Applicant-specific assessments and financial analysis | `private/`, `data/`, internal documents | Personal |
| Research originals and staging files | `research/` | Third-party quotations; some carry personal assessments; publication rights not cleared |
| Authoritative catalogue CSVs | `data/` | Include personal assessment fields and non-public links |
| Research pipeline, release scripts and their tests | `scripts/` (not allowlisted) | Embed applicant-specific privacy rules and run only on local data |
| Checkpoints, decisions, status, internal assessments | `docs/checkpoints/`, `docs/decisions/`, `docs/roadmap/`, `docs/internal/` | Internal; contain personal information |
| Review screenshots, design explorations, review packages, rollback archives | `archive/` | Bulk historical material; archives contain private copies |
| Generated outputs, release candidates | `outputs/`, `release/` | Regenerated; outputs include personal assessments |
| Third-party assistant skills | `.claude/` | Not approved for redistribution in this repository |
| Secrets, keys, environment files | nowhere (pattern-ignored) | Security |

## Checks before every commit

1. `.gitignore` admits only the allowlisted paths. Review `git status --short` and `git diff --cached --name-only`.
2. `python scripts/check_public_source.py --staged` checks the staged blobs, binaries included:
   - allowlist and forbidden paths, private-export and key file names, and a 5 MB size limit;
   - secrets and private keys, non-synthetic e-mail addresses, phone numbers and local absolute paths;
   - on the owner's machine, private terms and private numeric identifiers. Two numeric matches inside public URLs were reviewed as public facts and are excused under the same rule the release check uses.
3. The commit message and tag text contain no private information.

If any check fails, nothing is pushed.

## Rights

- Code, documentation and brand artwork: the owner's own work. No licence has been granted yet (all rights reserved).
- Catalogue data on `main` and in `app/public/data/`: published under the release publication-rights policy. Long or third-party quotations are removed, and each statement links to its official source.
- Fonts: SIL OFL 1.1, redistributed with their licences.
