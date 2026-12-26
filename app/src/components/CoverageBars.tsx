import { Link } from "react-router-dom";
import { COVERAGE_LABEL } from "../data/catalogue";
import type { CoverageKey } from "../data/catalogue";

interface CoverageBarsProps {
  mix: { key: CoverageKey; count: number }[];
  /** Unique programmes per category, as the Programmes explorer counts them (each programme once). */
  programmeCounts?: Map<string, number>;
  /** When given, each category name links to the Programmes explorer filtered to that coverage. */
  linkFor?: (key: CoverageKey) => string;
}

/** Funding-coverage mix as ordered horizontal bars (part-to-whole where the reader compares parts and one part is
 * tiny: bars on one baseline, natural order kept, one data hue; "not stated" in the separate unknown tone and named
 * in words). It is a real table, so it is its own table equivalent: every row names the category, the relationship
 * count with its share, and (when known) the number of distinct programmes. Bars count relationships; the
 * programme column and the link count each programme once. Nothing depends on colour or on hover. */
export function CoverageBars({ mix, programmeCounts, linkFor }: CoverageBarsProps) {
  const total = mix.reduce((sum, m) => sum + m.count, 0);
  const max = Math.max(1, ...mix.map((m) => m.count));
  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

  return (
    <div className="ap-bars">
      <table className="ap-bars__table">
        <caption className="visually-hidden">Funding relationships by coverage, {total} relationships in total</caption>
        <thead>
          <tr className="ap-bars__headrow">
            <th scope="col">Coverage</th>
            <th scope="col">Relationships (share)</th>
            {programmeCounts && (
              <th scope="col" className="ap-bars__progcol">
                Programmes
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {mix.map((m) => {
            const programmes = programmeCounts ? (programmeCounts.get(m.key) ?? 0) : undefined;
            const progText = programmes === undefined ? "" : `${programmes} ${programmes === 1 ? "programme" : "programmes"}`;
            return (
              <tr key={m.key} className="ap-bars__row" tabIndex={linkFor ? undefined : 0} data-context={m.key === "unknown" ? "true" : undefined}>
                <th scope="row" className="ap-bars__name">
                  {linkFor ? (
                    <Link to={linkFor(m.key)} className="ap-bars__link">
                      {COVERAGE_LABEL[m.key]}
                      <span className="visually-hidden">
                        {programmes === undefined ? ", show programmes with this coverage" : `, show ${progText} with this coverage`}
                      </span>
                    </Link>
                  ) : (
                    COVERAGE_LABEL[m.key]
                  )}
                </th>
                <td className="ap-bars__cell">
                  <span className="ap-bars__track">
                    {m.count > 0 && <span className="ap-bars__bar" style={{ width: `${(m.count / max) * 100}%` }} aria-hidden="true" />}
                    <span className="ap-bars__value num">
                      {m.count}
                      <span className="ap-bars__share"> ({pct(m.count)}%)</span>
                    </span>
                  </span>
                </td>
                {programmeCounts && <td className="ap-bars__prog num">{programmes}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="ap-bars__total num">
        {total} programme–scholarship relationships in total. A relationship links one scheme to one programme; it is not an award, and a programme
        with several routes appears in several rows.
      </p>
    </div>
  );
}
