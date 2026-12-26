import { useMemo, useState } from "react";
import type { CatalogueScholarship, Programme } from "../../types/explorer";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { ASSESSMENT_AREA_LABEL, ASSESSMENT_STATUS_LABEL, eligibilitySuggestions, mergeAssessments } from "../../planner/logic";
import { newAssessment, nowIso } from "../../planner/records";
import { ASSESSMENT_STATUSES } from "../../planner/types";
import type { Assessment, AssessmentStatus } from "../../planner/types";
import { isoToday } from "../../data/catalogue";
import { StatusIndicator } from "../ui/StatusIndicator";
import { ASSESSMENT_TONE } from "../../planner/tones";
import { Button } from "../Button";
import { ActionNotice } from "./ActionNotice";


/** Reviewable eligibility areas for one programme (and its selected funding routes). Suggestions are shown as
 * suggestions; only a saved review is the user's assessment. Nothing here is a probability or a verdict. */
export function EligibilityReview({ programme, routes, applicationId }: { programme: Programme; routes: CatalogueScholarship[]; applicationId: string | null }) {
  const index = usePlannerIndex();
  const { save, status } = usePlannerActions();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ status: AssessmentStatus; basis: string }>({ status: "unclear", basis: "" });

  const rows = useMemo(() => {
    if (!index) return [];
    const saved = index.data.assessments.filter((a) => a.opportunityId === programme.id && a.applicationId === applicationId);
    return mergeAssessments(eligibilitySuggestions(programme, routes, index.data, isoToday()), saved);
  }, [index, programme, routes, applicationId]);

  if (!index) return null;

  function startEdit(key: string, current: Assessment | null, suggested: AssessmentStatus) {
    setEditing(key);
    setDraft({ status: current?.status ?? suggested, basis: current?.basis ?? "" });
  }

  async function commit(row: (typeof rows)[number]) {
    const s = row.suggestion;
    const record: Assessment = row.saved
      ? { ...row.saved, status: draft.status, basis: draft.basis.trim() || null, reviewedAt: nowIso(), requirementText: s.text, sourceClaimIds: s.claimIds }
      : newAssessment({
          opportunityId: programme.id,
          applicationId,
          area: s.area,
          requirementKey: s.key,
          requirementText: s.text,
          sourceClaimIds: s.claimIds,
          status: draft.status,
          basis: draft.basis.trim() || null,
        });
    if (await save("assessments", record, "Review saved in this browser.")) setEditing(null);
  }

  return (
    <div className="ap-elig">
      <p className="ap-elig__intro">
        Each area is reviewed separately. Suggestions come from structured catalogue fields and your own records; they are never
        an admission decision or a probability. A missing requirement is shown as unclear, never as a mismatch.
      </p>
      <ul role="list" className="ap-elig__list">
        {rows.map((row) => {
          const s = row.suggestion;
          const shown = row.saved?.status ?? s.status;
          return (
            <li key={s.key} className="ap-elig__item">
              <div className="ap-elig__head">
                <span className="ap-elig__area">{ASSESSMENT_AREA_LABEL[s.area]}</span>
                <StatusIndicator tone={ASSESSMENT_TONE[shown]}>{ASSESSMENT_STATUS_LABEL[shown]}</StatusIndicator>
                <span className="ap-elig__origin">{row.saved ? `Your review, ${row.saved.reviewedAt.slice(0, 10)}` : "Suggestion, not reviewed"}</span>
              </div>
              <p className="ap-elig__req">{s.text}</p>
              <p className="ap-elig__reason">{row.saved?.basis ?? s.reason}</p>
              {editing === s.key ? (
                <div className="ap-elig__edit">
                  <label className="ap-select-wrap ap-select-wrap--field">
                    <span className="visually-hidden">Your assessment</span>
                    <select className="ap-select" value={draft.status} onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as AssessmentStatus }))}>
                      {ASSESSMENT_STATUSES.map((v) => (
                        <option key={v} value={v}>
                          {ASSESSMENT_STATUS_LABEL[v]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="ap-field ap-field--wide">
                    <span className="ap-field__label">Your basis (what evidence supports this)</span>
                    <textarea className="ap-input ap-textarea" rows={2} value={draft.basis} onChange={(e) => setDraft((d) => ({ ...d, basis: e.target.value }))} />
                  </label>
                  <div className="ap-inline-actions">
                    <Button size="sm" variant="primary" onClick={() => void commit(row)}>
                      Save review
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => startEdit(s.key, row.saved, s.status)}>
                  {row.saved ? "Edit review" : "Review this area"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <ActionNotice status={status} />
    </div>
  );
}
