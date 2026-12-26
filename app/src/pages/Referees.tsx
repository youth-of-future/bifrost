import { useState } from "react";
import { Pencil, Trash, UserRound } from "lucide-react";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { usePlannerActions } from "../planner/usePlannerActions";
import { PlannerGate } from "../components/planner/PlannerGate";
import { ActionNotice } from "../components/planner/ActionNotice";
import { RefereeRequestList } from "../components/planner/RefereeRequestList";
import { EmptyState } from "../components/EmptyState";
import { Button, IconButton } from "../components/Button";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { choices } from "../components/ui/choices";
import { FormGrid, SelectField, TextArea, TextField } from "../components/ui/Form";
import { newReferee } from "../planner/records";
import { EVIDENCE_BASIS, GENERAL_LETTER_STATES } from "../planner/types";
import type { Referee } from "../planner/types";

const LETTER_LABEL: Record<string, string> = { none: "No general letter", draft: "Draft letter only", signed: "Signed general letter", unknown: "Letter status unknown" };
const BASIS_LABEL: Record<string, string> = {
  "official-document": "Document held",
  "owner-confirmed": "Confirmed by you",
  cv: "From your CV",
  "third-party": "Third party",
  unverified: "Unverified",
  "not-recorded": "Not recorded",
};

function RefereeForm({ initial, onDone }: { initial: Referee; onDone: () => void }) {
  const { save, status } = usePlannerActions();
  const [d, setD] = useState(initial);
  const set = <K extends keyof Referee>(k: K, v: Referee[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <form
      className="ap-subpanel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (d.name.trim() && (await save("referees", d, "Referee saved."))) onDone();
      }}
    >
      <FormGrid>
        <TextField label="Name" value={d.name} onChange={(v) => set("name", v ?? "")} required />
        <SelectField label="Category" value={d.category} options={choices(["academic", "professional", "other"] as const)} onChange={(v) => set("category", v as Referee["category"])} />
        <TextField label="Relationship" value={d.relationship} onChange={(v) => set("relationship", v)} placeholder="e.g. thesis supervisor" />
        <SelectField label="General letter" value={d.generalLetter} options={choices(GENERAL_LETTER_STATES, LETTER_LABEL)} onChange={(v) => set("generalLetter", v as Referee["generalLetter"])} />
        <SelectField label="Letter evidence" value={d.generalLetterEvidence} options={choices(EVIDENCE_BASIS, BASIS_LABEL)} onChange={(v) => set("generalLetterEvidence", v as Referee["generalLetterEvidence"])} />
        <TextField label="Contact (optional, private)" value={d.contact} onChange={(v) => set("contact", v)} hint="Optional. Stays in this browser and your backups only." />
        <TextArea label="Notes" value={d.notes} onChange={(v) => set("notes", v)} rows={2} />
      </FormGrid>
      <div className="ap-inline-actions">
        <Button type="submit" size="sm" variant="primary" disabled={!d.name.trim()}>
          Save referee
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <ActionNotice status={status} />
      </div>
    </form>
  );
}

/** Referees and their requests. A general letter, a request for a specific application and a confirmed
 * submission are separate facts with separate statuses. */
export function Referees() {
  const index = usePlannerIndex();
  const { remove, status } = usePlannerActions();
  const [editing, setEditing] = useState<Referee | null>(null);
  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">Referees</h1>
        <p className="ap-page__lede">The planner never contacts anyone. It records who you asked, for what, and what you know about each submission.</p>
      </div>
      <PlannerGate>
        {index && (
          <>
            <section className="ap-panel">
              <div className="ap-panel__header">
                <h2 className="ap-panel__title">People</h2>
                {!editing && (
                  <Button size="sm" variant="primary" onClick={() => setEditing(newReferee({ name: "" }))}>
                    Add referee
                  </Button>
                )}
              </div>
              <ActionNotice status={status} />
              {editing && <RefereeForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}
              {index.data.referees.length === 0 && !editing ? (
                <EmptyState icon={<UserRound size={22} />} title="No referees recorded" message="Add the academic and professional referees you may ask." />
              ) : (
                <ul role="list" className="ap-rowlist">
                  {index.data.referees.map((r) => {
                    const reqs = index.data.refereeRequests.filter((q) => q.refereeId === r.id);
                    return (
                      <li key={r.id} className="ap-rowlist__item">
                        <span className="ap-rowlist__title">{r.name}</span>
                        <span className="ap-muted-line">
                          {r.category}
                          {r.relationship ? ` · ${r.relationship}` : ""}
                        </span>
                        <StatusIndicator tone={r.generalLetter === "signed" ? "ok" : "neutral"} variant="inline">
                          {LETTER_LABEL[r.generalLetter]}
                        </StatusIndicator>
                        <span className="ap-muted-line">{BASIS_LABEL[r.generalLetterEvidence]}</span>
                        <span className="ap-muted-line num">{reqs.length} request{reqs.length === 1 ? "" : "s"}</span>
                        <span className="ap-rowlist__actions">
                          <IconButton label={`Edit ${r.name}`} size="sm" icon={<Pencil size={16} />} onClick={() => setEditing(r)} />
                          <IconButton
                            label={`Delete ${r.name}`}
                            size="sm"
                            icon={<Trash size={16} />}
                            onClick={() => {
                              if (reqs.length) return window.alert(`${r.name} has ${reqs.length} request(s). Delete those first, so no request is left without its referee.`);
                              if (window.confirm(`Delete ${r.name}?`)) void remove("referees", r.id, "Referee deleted.");
                            }}
                          />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <section className="ap-panel">
              <h2 className="ap-panel__title">All requests</h2>
              <RefereeRequestList filter={() => true} showApplication />
            </section>
          </>
        )}
      </PlannerGate>
    </div>
  );
}
