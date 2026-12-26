import type { ReactNode } from "react";
import { SummaryBasis } from "./ClaimBody";
import type { Programme } from "../types/explorer";
import { DISCIPLINE_LABEL } from "../data/insights";
import { SPORTS_FOCUS_LABEL, SPORTS_RELEVANCE_LABEL, SPORTS_SEGMENT_LABEL, SPORTS_SEGMENT_ORDER } from "../data/sports";
import { EvidencePopover } from "./ui/EvidencePopover";
import { Gap } from "./FactList";

/** Sports relevance, formerly "Research relevance" (AP-07/08 brief section 7): the DOT-05 record laid out by its own labelled segments, each shown
 * word for word, with the original statement and its evidence. Sports relevance never changes funding, eligibility or
 * availability, and a partner's project is not access for every student of an associated programme. */
export function SportsRelevancePanel({ programme: p, id = "sports", children }: { programme: Programme; id?: string; children?: ReactNode }) {
  const s = p.sports;
  return (
    <section id={id} className="ap-psec" aria-labelledby={`${id}-title`}>
      <div className="ap-psec__head">
        <h2 id={`${id}-title`} className="ap-psec__title">
          Sports relevance
        </h2>
      </div>
      {children}
      <dl className="ap-pkv">
        <div className="ap-pkv__row">
          <dt>Discipline track</dt>
          <dd>{p.discipline ? (DISCIPLINE_LABEL[p.discipline] ?? p.discipline) : <span className="ap-muted-line">Not captured</span>}</dd>
        </div>
        <div className="ap-pkv__row">
          <dt>Sports relevance</dt>
          <dd>{s ? SPORTS_RELEVANCE_LABEL[s.relevance] : "No sports relevance recorded (a research gap, not proof that none exists)"}</dd>
        </div>
        {s && s.subcategories.length > 0 && (
          <div className="ap-pkv__row">
            <dt>Sports focus</dt>
            <dd>
              <ul role="list" className="ap-sports-tags">
                {s.subcategories.map((c) => (
                  <li key={c} className="ap-sports-tag" data-kind="focus">
                    {SPORTS_FOCUS_LABEL[c] ?? c}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>

      {s?.relevance === "lead" && (
        <Gap>
          This programme is on the catalogue's sports-analytics lead list, but the sports review did not assess it. Its sports content, research groups and placements are
          not verified.
        </Gap>
      )}

      {s?.segments && (
        <>
          <h3 className="ap-psec__sub">Documented pathway</h3>
          <dl className="ap-fact__kv ap-relevance">
            {SPORTS_SEGMENT_ORDER.map((k) => (
              <div key={k} className="ap-fact__kvrow">
                <dt>{SPORTS_SEGMENT_LABEL[k]}</dt>
                <dd>{s.segments![k] ?? <span className="ap-muted-line">Not recorded</span>}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {s && !s.segments && s.textBasis === "public-summary" && s.originalText && (
        <>
          <h3 className="ap-psec__sub">Documented pathway (public summary)</h3>
          <SummaryBasis basis={s.textBasis} />
          <p>{s.originalText}</p>
        </>
      )}

      {s?.limitation && (
        <p className="ap-callout-line" data-tone="caution">
          {s.limitation}
        </p>
      )}
      {s && s.relevance !== "lead" && (
        <p className="ap-panel__note">
          A partner institution's or company's project is research context for this programme only where the pathway above says so; it is not access for every
          student of an associated programme. Sports relevance does not change any funding, eligibility or availability classification.
        </p>
      )}

      {s?.originalText && s.segments && (
        <details className="ap-fact__original">
          <summary>{s.textBasis === "public-summary" ? "Sports review statement (public summary)" : "Original sports review statement"}</summary>
          <SummaryBasis basis={s.textBasis} />
          <p>{s.originalText}</p>
        </details>
      )}
      {s?.claimId && (
        <p className="ap-fact__meta">
          <EvidencePopover
            evidenceClass={s.class ?? "unconfirmed"}
            sourceUrls={s.sourceUrl ? [s.sourceUrl] : []}
            verifiedOn={s.verifiedOn ?? null}
            claimIds={[s.claimId]}
            context={`${p.name}: research relevance`}
          />
        </p>
      )}
      {!s && <Gap>Research groups, laboratories, supervisors and industry partnerships are not captured for this programme yet (research backlog).</Gap>}
    </section>
  );
}
