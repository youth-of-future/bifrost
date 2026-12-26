import { useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardPlus } from "lucide-react";
import type { CatalogueScholarship, Programme } from "../../types/explorer";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import type { ShortlistEntry } from "../../planner/types";
import { STAGE_LABEL, applicationReadiness, percent } from "../../planner/logic";
import { STAGE_TONE } from "../../planner/tones";
import { Button } from "../Button";
import { StatusIndicator } from "../ui/StatusIndicator";
import { CheckboxField, FormGrid, SelectField, TextArea, TextField } from "../ui/Form";
import { ActionNotice } from "./ActionNotice";
import { PlannerGate } from "./PlannerGate";
import { EligibilityReview } from "./EligibilityReview";
import { ReadinessTracker } from "./ReadinessTracker";
import { useStartApplication } from "../profile/usePlan";

const PRIORITY = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n === 1 ? "1 (highest)" : n === 5 ? "5 (lowest)" : String(n) }));

function ShortlistEditor({ entry, routes }: { entry: ShortlistEntry; routes: { id: string; name: string }[] }) {
  const { save, status } = usePlannerActions();
  const [draft, setDraft] = useState(entry);
  const dirty = JSON.stringify(draft) !== JSON.stringify(entry);
  const set = <K extends keyof ShortlistEntry>(k: K, v: ShortlistEntry[K]) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <form
      className="ap-plan__form"
      onSubmit={(e) => {
        e.preventDefault();
        void save("shortlist", draft, "Shortlist entry saved.");
      }}
    >
      <FormGrid>
        <SelectField label="Priority" value={draft.priority === null ? null : String(draft.priority)} allowEmpty="Not set" options={PRIORITY} onChange={(v) => set("priority", v ? Number(v) : null)} />
        <TextField label="Target intake" value={draft.intake} onChange={(v) => set("intake", v)} placeholder="e.g. 2027/28" />
        <TextArea label="Why it is on the list" value={draft.reasons} onChange={(v) => set("reasons", v)} rows={2} />
        <TextArea label="Notes" value={draft.notes} onChange={(v) => set("notes", v)} rows={2} />
      </FormGrid>
      {routes.length > 0 && (
        <fieldset className="ap-fieldset">
          <legend>Funding routes you intend to pursue</legend>
          {routes.map((r) => (
            <CheckboxField
              key={r.id}
              label={r.name}
              checked={draft.fundingRouteIds.includes(r.id)}
              onChange={(on) => set("fundingRouteIds", on ? [...draft.fundingRouteIds, r.id] : draft.fundingRouteIds.filter((x) => x !== r.id))}
            />
          ))}
        </fieldset>
      )}
      <CheckboxField label="Include in comparison" checked={draft.compare} onChange={(v) => set("compare", v)} hint="Compare shows up to four programmes side by side." />
      <div className="ap-inline-actions">
        <Button type="submit" variant="primary" size="sm" disabled={!dirty}>
          Save shortlist entry
        </Button>
        <ActionNotice status={status} />
      </div>
    </form>
  );
}

/** The "My plan" section of a programme or scholarship profile: the visitor's own shortlist entry, applications,
 * eligibility review and readiness. Reads and writes only this browser's planner. Shortlisting itself is the button
 * at the top of the profile, so it is not repeated here. */
export function OpportunityWorkspace({
  id,
  kind,
  label,
  intake,
  programme,
  routes,
}: {
  id: string;
  kind: "programme" | "scholarship";
  label: string;
  intake: string | null;
  programme: Programme | null;
  routes: CatalogueScholarship[];
}) {
  const index = usePlannerIndex();
  const { start, status } = useStartApplication({ id, kind, label, intake, routes });
  const apps = index?.applicationsById.get(id) ?? [];
  const entry = index?.shortlistById.get(id);

  return (
    <PlannerGate>
      {index && (
        <div className="ap-plan__blocks">
          <section className="ap-plan__block" aria-labelledby="ws-apps">
            <div className="ap-plan__blockhead">
              <h3 id="ws-apps" className="ap-psec__sub">
                Applications
              </h3>
              <Button size="sm" icon={<ClipboardPlus size={16} />} onClick={() => void start()}>
                Start an application record
              </Button>
            </div>
            {apps.length === 0 ? (
              <p className="ap-muted-line">No application recorded for this {kind}.</p>
            ) : (
              <ul role="list" className="ap-plan__rows">
                {apps.map((a) => {
                  const r = applicationReadiness(a, index.data);
                  const pct = percent(r.overall);
                  return (
                    <li key={a.id} className="ap-plan__row">
                      <Link to={`/applications/${a.id}`} className="ap-plan__rowtitle">
                        {a.intake ? `${a.intake} application` : "Application"}
                      </Link>
                      <StatusIndicator tone={STAGE_TONE[a.stage]}>{STAGE_LABEL[a.stage]}</StatusIndicator>
                      <span className="ap-muted-line num">{pct === null ? "Readiness not calculated" : `${r.overall.done} of ${r.overall.total} items ready`}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <ActionNotice status={status} />
          </section>

          <section className="ap-plan__block" aria-labelledby="ws-shortlist">
            <h3 id="ws-shortlist" className="ap-psec__sub">
              Shortlist entry
            </h3>
            {entry ? (
              <ShortlistEditor key={entry.updatedAt} entry={entry} routes={routes.map((r) => ({ id: r.id, name: r.name }))} />
            ) : (
              <p className="ap-muted-line">Not on your shortlist. Use Shortlist at the top of the page to add a priority, reasons and notes; it saves in this browser only.</p>
            )}
          </section>

          {programme && (
            <section className="ap-plan__block" aria-labelledby="ws-elig">
              <h3 id="ws-elig" className="ap-psec__sub">
                Eligibility review
              </h3>
              <EligibilityReview programme={programme} routes={routes} applicationId={null} />
            </section>
          )}

          <section className="ap-plan__block" aria-labelledby="ws-readiness">
            <h3 id="ws-readiness" className="ap-psec__sub">
              Readiness (not linked to an application)
            </h3>
            <ReadinessTracker opportunityId={id} applicationId={null} />
          </section>
        </div>
      )}
    </PlannerGate>
  );
}
