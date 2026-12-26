import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import type { Programme } from "../../types/explorer";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { ENGLISH_OUTCOME_LABEL, englishReview } from "../../planner/englishReview";
import type { EnglishOutcome } from "../../planner/englishReview";
import { StatusIndicator } from "../ui/StatusIndicator";
import type { StatusTone } from "../ui/StatusIndicator";

const TONE: Record<EnglishOutcome, StatusTone> = {
  "appears-sufficient": "ok",
  "individual-review": "caution",
  "additional-evidence": "caution",
  "insufficient-information": "neutral",
};

/** The visitor's own English evidence against this programme's structured English rules. Private: computed in the
 * browser from the local planner, never stored in the catalogue or put in a URL. Not an admission decision. Shown
 * inside the profile's English section; with no evidence recorded it is one line pointing to where to record it. */
export function EnglishReviewPanel({ programme, today }: { programme: Programme; today: string }) {
  const index = usePlannerIndex();
  if (!index) return null;
  if (index.data.englishEvidence.length === 0)
    return (
      <p className="ap-private-line">
        <Lock size={14} aria-hidden="true" />
        <span>
          Private to this browser: <Link to="/documents?tab=english">record your English evidence</Link> to compare it with these rules. Nothing is assessed
          until you do.
        </span>
      </p>
    );
  const review = englishReview(programme, index.data.englishEvidence, today);
  return (
    <section className="ap-private" aria-labelledby="english-review-title">
      <h3 id="english-review-title" className="ap-psec__sub ap-private__title">
        <Lock size={16} aria-hidden="true" /> My English review (private)
      </h3>
      <p className="ap-private__intro">
        Your recorded English evidence compared with the structured rules above. Computed in this browser only. It is not an admission decision, and the
        university's own assessment always prevails.
      </p>
      <p>
        <StatusIndicator tone={TONE[review.outcome]}>{ENGLISH_OUTCOME_LABEL[review.outcome]}</StatusIndicator>
      </p>
      <ul role="list" className="ap-bullets">
        {review.reasons.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
      </ul>
      {review.checks.length > 0 && (
        <>
          <h4 className="ap-private__h4">Still to check yourself</h4>
          <ul role="list" className="ap-bullets">
            {review.checks.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </>
      )}
      <p className="ap-panel__note">
        <Link to="/documents?tab=english">Record or update your English evidence</Link>. Only completed tests with recorded scores, MOI certificates and
        English-medium degrees are used; degree titles and free text are never read.
      </p>
    </section>
  );
}
