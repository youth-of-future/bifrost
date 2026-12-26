import { useState } from "react";
import { Link } from "react-router-dom";
import { Trash } from "lucide-react";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { newRefereeRequest } from "../../planner/records";
import { REFEREE_REQUEST_STATUSES } from "../../planner/types";
import type { RefereeRequest, RefereeRequestStatus } from "../../planner/types";
import { REFEREE_STATUS_LABEL } from "../../planner/logic";
import { REFEREE_TONE } from "../../planner/tones";
import { formatIsoDate } from "../../data/dates";
import { choices } from "../ui/choices";
import { FormGrid, SelectField, TextField } from "../ui/Form";
import { StatusIndicator } from "../ui/StatusIndicator";
import { Button, IconButton } from "../Button";
import { ActionNotice } from "./ActionNotice";

const STATUS_CHOICES = choices(REFEREE_REQUEST_STATUSES, REFEREE_STATUS_LABEL as Record<RefereeRequestStatus, string>);

/** Referee requests matching `filter`. "Submission confirmed by you" and "receipt verified" stay distinct:
 * the first is your own confirmation, the second needs evidence from the receiving portal. */
export function RefereeRequestList({ filter, defaults = {}, showApplication = false }: { filter: (r: RefereeRequest) => boolean; defaults?: Partial<RefereeRequest>; showApplication?: boolean }) {
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();
  const [d, setD] = useState({ refereeId: "", purpose: null as string | null, due: null as string | null });
  if (!index) return null;
  const items = index.data.refereeRequests.filter(filter);
  const refName = new Map(index.data.referees.map((r) => [r.id, r.name]));
  const appName = new Map(index.data.applications.map((a) => [a.id, a.labelSnapshot]));

  return (
    <div className="ap-refreqs">
      {items.length === 0 ? (
        <p className="ap-muted-line">No referee requests recorded.</p>
      ) : (
        <ul role="list" className="ap-rowlist">
          {items.map((r) => (
            <li key={r.id} className="ap-rowlist__item ap-refreq">
              <span className="ap-rowlist__title">{refName.get(r.refereeId) ?? "Referee record missing"}</span>
              {r.purpose && <span className="ap-muted-line">{r.purpose}</span>}
              {showApplication && r.applicationId && <Link to={`/applications/${r.applicationId}`}>{appName.get(r.applicationId) ?? "Application"}</Link>}
              <StatusIndicator tone={REFEREE_TONE[r.status]}>{REFEREE_STATUS_LABEL[r.status]}</StatusIndicator>
              <label className="ap-select-wrap ap-select-wrap--field ap-refreq__status">
                <span className="visually-hidden">Status for {refName.get(r.refereeId)}</span>
                <select className="ap-select" value={r.status} onChange={(e) => void save("refereeRequests", { ...r, status: e.target.value as RefereeRequestStatus }, "Referee status saved.")}>
                  {STATUS_CHOICES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <span className="ap-muted-line num">
                {r.dueDate ? `Due ${formatIsoDate(r.dueDate)}` : "No due date"}
                {r.submittedOn ? ` · submitted ${formatIsoDate(r.submittedOn)}` : r.status === "submission-owner-confirmed" ? " · submission date not recorded" : ""}
              </span>
              {r.evidenceNote && <span className="ap-muted-line">{r.evidenceNote}</span>}
              <IconButton label="Delete referee request" size="sm" icon={<Trash size={16} />} onClick={() => window.confirm("Delete this referee request? The referee record is kept.") && void remove("refereeRequests", r.id, "Request deleted.")} />
            </li>
          ))}
        </ul>
      )}
      {index.data.referees.length === 0 ? (
        <p className="ap-muted-line">
          Add referees on the <Link to="/referees">Referees</Link> page first.
        </p>
      ) : (
        <form
          className="ap-subpanel ap-addform"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!d.refereeId) return;
            if (await save("refereeRequests", newRefereeRequest({ ...defaults, refereeId: d.refereeId, purpose: d.purpose, dueDate: d.due }), "Referee request added.")) setD({ refereeId: "", purpose: null, due: null });
          }}
        >
          <FormGrid>
            <SelectField label="Referee" value={d.refereeId} allowEmpty="Choose a referee" options={index.data.referees.map((r) => ({ value: r.id, label: r.name }))} onChange={(v) => setD((x) => ({ ...x, refereeId: v }))} />
            <TextField label="Purpose" value={d.purpose} onChange={(v) => setD((x) => ({ ...x, purpose: v }))} placeholder="e.g. programme reference" />
            <TextField label="Due date" type="date" value={d.due} onChange={(v) => setD((x) => ({ ...x, due: v }))} />
          </FormGrid>
          <div className="ap-inline-actions">
            <Button type="submit" size="sm" variant="primary" disabled={!d.refereeId}>
              Add request
            </Button>
            <ActionNotice status={status} />
          </div>
        </form>
      )}
    </div>
  );
}
