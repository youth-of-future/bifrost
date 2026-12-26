import { useMemo, useState } from "react";
import { Pencil, Trash } from "lucide-react";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { newReadinessItem, nowIso } from "../../planner/records";
import { READINESS_AREAS, READINESS_STATES } from "../../planner/types";
import type { ReadinessItem } from "../../planner/types";
import { READINESS_AREA_LABEL, READINESS_STATE_HINT, READINESS_STATE_LABEL, READINESS_TONE, readinessSummary } from "../../planner/readiness";
import { Button, IconButton } from "../Button";
import { StatusIndicator } from "../ui/StatusIndicator";
import { FormGrid, SelectField, TextArea, TextField } from "../ui/Form";
import { ActionNotice } from "./ActionNotice";

const keyFor = (area: string, text: string) =>
  `${area}:${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "item"}`;

/** Your own readiness checklist for one application, one programme or scheme, or for everything (both ids null).
 * Every state is one you chose: nothing is set automatically, "unknown" means not reviewed, and "satisfied with
 * evidence" needs at least one linked document record. */
export function ReadinessTracker({ opportunityId, applicationId }: { opportunityId: string | null; applicationId: string | null }) {
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();
  const [draft, setDraft] = useState<ReadinessItem | null>(null);

  const items = useMemo(
    () =>
      (index?.data.readiness ?? [])
        .filter((r) => r.opportunityId === opportunityId && r.applicationId === applicationId)
        .sort((a, b) => READINESS_AREAS.indexOf(a.area) - READINESS_AREAS.indexOf(b.area) || a.requirementText.localeCompare(b.requirementText)),
    [index, opportunityId, applicationId],
  );
  if (!index) return null;
  const docs = new Map(index.data.documents.map((d) => [d.id, d]));
  const summary = readinessSummary(items);
  const draftDocsMissing = draft?.state === "satisfied-with-evidence" && draft.evidenceDocumentIds.length === 0;
  const duplicate = draft && items.some((r) => r.id !== draft.id && r.requirementKey === keyFor(draft.area, draft.requirementText));

  async function commit() {
    if (!draft) return;
    const record: ReadinessItem = { ...draft, requirementKey: keyFor(draft.area, draft.requirementText), reviewedAt: nowIso() };
    if (await save("readiness", record, "Readiness saved in this browser.")) setDraft(null);
  }

  return (
    <div className="ap-reqcheck">
      {summary.total > 0 ? (
        <ul role="list" className="ap-reqcheck__summary" aria-label="Readiness by state">
          {READINESS_STATES.filter((s) => summary.byState[s] > 0).map((s) => (
            <li key={s}>
              <StatusIndicator tone={READINESS_TONE[s]}>
                {READINESS_STATE_LABEL[s]}: <span className="num">{summary.byState[s]}</span>
              </StatusIndicator>
            </li>
          ))}
        </ul>
      ) : (
        !draft && <p className="ap-muted-line">No readiness items recorded. Add the requirements you want to track; nothing is assessed for you.</p>
      )}

      {items.length > 0 && (
        <ul role="list" className="ap-rowlist">
          {items.map((r) => {
            const linked = r.evidenceDocumentIds.map((id) => docs.get(id)?.title ?? null);
            const missing = linked.filter((t) => t === null).length;
            return (
              <li key={r.id} className="ap-rowlist__item">
                <span className="ap-rowlist__title">{r.requirementText}</span>
                <span className="ap-muted-line">{READINESS_AREA_LABEL[r.area]}</span>
                <StatusIndicator tone={READINESS_TONE[r.state]}>{READINESS_STATE_LABEL[r.state]}</StatusIndicator>
                {linked.some(Boolean) && <span className="ap-muted-line">Evidence: {linked.filter(Boolean).join(", ")}</span>}
                {missing > 0 && (
                  <StatusIndicator tone="caution" variant="inline">
                    {missing} linked document{missing === 1 ? " is" : "s are"} no longer recorded
                  </StatusIndicator>
                )}
                {r.basis && <span className="ap-muted-line">{r.basis}</span>}
                <span className="ap-muted-line num">Reviewed {r.reviewedAt.slice(0, 10)}</span>
                <span className="ap-rowlist__actions">
                  <IconButton label={`Edit ${r.requirementText}`} size="sm" icon={<Pencil size={16} />} onClick={() => setDraft(r)} />
                  <IconButton
                    label={`Delete ${r.requirementText}`}
                    size="sm"
                    icon={<Trash size={16} />}
                    onClick={() => window.confirm("Delete this readiness item?") && void remove("readiness", r.id, "Readiness item deleted.")}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {draft ? (
        <form
          className="ap-subpanel"
          onSubmit={(e) => {
            e.preventDefault();
            void commit();
          }}
        >
          <FormGrid>
            <TextField label="Requirement" required value={draft.requirementText || null} onChange={(v) => setDraft({ ...draft, requirementText: v ?? "" })} wide hint="In your own words or as the source states it." />
            <SelectField
              label="Area"
              value={draft.area}
              options={READINESS_AREAS.map((a) => ({ value: a, label: READINESS_AREA_LABEL[a] }))}
              onChange={(v) => setDraft({ ...draft, area: v as ReadinessItem["area"] })}
            />
            <SelectField
              label="State"
              value={draft.state}
              options={READINESS_STATES.map((s) => ({ value: s, label: READINESS_STATE_LABEL[s] }))}
              onChange={(v) => setDraft({ ...draft, state: v as ReadinessItem["state"] })}
              hint={READINESS_STATE_HINT[draft.state]}
            />
            <fieldset className="ap-field ap-field--wide ap-reqcheck__docs">
              <legend className="ap-field__label">Evidence documents</legend>
              {index.data.documents.length === 0 ? (
                <p className="ap-muted-line">No document records yet. Add them under Documents to link evidence.</p>
              ) : (
                index.data.documents.map((d) => (
                  <label key={d.id} className="ap-checkline">
                    <input
                      type="checkbox"
                      className="ap-checkbox"
                      checked={draft.evidenceDocumentIds.includes(d.id)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          evidenceDocumentIds: e.target.checked ? [...draft.evidenceDocumentIds, d.id] : draft.evidenceDocumentIds.filter((x) => x !== d.id),
                        })
                      }
                    />
                    <span>{d.title}</span>
                  </label>
                ))
              )}
            </fieldset>
            <TextArea label="Your basis" value={draft.basis} onChange={(v) => setDraft({ ...draft, basis: v })} rows={2} hint="What supports this state, and what is still open." />
          </FormGrid>
          {draftDocsMissing && (
            <p className="ap-callout-line" data-tone="caution" role="status">
              “Satisfied, with evidence” needs at least one linked document. Choose another state, or link the document first.
            </p>
          )}
          {duplicate && (
            <p className="ap-callout-line" data-tone="caution" role="status">
              This requirement is already tracked here. Edit the existing item instead.
            </p>
          )}
          <div className="ap-inline-actions">
            <Button type="submit" size="sm" variant="primary" disabled={!draft.requirementText.trim() || draftDocsMissing || !!duplicate}>
              Save item
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" onClick={() => setDraft(newReadinessItem({ opportunityId, applicationId, area: "documents", requirementKey: "new", requirementText: "" }))}>
          Add readiness item
        </Button>
      )}
      <ActionNotice status={status} />
    </div>
  );
}
