import { useState } from "react";
import type { ReactNode } from "react";
import { Pencil, Trash } from "lucide-react";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { usePlannerActions } from "../planner/usePlannerActions";
import { PlannerGate } from "../components/planner/PlannerGate";
import { ActionNotice } from "../components/planner/ActionNotice";
import { Button, IconButton } from "../components/Button";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { choices } from "../components/ui/choices";
import { CheckboxField, FormGrid, SelectField, TextArea, TextField } from "../components/ui/Form";
import { newId, newProfile } from "../planner/records";
import { ACTIVITY_KINDS, CERTIFIED_UNITS, EMPLOYMENT_MODES, EVIDENCE_BASIS } from "../planner/types";
import type { Activity, EmploymentPeriod, Profile as ProfileRecord, Qualification } from "../planner/types";
import { employmentSummary } from "../planner/logic";
import { parseDecimalInput } from "../planner/money";
import { isoToday } from "../data/catalogue";
import { certifiedHoursSummary, employmentOverlaps } from "../planner/readiness";
import { CoursesPanel } from "../components/planner/CoursesPanel";
import { ReadinessTracker } from "../components/planner/ReadinessTracker";

const BASIS_LABEL: Record<string, string> = {
  "official-document": "Official document",
  "owner-confirmed": "Confirmed by you",
  cv: "From your CV",
  "third-party": "Third party",
  unverified: "Unverified",
  "not-recorded": "Not recorded",
};
const BASIS = choices(EVIDENCE_BASIS, BASIS_LABEL);
const list = (v: string | null) => (v ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);

const blankQualification = (): Qualification => ({
  id: newId(),
  level: null,
  title: null,
  discipline: null,
  institution: null,
  country: null,
  start: null,
  graduation: null,
  gpa: null,
  gpaScale: null,
  gradeAsStated: null,
  credits: null,
  mediumOfInstruction: null,
  subjects: [],
  evidence: "not-recorded",
  notes: null,
});
const blankEmployment = (): EmploymentPeriod => ({ id: newId(), organisation: null, role: null, start: null, end: null, current: false, mode: "unknown", weeklyHours: null, location: null, evidence: "not-recorded", notes: null });
const blankActivity = (): Activity => ({ id: newId(), kind: "other", title: "", organisation: null, start: null, end: null, evidence: "not-recorded", notes: null });

/** Generic editable list for profile sub-records. */
function ItemList<T extends { id: string }>({
  title,
  items,
  blank,
  summary,
  form,
  onChange,
  addLabel,
  footer,
  itemName,
}: {
  title: string;
  /** Names the row in its Edit and Delete buttons, so each control is distinguishable for screen-reader users. */
  itemName?: (t: T) => string;
  items: T[];
  blank: () => T;
  summary: (t: T) => ReactNode;
  form: (t: T, set: (t: T) => void) => ReactNode;
  onChange: (items: T[], ok: string) => Promise<boolean>;
  addLabel: string;
  footer?: ReactNode;
}) {
  const [editing, setEditing] = useState<T | null>(null);
  return (
    <section className="ap-panel">
      <div className="ap-panel__header">
        <h2 className="ap-panel__title">{title}</h2>
        {!editing && (
          <Button size="sm" onClick={() => setEditing(blank())}>
            {addLabel}
          </Button>
        )}
      </div>
      {editing && (
        <form
          className="ap-subpanel"
          onSubmit={async (e) => {
            e.preventDefault();
            const exists = items.some((x) => x.id === editing.id);
            if (await onChange(exists ? items.map((x) => (x.id === editing.id ? editing : x)) : [...items, editing], "Profile saved.")) setEditing(null);
          }}
        >
          <FormGrid>{form(editing, setEditing)}</FormGrid>
          <div className="ap-inline-actions">
            <Button type="submit" size="sm" variant="primary">
              Save
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {items.length === 0 && !editing ? (
        <p className="ap-muted-line">Nothing recorded. Every part of the profile is optional.</p>
      ) : (
        <ul role="list" className="ap-rowlist">
          {items.map((t, i) => {
            const name = itemName?.(t) ?? `${title} entry ${i + 1}`;
            return (
              <li key={t.id} className="ap-rowlist__item">
                {summary(t)}
                <span className="ap-rowlist__actions">
                  <IconButton label={`Edit ${name}`} size="sm" icon={<Pencil size={16} />} onClick={() => setEditing(t)} />
                  <IconButton label={`Delete ${name}`} size="sm" icon={<Trash size={16} />} onClick={() => window.confirm("Delete this entry?") && void onChange(items.filter((x) => x.id !== t.id), "Entry deleted.")} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {footer}
    </section>
  );
}

/** Settings > My profile. Every field is optional and starts empty; nothing is pre-filled for anyone. */
export function Profile() {
  const index = usePlannerIndex();
  const { save, status } = usePlannerActions();
  const profile = index?.data.profile[0] ?? null;
  const [basics, setBasics] = useState<ProfileRecord | null>(null);
  const current = profile ?? newProfile();
  const draft = basics ?? current;
  const setB = <K extends keyof ProfileRecord>(k: K, v: ProfileRecord[K]) => setBasics({ ...draft, [k]: v });
  const commit = (next: ProfileRecord, ok: string) => save("profile", next, ok);
  const today = isoToday();
  const emp = employmentSummary(current.employment, today);
  const overlap = employmentOverlaps(current.employment, today);
  const cert = certifiedHoursSummary(current.employment, today);
  const roleName = (id: string) => {
    const e = current.employment.find((x) => x.id === id);
    return e ? [e.role, e.organisation].filter(Boolean).join(", ") || "Unnamed role" : id;
  };
  const docs = index?.data.documents ?? [];
  const budgetAmount = draft.budget?.amount ?? null;

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">My profile</h1>
        <p className="ap-page__lede">Optional background used for your own eligibility reviews. It stays in this browser and in backups you save.</p>
      </div>
      <PlannerGate>
        <ActionNotice status={status} />
        <section className="ap-panel">
          <h2 className="ap-panel__title">About you</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await commit(draft, "Profile saved.")) setBasics(null);
            }}
          >
            <FormGrid>
              <TextField label="Display name" value={draft.displayName} onChange={(v) => setB("displayName", v)} hint="Shown only to you." />
              <TextField label="Nationality" value={draft.nationality} onChange={(v) => setB("nationality", v)} />
              <TextField label="Country of residence" value={draft.residence} onChange={(v) => setB("residence", v)} />
              <TextField label="Applicant category" value={draft.applicantCategory} onChange={(v) => setB("applicantCategory", v)} hint="e.g. international (non-EU/EEA) fee status, as you understand it." />
              <TextField label="Preferred countries" value={draft.preferredCountries.join(", ")} onChange={(v) => setB("preferredCountries", list(v))} hint="Comma-separated." />
              <TextField label="Preferred disciplines" value={draft.preferredDisciplines.join(", ")} onChange={(v) => setB("preferredDisciplines", list(v))} hint="Comma-separated." />
              <TextArea label="Research interests" value={draft.interests} onChange={(v) => setB("interests", v)} rows={2} />
              <TextArea label="Funding preferences" value={draft.fundingPreferences} onChange={(v) => setB("fundingPreferences", v)} rows={2} />
              <TextField
                label="Budget amount"
                value={budgetAmount}
                inputMode="decimal"
                error={budgetAmount && !parseDecimalInput(budgetAmount) ? "Enter a number" : null}
                onChange={(v) => setB("budget", v ? { amount: v, currency: draft.budget?.currency ?? "" } : null)}
              />
              <TextField label="Budget currency" value={draft.budget?.currency ?? null} onChange={(v) => setB("budget", draft.budget ? { ...draft.budget, currency: (v ?? "").toUpperCase() } : null)} placeholder="EUR" />
              <TextArea label="Notes" value={draft.notes} onChange={(v) => setB("notes", v)} rows={2} />
            </FormGrid>
            <div className="ap-inline-actions">
              <Button
                type="submit"
                size="sm"
                variant="primary"
                disabled={!basics || (!!draft.budget && (!parseDecimalInput(draft.budget.amount) || !/^[A-Z]{3}$/.test(draft.budget.currency)))}
              >
                Save
              </Button>
              {basics && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setBasics(null)}>
                  Discard changes
                </Button>
              )}
            </div>
          </form>
        </section>

        <ItemList<Qualification>
          title="Qualifications"
          addLabel="Add qualification"
          itemName={(q) => q.title ?? "untitled qualification"}
          items={current.qualifications}
          blank={blankQualification}
          onChange={(items, ok) => commit({ ...current, qualifications: items }, ok)}
          summary={(q) => (
            <>
              <span className="ap-rowlist__title">{q.title ?? "Untitled qualification"}</span>
              <span className="ap-muted-line">{[q.institution, q.graduation && `graduated ${q.graduation}`].filter(Boolean).join(" · ")}</span>
              {q.gpa && <span className="num">GPA {q.gpa}{q.gpaScale ? ` / ${q.gpaScale}` : ""}</span>}
              {q.credits && <span className="num ap-muted-line">{q.credits.amount} {q.credits.system}</span>}
              <span className="ap-muted-line">{BASIS_LABEL[q.evidence]}</span>
            </>
          )}
          form={(q, set) => (
            <>
              <TextField label="Title as printed" value={q.title} onChange={(v) => set({ ...q, title: v })} wide />
              <TextField label="Level" value={q.level} onChange={(v) => set({ ...q, level: v })} placeholder="e.g. Bachelor" />
              <TextField label="Discipline" value={q.discipline} onChange={(v) => set({ ...q, discipline: v })} />
              <TextField label="Institution" value={q.institution} onChange={(v) => set({ ...q, institution: v })} />
              <TextField label="Country" value={q.country} onChange={(v) => set({ ...q, country: v })} />
              <TextField label="Start (YYYY-MM)" value={q.start} onChange={(v) => set({ ...q, start: v })} placeholder="2018-09" />
              <TextField label="Graduation (YYYY-MM)" value={q.graduation} onChange={(v) => set({ ...q, graduation: v })} placeholder="2023-01" />
              <TextField label="GPA as printed" value={q.gpa} onChange={(v) => set({ ...q, gpa: v })} />
              <TextField label="GPA scale" value={q.gpaScale} onChange={(v) => set({ ...q, gpaScale: v })} placeholder="4.00" />
              <TextField label="Grade wording as printed" value={q.gradeAsStated} onChange={(v) => set({ ...q, gradeAsStated: v })} />
              <TextField label="Credits (amount)" value={q.credits?.amount ?? null} onChange={(v) => set({ ...q, credits: v ? { amount: v, system: q.credits?.system ?? "" } : null })} hint="In your institution's own system. No conversion is made." />
              <TextField label="Credit system" value={q.credits?.system ?? null} onChange={(v) => set({ ...q, credits: q.credits ? { ...q.credits, system: v ?? "" } : null })} placeholder="e.g. credit hours" />
              <TextField label="Medium of instruction" value={q.mediumOfInstruction} onChange={(v) => set({ ...q, mediumOfInstruction: v })} />
              <SelectField label="Evidence" value={q.evidence} options={BASIS} onChange={(v) => set({ ...q, evidence: v as Qualification["evidence"] })} />
              <TextArea label="Notes" value={q.notes} onChange={(v) => set({ ...q, notes: v })} rows={2} />
            </>
          )}
        />

        <ItemList<EmploymentPeriod>
          title="Employment"
          addLabel="Add role"
          itemName={(r) => [r.role ?? "role not recorded", r.organisation].filter(Boolean).join(" at ")}
          items={current.employment}
          blank={blankEmployment}
          onChange={(items, ok) => commit({ ...current, employment: items }, ok)}
          summary={(p) => (
            <>
              <span className="ap-rowlist__title">{p.role ?? "Role not recorded"}</span>
              <span className="ap-muted-line">{p.organisation}</span>
              <span className="num ap-muted-line">
                {p.start ?? "?"} to {p.current ? "present" : p.end ?? "?"}
              </span>
              <StatusIndicator tone="neutral" icon={null} variant="inline">
                {p.mode}
              </StatusIndicator>
              <span className="ap-muted-line">{p.weeklyHours !== null ? `${p.weeklyHours} h/week` : "hours not stated"}</span>
              <span className="num ap-muted-line">{p.certifiedHours ? `certified: ${p.certifiedHours.amount} ${p.certifiedHours.unit}` : "no certified figure recorded"}</span>
            </>
          )}
          form={(p, set) => (
            <>
              <TextField label="Role" value={p.role} onChange={(v) => set({ ...p, role: v })} />
              <TextField label="Organisation" value={p.organisation} onChange={(v) => set({ ...p, organisation: v })} />
              <TextField label="Start (YYYY-MM)" value={p.start} onChange={(v) => set({ ...p, start: v })} />
              <TextField label="End (YYYY-MM)" value={p.end} onChange={(v) => set({ ...p, end: v })} />
              <CheckboxField label="Current role" checked={p.current} onChange={(v) => set({ ...p, current: v })} />
              <SelectField label="Mode" value={p.mode} options={choices(EMPLOYMENT_MODES)} onChange={(v) => set({ ...p, mode: v as EmploymentPeriod["mode"] })} />
              <TextField label="Weekly hours (only if stated)" value={p.weeklyHours === null ? null : String(p.weeklyHours)} inputMode="decimal" onChange={(v) => set({ ...p, weeklyHours: v && Number.isFinite(Number(v)) ? Number(v) : null })} hint="Never estimated from the mode." />
              <TextField label="Location" value={p.location} onChange={(v) => set({ ...p, location: v })} />
              <SelectField label="Evidence" value={p.evidence} options={BASIS} onChange={(v) => set({ ...p, evidence: v as EmploymentPeriod["evidence"] })} />
              <TextField
                label="Certified amount (as on the certificate)"
                value={p.certifiedHours?.amount ?? null}
                inputMode="decimal"
                error={p.certifiedHours && !parseDecimalInput(p.certifiedHours.amount) ? "Enter a number" : null}
                onChange={(v) => set({ ...p, certifiedHours: v ? { amount: v, unit: p.certifiedHours?.unit ?? "hours", period: p.certifiedHours?.period ?? null, documentId: p.certifiedHours?.documentId ?? null } : null })}
                hint="Only a figure an employer certificate states. Never estimated from weekly hours or dates."
              />
              {p.certifiedHours && (
                <>
                  <SelectField label="Certified unit" value={p.certifiedHours.unit} options={choices(CERTIFIED_UNITS)} onChange={(v) => set({ ...p, certifiedHours: { ...p.certifiedHours!, unit: v as (typeof CERTIFIED_UNITS)[number] } })} />
                  <TextField label="Period the certificate covers" value={p.certifiedHours.period} onChange={(v) => set({ ...p, certifiedHours: { ...p.certifiedHours!, period: v } })} placeholder="as stated" />
                  <SelectField
                    label="Certificate document"
                    value={p.certifiedHours.documentId}
                    allowEmpty="Not linked"
                    options={docs.map((d) => ({ value: d.id, label: d.title }))}
                    onChange={(v) => set({ ...p, certifiedHours: { ...p.certifiedHours!, documentId: v || null } })}
                  />
                </>
              )}
              <TextArea label="Notes" value={p.notes} onChange={(v) => set({ ...p, notes: v })} rows={2} />
            </>
          )}
          footer={
            current.employment.length > 0 && (
              <div className="ap-panel__note num">
                {emp.periods > 0 && (
                  <p>
                    {emp.distinctMonths} distinct calendar months of paid employment (internships and volunteering excluded; overlapping roles counted once
                    {emp.concurrentMonths ? `; ${emp.concurrentMonths} months with concurrent roles` : ""}). Boundary months may be partial.
                    {emp.periodsWithoutHours ? ` ${emp.periodsWithoutHours} period(s) have no stated weekly hours.` : ""}
                  </p>
                )}
                {overlap.overlaps.length > 0 && (
                  <p>
                    Overlapping roles (counted once in time, never added twice):{" "}
                    {overlap.overlaps.map((o) => `${roleName(o.a)} and ${roleName(o.b)} (${o.months} month${o.months === 1 ? "" : "s"})`).join("; ")}.
                  </p>
                )}
                {overlap.undated.length > 0 && <p>{overlap.undated.length} role(s) have no complete dates, so overlaps with them cannot be checked.</p>}
                {cert.certified > 0 ? (
                  <p>
                    Certified figures: {cert.totals.map((t) => `${t.amount} ${t.unit}`).join("; ") || "none added up"}
                    {cert.notAdded.map((n) => ` (${n.unit} not added: ${n.reason})`).join("")}. {cert.notRecorded} role(s) have no certified figure (unknown, not zero).
                  </p>
                ) : (
                  <p>No certified hours recorded. Unknown is not zero.</p>
                )}
              </div>
            )
          }
        />

        <ItemList<Activity>
          title="Activities, awards and certificates"
          addLabel="Add activity"
          itemName={(a) => a.title || "untitled activity"}
          items={current.activities}
          blank={blankActivity}
          onChange={(items, ok) => commit({ ...current, activities: items }, ok)}
          summary={(a) => (
            <>
              <span className="ap-rowlist__title">{a.title || "Untitled"}</span>
              <StatusIndicator tone="neutral" icon={null} variant="inline">
                {a.kind}
              </StatusIndicator>
              <span className="ap-muted-line">{a.organisation}</span>
              <span className="ap-muted-line">{BASIS_LABEL[a.evidence]}</span>
            </>
          )}
          form={(a, set) => (
            <>
              <TextField label="Title" value={a.title} onChange={(v) => set({ ...a, title: v ?? "" })} />
              <SelectField label="Kind" value={a.kind} options={choices(ACTIVITY_KINDS)} onChange={(v) => set({ ...a, kind: v as Activity["kind"] })} />
              <TextField label="Organisation" value={a.organisation} onChange={(v) => set({ ...a, organisation: v })} />
              <TextField label="Start (YYYY-MM)" value={a.start} onChange={(v) => set({ ...a, start: v })} />
              <TextField label="End (YYYY-MM)" value={a.end} onChange={(v) => set({ ...a, end: v })} />
              <SelectField label="Evidence" value={a.evidence} options={BASIS} onChange={(v) => set({ ...a, evidence: v as Activity["evidence"] })} />
              <TextArea label="Notes" value={a.notes} onChange={(v) => set({ ...a, notes: v })} rows={2} />
            </>
          )}
        />
        <CoursesPanel qualifications={current.qualifications} />

        <section className="ap-panel" aria-labelledby="general-readiness-title">
          <h2 id="general-readiness-title" className="ap-panel__title">
            General readiness
          </h2>
          <p className="ap-panel__subtitle">Items that apply to every application, such as degree recognition, a GRE result or certified employment hours.</p>
          <ReadinessTracker opportunityId={null} applicationId={null} />
        </section>
      </PlannerGate>
    </div>
  );
}
