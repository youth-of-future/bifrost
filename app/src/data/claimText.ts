// Presentation-only structuring of a source statement (AP-07/08 brief section 6). The words are never changed: a
// statement is only cut at boundaries it already has ("Label: value" segments, or semicolon-separated clauses), and
// the original wording stays one click away. Internal research-batch prefixes ("DOT-05: ") are moved to the
// statement's provenance instead of its body. Anything that does not split cleanly stays as written.

export interface StructuredClaim {
  /** Research batch that produced the statement (e.g. "DOT-05"), moved out of the body. */
  batch: string | null;
  /** A qualifier that came with the batch prefix, kept verbatim (e.g. "planning figures (original currency, dated estimates)"). */
  qualifier: string | null;
  /** The statement without the batch prefix - otherwise exactly as captured. */
  body: string;
  form: "plain" | "labelled" | "list";
  labelled: { label: string; value: string }[];
  items: string[];
}

const BATCH_RE = /^(DOT-0[1-9])(?:\s+([a-z][^:]{0,80}?))?:\s+/;
// A label starts a segment at the start of the text or after ". " / "; ", begins with a capital letter, and is short.
const LABEL_RE = /(^|[.;]\s+)([A-Z][A-Za-z0-9 /&'()-]{1,38}?):\s+/g;

function quotesBalanced(s: string): boolean {
  const straight = (s.match(/'/g) ?? []).length - (s.match(/\w'\w/g) ?? []).length; // ignore apostrophes in words
  const curlyOpen = (s.match(/[“‘]/g) ?? []).length;
  const curlyClose = (s.match(/[”’]/g) ?? []).length - (s.match(/\w’\w/g) ?? []).length;
  const dq = (s.match(/"/g) ?? []).length;
  const parens = (s.match(/\(/g) ?? []).length === (s.match(/\)/g) ?? []).length;
  return straight % 2 === 0 && curlyOpen === curlyClose && dq % 2 === 0 && parens;
}

export function structureClaim(text: string): StructuredClaim {
  const out: StructuredClaim = { batch: null, qualifier: null, body: text, form: "plain", labelled: [], items: [] };
  const b = BATCH_RE.exec(text);
  if (b) {
    out.batch = b[1];
    out.qualifier = b[2]?.trim() || null;
    out.body = text.slice(b[0].length);
  }
  const body = out.body;

  // "Label: value. Label: value" - at least two labels, the first at the very start.
  const matches = [...body.matchAll(LABEL_RE)];
  if (matches.length >= 2 && matches[0].index === 0) {
    const segs: { label: string; value: string }[] = [];
    let ok = true;
    matches.forEach((m, i) => {
      const valueStart = m.index! + m[0].length;
      const next = matches[i + 1];
      // A later label always follows ". " or "; "; that punctuation stays with the value it ends, so the words read
      // exactly as captured.
      const value = (next ? body.slice(valueStart, next.index! + 1) : body.slice(valueStart)).trim();
      if (!value || !quotesBalanced(value)) ok = false;
      segs.push({ label: m[2].trim(), value });
    });
    if (ok) {
      // "Research finding (DOT-04): ..." - the batch id in a label is provenance, not part of the label.
      for (const seg of segs) {
        const m = /\s*\((DOT-0[1-9])\)\s*$/.exec(seg.label);
        if (m) {
          seg.label = seg.label.slice(0, m.index);
          out.batch ??= m[1];
        }
      }
      return { ...out, form: "labelled", labelled: segs };
    }
  }

  // Long statements with three or more semicolon clauses become a list of those clauses, verbatim.
  if (body.length > 180) {
    const parts = body.split(/;\s+/);
    if (parts.length >= 3 && parts.every((p) => p.trim().length >= 8 && quotesBalanced(p))) return { ...out, form: "list", items: parts.map((p) => p.trim()) };
  }
  return out;
}

/** The research batch a statement came from, shown with its provenance rather than inside its text. */
export function claimBatch(text: string): string | null {
  return structureClaim(text).batch;
}
