# Repository governance

**Status:** current (REL-01.2, 26 December 2026; replaces the REL-01.1 version, which assumed a separate private repository).

## One public repository, two branches

The GitHub repository `youth-of-future/bifrost` is public.

| Branch | Purpose | Rules |
|---|---|---|
| `main` | Production build served by GitHub Pages | Contains only the contents of a verified release candidate. Changed only by the [release procedure](../operations/release-and-rollback.md), with the owner's approval |
| `source` | Public-safe development source | Contains only paths the `.gitignore` allowlist admits, after `scripts/check_public_source.py --staged` passes. No force-push |

The two branches have unrelated histories. `source` is not private storage: anything committed there is published.

## The local project

The owner's local project is the authoritative, complete project. It contains everything in `source` plus:

| Folder | Contents | Class |
|---|---|---|
| `data/` | Authoritative catalogue CSVs and integration ledgers | Internal: includes personal assessment fields |
| `research/` | Research originals (byte-identical, hash-checked), staging files, integration registers, research backlog | Internal; third-party quotations; some originals carry personal assessments |
| `private/` | Applicant documents and records, private research deliverables, private documents, reviewed-match records, private configuration | Confidential |
| `archive/` | Review screenshots, design explorations, phase evidence, review packages and rollback archives | Local archive |
| `outputs/`, `release/` | Generated outputs and release candidates | Generated |
| `docs/checkpoints/`, `docs/decisions/`, `docs/roadmap/`, `docs/internal/` | Phase records, decision register, status and internal assessments | Internal |
| `scripts/` (all but the public tools) | Research pipeline, release scripts and their tests, which embed applicant-specific privacy rules | Internal |

None of these is committed. `.gitignore` ignores everything by default and re-admits only the public paths.

## Confidentiality classes

1. **Public release:** the build on `main`, and `app/public/data/`.
2. **Public source:** app code, tests, synthetic fixtures, approved visual baselines, brand assets, public documentation and public tools.
3. **Internal documents:** checkpoints, decisions, status, the internal privacy assessment, the research backlog.
4. **Confidential applicant information:** originals, application records and identifiers, academic records, letters, statements, planner backups and private research deliverables.
5. **Credentials and security:** keys, tokens, `.env` files, machine-local settings.
6. **Generated or temporary:** outputs, builds, caches, logs, test results.
7. **Third-party or licensed:** research originals quoting official sources, vendored fonts (published with their licences), third-party assistant skills (kept local).

Only classes 1 and 2 are published.

## Rules

- A new top-level folder stays ignored unless it is added to the allowlist and classified here.
- Large historical material (screenshots, design explorations, archives) stays local. Only the active visual baselines are published.
- Rollback archives are kept locally and are never uploaded.
- Historical documents are kept and not rewritten. Superseded documents get a dated notice.
