// AP-07.1 (brief §8A D): presentation-only sections for a DOT-05 English statement. The statement is cut only at the
// boundaries it already has (sentence ends, semicolons, commas outside brackets), each piece is filed by a reviewed
// keyword rule, and neighbouring pieces in the same section are rejoined from the original text, so every word reads
// exactly as captured. Nothing is inferred: no test becomes mandatory, no deadline is derived, no score is parsed.
// Statements that do not fall into at least two sections stay as written.

export type EnglishSectionKey = "tests" | "alternatives" | "timing" | "otherTests" | "restrictions" | "other";

export const ENGLISH_SECTION_ORDER: EnglishSectionKey[] = ["tests", "alternatives", "timing", "otherTests", "restrictions", "other"];

export const ENGLISH_SECTION_LABEL: Record<EnglishSectionKey, string> = {
  tests: "Accepted tests and scores",
  alternatives: "Alternatives and medium of instruction (MOI)",
  timing: "Timing and rounds",
  otherTests: "Other tests and requirements (including GRE)",
  restrictions: "Restrictions and unresolved points",
  other: "Other recorded wording",
};

// Reviewed rules, checked in this order; the first match files the piece.
const RULES: [EnglishSectionKey, RegExp][] = [
  ["otherTests", /\bGRE\b|\bGMAT\b|\binterview\b|\bItalian\b|\bGerman\b|\bFrench\b|\bDutch\b/i],
  ["alternatives", /\bMOI\b|medium of instruction|English instruction|English-taught|instruction language|(?:previous|prior|completed) degree|exempt|waiver|Lisbon Convention/i],
  [
    "timing",
    /\bby (?:enrolment|application|[A-Z][a-z]{2}\s?\d)|deadline|results? (?:may|can) follow|can follow|deferred|before (?:deadline|exam)|\bASAP\b|\bdue\b|offer condition|booking receipt|taken by|later cutoff|initial application|\bgrace\b|late docs|institutional process|scholarship|nomination|\bround/i,
  ],
  ["restrictions", /not established|unresolved|not verified|\bverif|reconfirm|\bunless\b|no confirmed|may require|discretionary|not recogni[sz]e|\bOSR\b|MyBest/i],
  ["tests", /IELTS|TOEFL|\bPTE\b|\bCAE\b|\bC1\b|\bB2\b|Cambridge|TOEIC|Duolingo|CEFR|certificate|\btest\b/i],
];

interface Piece {
  start: number;
  end: number;
  /** "comma" pieces were split at a comma; "strong" at a sentence end or semicolon. */
  level: "comma" | "strong";
  section: EnglishSectionKey | null;
}

function classify(text: string): EnglishSectionKey | null {
  for (const [key, re] of RULES) if (re.test(text)) return key;
  return null;
}

function splitPieces(body: string): Piece[] {
  const pieces: Piece[] = [];
  let depth = 0;
  let start = 0;
  let level: Piece["level"] = "strong";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth > 0 || body[i + 1] !== " ") continue;
    const sentence = ch === "." && /[A-Z]/.test(body[i + 2] ?? "");
    if (ch === ";" || ch === "," || sentence) {
      pieces.push({ start, end: i + 1, level, section: null });
      level = ch === "," ? "comma" : "strong";
      start = i + 2;
    }
  }
  pieces.push({ start, end: body.length, level, section: null });
  return pieces.filter((p) => body.slice(p.start, p.end).trim().length > 0);
}

export interface EnglishSection {
  key: EnglishSectionKey;
  label: string;
  /** Verbatim stretches of the original statement. */
  items: string[];
}

/** Sections for a statement body (batch prefix already removed), or null when it does not split unambiguously. */
export function englishSections(body: string): EnglishSection[] | null {
  const pieces = splitPieces(body);
  if (pieces.length < 2) return null;
  for (const p of pieces) p.section = classify(body.slice(p.start, p.end));
  // An unclassified piece split at a comma continues the piece before it; elsewhere it is "other recorded wording".
  pieces.forEach((p, i) => {
    if (!p.section) p.section = p.level === "comma" && i > 0 ? pieces[i - 1].section : "other";
  });
  // Rejoin neighbouring pieces of the same section from the original text.
  const runs: { key: EnglishSectionKey; start: number; end: number }[] = [];
  for (const p of pieces) {
    const last = runs[runs.length - 1];
    if (last && last.key === p.section) last.end = p.end;
    else runs.push({ key: p.section!, start: p.start, end: p.end });
  }
  const byKey = new Map<EnglishSectionKey, string[]>();
  for (const r of runs) {
    const item = body
      .slice(r.start, r.end)
      .trim()
      .replace(/[;,]$/, "");
    byKey.set(r.key, [...(byKey.get(r.key) ?? []), item]);
  }
  const sections = ENGLISH_SECTION_ORDER.filter((k) => byKey.has(k)).map((k) => ({ key: k, label: ENGLISH_SECTION_LABEL[k], items: byKey.get(k)! }));
  return sections.length >= 2 ? sections : null;
}

/** English attributes whose DOT-05 statements are shown in sections. */
export function isEnglishAttribute(attribute: string | undefined): boolean {
  return !!attribute && attribute.startsWith("language_");
}
