import { structureClaim } from "../data/claimText";
import { englishSections, isEnglishAttribute } from "../data/englishSections";
import type { TextBasis } from "../types/explorer";

/** AP-09 option B: a long source passage is published as an independently worded summary. Say so, every time. */
export function SummaryBasis({ basis }: { basis?: TextBasis }) {
  if (basis !== "public-summary") return null;
  return (
    <p className="ap-fact__basis">
      Public summary of a longer source passage. Figures, dates and conditions are kept; the exact wording is only on the official page.
    </p>
  );
}

/** A source statement laid out along the boundaries it already has (labelled segments or semicolon clauses).
 * Wording is never changed; when the layout differs from the raw statement, the original is one click away. */
export function ClaimBody({ text, attribute, textBasis }: { text: string; attribute?: string; textBasis?: TextBasis }) {
  const s = structureClaim(text);
  const summary = textBasis === "public-summary";
  const basis = <SummaryBasis basis={textBasis} />;
  const rawLabel = summary ? "Summary as one paragraph" : "Original wording";
  const qualifier = s.qualifier ? <p className="ap-fact__qualifier">{s.qualifier.charAt(0).toUpperCase() + s.qualifier.slice(1)}</p> : null;
  // AP-07.1: an English statement is shown in its sections (accepted tests, alternatives/MOI, timing, other tests,
  // restrictions) when it splits into at least two; the original wording and the evidence complete the layout. REL-01:
  // keyed on the attribute, because the published text no longer carries the internal research-batch prefix.
  const sections = isEnglishAttribute(attribute) ? englishSections(s.body) : null;
  if (sections)
    return (
      <>
        {basis}
        {qualifier}
        <dl className="ap-fact__sections">
          {sections.map((sec) => (
            <div key={sec.key} className="ap-fact__section" data-section={sec.key}>
              <dt>{sec.label}</dt>
              {sec.items.map((it, i) => (
                <dd key={i}>{it}</dd>
              ))}
            </div>
          ))}
        </dl>
        <details className="ap-fact__original">
          <summary>{summary ? "Summary as one paragraph" : "Original wording and evidence"}</summary>
          <p>{text}</p>
          <p className="ap-muted-line">Sections follow the statement's own sentences and clauses; the source and check date are in the evidence link below.</p>
        </details>
      </>
    );
  if (s.form === "plain")
    return (
      <>
        {basis}
        {qualifier}
        <p className="ap-fact__text">{s.body}</p>
      </>
    );
  return (
    <>
      {basis}
      {qualifier}
      {s.form === "labelled" ? (
        <dl className="ap-fact__kv">
          {s.labelled.map((l, i) => (
            <div key={`${l.label}-${i}`} className="ap-fact__kvrow">
              <dt>{l.label}</dt>
              <dd>{l.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <ul className="ap-fact__items">
          {s.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      )}
      <details className="ap-fact__original">
        <summary>{rawLabel}</summary>
        <p>{text}</p>
      </details>
    </>
  );
}

