"""Check that files about to enter the PUBLIC `source` branch meet the public-source policy (REL-01.2).

Policy: docs/governance/public-source-policy.md. The checks are:
  1. every path sits under an allowed prefix and under no forbidden one;
  2. no file is larger than 5 MB;
  3. no file name looks like a private export, backup, key or archive;
  4. the content (text and binary, read from the Git index with --staged) contains no secrets, private keys,
     non-synthetic e-mail addresses, phone numbers or local absolute paths;
  5. when the private configuration is present on this machine, the content contains none of the private terms and
     private numeric identifiers either. They are loaded at run time from git-ignored files and never printed.

Usage:
  python scripts/check_public_source.py            # every file Git would offer to commit (tracked + untracked, not ignored)
  python scripts/check_public_source.py --staged   # exactly the staged blobs
Exit code 1 if any check fails. Findings show the path and the rule, never the matched private value.
"""
from __future__ import annotations

import argparse
import hashlib
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAX_BYTES = 5 * 1024 * 1024

ALLOWED = ("app/", "assets/", "docs/README.md", "docs/architecture/", "docs/design/", "docs/development/",
           "docs/governance/", "docs/operations/", "docs/product/", "scripts/build_brand_assets.py",
           "scripts/check_public_source.py", ".gitignore", ".gitattributes", "README.md", "CLAUDE.md", "AGENTS.md")
FORBIDDEN = ("private/", "research/", "data/", "archive/", "outputs/", "release/", "docs/checkpoints/",
             "docs/decisions/", "docs/roadmap/", "docs/internal/", "app/dist/", "app/node_modules/", "app/e2e/.results/",
             ".claude/", "tmp/")
BAD_NAME = re.compile(r"(?:^|/)(?:application-planner-backup[^/]*|planner-backup[^/]*\.json|my-planner-dates-private\.ics|"
                      r"planner-[^/]*\.csv|\.env(?:\.[^/]*)?|[^/]*\.(?:key|pem|p12|pfx|zip|tar\.gz|tgz|7z))$", re.I)
SECRET = re.compile(rb"ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|"
                    rb"AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|"
                    rb"AIza[0-9A-Za-z_-]{35}")
EMAIL = re.compile(rb"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
EMAIL_OK = re.compile(rb"@(?:example\.(?:com|org|net|edu)|[\w.-]+\.local|users\.noreply\.github\.com)$", re.I)
PHONE = re.compile(rb"\+20\d{9,10}\b|(?<!\d)01[0125]\d{8}(?!\d)")
LOCAL_PATH = re.compile(rb"[A-Za-z]:[\\/]+(?:Users|Programming)\b|/Users/[a-z]|international-opportunities[\\/]")
TEXT_EXT = {".md", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".css", ".html", ".svg", ".txt", ".py", ".yml",
            ".yaml", ".webmanifest", ".gitignore", ".gitattributes"}
SYNTHETIC_DIGITS = ("app/e2e/fixtures/", "app/src/tests/")  # synthetic fixtures may hold made-up numbers


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], cwd=ROOT, check=True, capture_output=True).stdout


def candidate_paths(staged: bool) -> list[str]:
    if staged:
        out = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z")
    else:
        out = git("ls-files", "--cached", "--others", "--exclude-standard", "-z")
    return sorted({p for p in out.decode("utf-8").split("\0") if p})


def content(path: str, staged: bool) -> bytes:
    return git("show", f":{path}") if staged else (ROOT / path).read_bytes()


def private_inputs() -> tuple[list[re.Pattern], set[str], bool]:
    """Private terms and numeric identifiers, from git-ignored files on this machine only."""
    terms_file = ROOT / "private" / "applications" / "private-import" / "release-scan-terms.txt"
    terms: list[re.Pattern] = []
    if terms_file.is_file():
        for line in terms_file.read_text(encoding="utf-8").splitlines():
            t = line.strip()
            if t and not t.startswith("#"):
                terms.append(re.compile(rb"(?<![A-Za-z])" + re.escape(t.encode("utf-8")) + rb"(?![A-Za-z])", re.I))
    numbers: set[str] = set()
    apps = ROOT / "private" / "applications"
    if apps.is_dir():
        for f in sorted(apps.rglob("*")):
            if f.suffix not in (".md", ".json") or not f.is_file() or f.name.startswith("application-planner-backup"):
                continue  # private planner backups are never opened
            numbers.update(re.findall(r"(?<!\d)(\d{8}|\d{10,16})(?!\d)", f.read_text(encoding="utf-8", errors="ignore")))
    return terms, numbers, bool(terms_file.is_file() and apps.is_dir())


def reviewed_matches() -> set[tuple[str, str]]:
    """(sha256 of the number, published file) pairs reviewed as public facts (D-155). Git-ignored record. As in the
    release check, a reviewed number is excused only where every occurrence lies inside an https URL."""
    import json
    f = ROOT / "private" / "release-review" / "reviewed-numeric-matches.json"
    if not f.is_file():
        return set()
    return {(m["sha256"], m["file"]) for m in json.loads(f.read_text(encoding="utf-8"))["matches"]}


def only_in_urls(number: bytes, data: bytes) -> bool:
    spans = [m.span() for m in re.finditer(rb"https://[^\s\"'<>]+", data)]
    occ = [m.start() for m in re.finditer(rb"(?<!\d)" + re.escape(number) + rb"(?!\d)", data)]
    return bool(occ) and all(any(a <= i < b for a, b in spans) for i in occ)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--staged", action="store_true", help="check the staged blobs instead of the working tree")
    a = ap.parse_args()
    paths = candidate_paths(a.staged)
    terms, numbers, have_private = private_inputs()
    reviewed = reviewed_matches()
    problems: list[str] = []
    total = 0
    for p in paths:
        if not p.startswith(ALLOWED) or p.startswith(FORBIDDEN):
            problems.append(f"{p}: outside the public allowlist")
            continue
        if BAD_NAME.search(p):
            problems.append(f"{p}: file name of a private export, key or archive")
        data = content(p, a.staged)
        total += len(data)
        if len(data) > MAX_BYTES:
            problems.append(f"{p}: larger than 5 MB")
        if SECRET.search(data):
            problems.append(f"{p}: secret or private key pattern")
        if any(not EMAIL_OK.search(m.group(0)) for m in EMAIL.finditer(data)):
            problems.append(f"{p}: non-synthetic e-mail address")
        if PHONE.search(data):
            problems.append(f"{p}: phone number pattern")
        if LOCAL_PATH.search(data):
            problems.append(f"{p}: local absolute path")
        hits = sum(1 for rx in terms if rx.search(data))
        if hits:
            problems.append(f"{p}: {hits} private term(s)")
        if numbers and not p.startswith(SYNTHETIC_DIGITS):
            found = set(re.findall(rb"(?<![\d])(\d{8}|\d{10,16})(?![\d])", data))
            # a digit run inside a hex hash (e.g. a sha256 or a font table) is not an identifier
            published = p[len("app/public/"):] if p.startswith("app/public/") else p
            n = sum(1 for d in found if d.decode() in numbers
                    and not re.search(rb"[0-9a-f]" + d + rb"|" + d + rb"[0-9a-f]", data)
                    and not ((hashlib.sha256(d).hexdigest(), published) in reviewed and only_in_urls(d, data)))
            if n:
                problems.append(f"{p}: {n} private identifier(s)")
    print(f"{'staged' if a.staged else 'candidate'} files: {len(paths)}, {total / 1e6:.1f} MB; "
          f"private term and identifier checks: {'on' if have_private else 'OFF (private configuration not on this machine)'}")
    for line in problems:
        print("  FAIL", line)
    print("public-source check:", "FAILED" if problems else "passed")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
