# Release and rollback

A release copies a verified build to the `main` branch, and GitHub Pages serves it at https://youth-of-future.github.io/bifrost/. Releases are made only from the owner's local project, because the release checks scan private inputs for leaks. Each release needs the owner's explicit approval.

## Release

1. **Version.** Raise `version` in `app/package.json` (semantic versioning; 1.0.0 was the first release).
2. **Catalogue (if it changed).** In the local project, run `python scripts/sync_frontend_data.py --date <snapshot> --frontend`. All gates must pass.
3. **Checks.** Run `npm test`, `npx tsc -b`, `npm run lint` and `npm run e2e` in `app/`, plus the local pipeline tests.
4. **Release candidate.** Run `npm run build`, then `python scripts/prepare_release.py`. It writes `release/site/` and `release/MANIFEST.json` (one sha256 per file) after the allowlist, path, privacy and leak checks. It must report 0 problems.
5. **Publish.** In a separate working copy of `main`, outside the project folder:
   - replace its contents with the contents of `release/site/`;
   - verify every file against the manifest;
   - commit with a no-reply identity, with line-ending conversion disabled;
   - push `main`.

   Never copy anything else into `main`. Never force-push.
6. **Verify.** Run `node app/e2e/prod-check.mjs https://youth-of-future.github.io/bifrost/ <result.json>`, and compare the live files with the manifest.
7. **Source.** Commit the matching source to the `source` branch after `scripts/check_public_source.py --staged` passes. Optionally tag it `source-v<version>`.

## Rollback

- **Site:** `git revert <release commit>` on `main` and push. Pages serves the previous build within minutes. Rewrite history only if a leak must be removed, and only with the owner's approval.
- **Source:** revert on `source`. Never force-push.
- **Local project:** the owner keeps dated rollback archives of the whole local project, outside Git.

## Constraints

- GitHub Pages serves from `main` `/` with HTTPS enforced. The origin `youth-of-future.github.io` is shared by every Pages site of the organisation, so never enable Pages on another repository there: sites on the same origin share browser storage.
- Visitors' planner data is tied to the address. Changing the address or path starts an empty planner, and restoring a backup moves the data.
