import { useState } from "react";
import { Pencil, Trash, X } from "lucide-react";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { newCourse } from "../../planner/records";
import { COURSE_MAPPING_STATUSES, EVIDENCE_BASIS } from "../../planner/types";
import type { CourseMapping, CourseRecord, Qualification } from "../../planner/types";
import { creditTotals } from "../../planner/readiness";
import { Button, IconButton } from "../Button";
import { StatusIndicator } from "../ui/StatusIndicator";
import { choices } from "../ui/choices";
import { FormGrid, SelectField, TextArea, TextField } from "../ui/Form";
import { ActionNotice } from "./ActionNotice";

const BASIS_LABEL: Record<string, string> = {
  "official-document": "Official document",
  "owner-confirmed": "Confirmed by you",
  cv: "From your CV",
  "third-party": "Third party",
  unverified: "Unverified",
  "not-recorded": "Not recorded",
};

const MAPPING_LABEL: Record<CourseMapping["status"], string> = {
  "owner-mapped": "Your mapping (not confirmed)",
  "institution-confirmed": "Confirmed by the institution",
  "institution-rejected": "Not accepted by the institution",
  unclear: "Unclear",
};

const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "requirement";
const list = (v: string | null) => (v ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);

/** Transcript courses in their own credit system, with your own mapping to programme requirements. Credits are
 * totalled per system only and never converted (Egyptian credit hours are not ECTS); only an institution can
 * confirm that a course meets a requirement. */
export function CoursesPanel({ qualifications }: { qualifications: Qualification[] }) {
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();
  const [draft, setDraft] = useState<CourseRecord | null>(null);
  const [mapDraft, setMapDraft] = useState<{ opportunityId: string; requirementText: string; status: CourseMapping["status"] }>({ opportunityId: "", requirementText: "", status: "owner-mapped" });
  if (!index) return null;
  const courses = [...index.data.courses].sort((a, b) => (a.term ?? "").localeCompare(b.term ?? "") || a.title.localeCompare(b.title));
  const totals = creditTotals(courses);
  const opportunities = index.data.shortlist.map((s) => ({ value: s.opportunityId, label: s.labelSnapshot }));
  const oppLabel = (id: string) => opportunities.find((o) => o.value === id)?.label ?? id;
  const qualLabel = (id: string | null) => (id ? (qualifications.find((q) => q.id === id)?.title ?? "Qualification no longer recorded") : null);

  function addMapping() {
    if (!draft || !mapDraft.opportunityId || !mapDraft.requirementText.trim()) return;
    const requirementKey = `user:${slug(mapDraft.requirementText)}`;
    if (draft.mappings.some((m) => m.opportunityId === mapDraft.opportunityId && m.requirementKey === requirementKey)) return;
    setDraft({ ...draft, mappings: [...draft.mappings, { opportunityId: mapDraft.opportunityId, requirementKey, requirementText: mapDraft.requirementText.trim(), status: mapDraft.status, basis: null }] });
    setMapDraft({ opportunityId: mapDraft.opportunityId, requirementText: "", status: "owner-mapped" });
  }

  const creditsInvalid = !!draft?.credits && (!draft.credits.amount.trim() || !draft.credits.system.trim());

  return (
    <section className="ap-panel" aria-labelledby="courses-title">
      <div className="ap-panel__header">
        <h2 id="courses-title" className="ap-panel__title">
          Courses and credits
        </h2>
        {!draft && (
          <Button size="sm" onClick={() => setDraft(newCourse({ title: "" }))}>
            Add course
          </Button>
        )}
      </div>
      <p className="ap-panel__subtitle">Courses as printed on your transcript. Credits stay in their own system; nothing is converted to ECTS or any other scale.</p>

      {draft && (
        <form
          className="ap-subpanel"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await save("courses", draft, "Course saved in this browser.")) setDraft(null);
          }}
        >
          <FormGrid>
            <TextField label="Course title as printed" required value={draft.title || null} onChange={(v) => setDraft({ ...draft, title: v ?? "" })} wide />
            <TextField label="Course code" value={draft.code} onChange={(v) => setDraft({ ...draft, code: v })} />
            <TextField label="Term" value={draft.term} onChange={(v) => setDraft({ ...draft, term: v })} placeholder="e.g. 2020 Fall" />
            <TextField
              label="Credits (amount)"
              value={draft.credits?.amount ?? null}
              inputMode="decimal"
              onChange={(v) => setDraft({ ...draft, credits: v ? { amount: v, system: draft.credits?.system ?? "" } : null })}
              hint="As printed. No conversion is made."
            />
            <TextField
              label="Credit system"
              value={draft.credits?.system ?? null}
              onChange={(v) => setDraft({ ...draft, credits: draft.credits ? { ...draft.credits, system: v ?? "" } : null })}
              placeholder="e.g. credit hours"
              error={creditsInvalid ? "Give both the amount and the credit system" : null}
            />
            <TextField label="Grade as printed" value={draft.gradeAsStated} onChange={(v) => setDraft({ ...draft, gradeAsStated: v })} />
            <TextField label="Your subject areas" value={draft.subjectAreas.join(", ") || null} onChange={(v) => setDraft({ ...draft, subjectAreas: list(v) })} hint="Comma-separated, your own grouping (e.g. mathematics, programming)." />
            <SelectField
              label="Qualification"
              value={draft.qualificationId}
              allowEmpty="Not linked"
              options={qualifications.map((q) => ({ value: q.id, label: q.title ?? "Untitled qualification" }))}
              onChange={(v) => setDraft({ ...draft, qualificationId: v || null })}
            />
            <SelectField label="Evidence" value={draft.evidence} options={choices(EVIDENCE_BASIS, BASIS_LABEL)} onChange={(v) => setDraft({ ...draft, evidence: v as CourseRecord["evidence"] })} />
            <TextArea label="Notes" value={draft.notes} onChange={(v) => setDraft({ ...draft, notes: v })} rows={2} />
          </FormGrid>

          <fieldset className="ap-subpanel ap-course__mappings">
            <legend className="ap-field__label">Mapping to programme requirements</legend>
            {draft.mappings.length > 0 && (
              <ul role="list" className="ap-rowlist">
                {draft.mappings.map((m) => (
                  <li key={`${m.opportunityId}|${m.requirementKey}`} className="ap-rowlist__item">
                    <span className="ap-rowlist__title">{m.requirementText}</span>
                    <span className="ap-muted-line">{oppLabel(m.opportunityId)}</span>
                    <SelectField
                      label="Mapping status"
                      value={m.status}
                      options={COURSE_MAPPING_STATUSES.map((s) => ({ value: s, label: MAPPING_LABEL[s] }))}
                      onChange={(v) => setDraft({ ...draft, mappings: draft.mappings.map((x) => (x === m ? { ...x, status: v as CourseMapping["status"] } : x)) })}
                    />
                    <IconButton label={`Remove mapping ${m.requirementText}`} size="sm" icon={<X size={16} />} onClick={() => setDraft({ ...draft, mappings: draft.mappings.filter((x) => x !== m) })} />
                  </li>
                ))}
              </ul>
            )}
            {opportunities.length === 0 ? (
              <p className="ap-muted-line">Shortlist a programme to map this course to its requirements.</p>
            ) : (
              <FormGrid>
                <SelectField label="Programme or scheme" value={mapDraft.opportunityId} allowEmpty="Choose" options={opportunities} onChange={(v) => setMapDraft({ ...mapDraft, opportunityId: v })} />
                <TextField label="Requirement" value={mapDraft.requirementText || null} onChange={(v) => setMapDraft({ ...mapDraft, requirementText: v ?? "" })} placeholder="e.g. 30 credits in mathematics" />
                <SelectField
                  label="Mapping status"
                  value={mapDraft.status}
                  options={COURSE_MAPPING_STATUSES.map((s) => ({ value: s, label: MAPPING_LABEL[s] }))}
                  onChange={(v) => setMapDraft({ ...mapDraft, status: v as CourseMapping["status"] })}
                />
                <div className="ap-inline-actions">
                  <Button type="button" size="sm" onClick={addMapping} disabled={!mapDraft.opportunityId || !mapDraft.requirementText.trim()}>
                    Add mapping
                  </Button>
                </div>
              </FormGrid>
            )}
          </fieldset>

          <div className="ap-inline-actions">
            <Button type="submit" size="sm" variant="primary" disabled={!draft.title.trim() || creditsInvalid}>
              Save course
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {courses.length === 0 && !draft ? (
        <p className="ap-muted-line">No courses recorded. Courses are optional; add the ones a programme's requirements refer to.</p>
      ) : (
        <ul role="list" className="ap-rowlist">
          {courses.map((c) => (
            <li key={c.id} className="ap-rowlist__item">
              <span className="ap-rowlist__title">
                {c.title}
                {c.code && <span className="ap-mono ap-muted-line"> {c.code}</span>}
              </span>
              <span className="num ap-muted-line">{c.credits ? `${c.credits.amount} ${c.credits.system}` : "credits not recorded"}</span>
              {c.gradeAsStated && <span className="ap-muted-line">Grade {c.gradeAsStated}</span>}
              {c.term && <span className="ap-muted-line">{c.term}</span>}
              {qualLabel(c.qualificationId) && <span className="ap-muted-line">{qualLabel(c.qualificationId)}</span>}
              {c.mappings.map((m) => (
                <StatusIndicator key={`${m.opportunityId}|${m.requirementKey}`} tone={m.status === "institution-confirmed" ? "ok" : m.status === "institution-rejected" ? "problem" : "neutral"} variant="inline">
                  {oppLabel(m.opportunityId)}: {m.requirementText} · {MAPPING_LABEL[m.status]}
                </StatusIndicator>
              ))}
              <span className="ap-rowlist__actions">
                <IconButton label={`Edit ${c.title}`} size="sm" icon={<Pencil size={16} />} onClick={() => setDraft(c)} />
                <IconButton label={`Delete ${c.title}`} size="sm" icon={<Trash size={16} />} onClick={() => window.confirm("Delete this course?") && void remove("courses", c.id, "Course deleted.")} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {courses.length > 0 && (
        <p className="ap-panel__note num">
          {totals.bySystem.length ? `Recorded credits: ${totals.bySystem.map((t) => `${t.amount} ${t.system} (${t.courses} course${t.courses === 1 ? "" : "s"})`).join("; ")}.` : "No numeric credits recorded."}
          {totals.withoutCredits ? ` ${totals.withoutCredits} course(s) without credits (unknown, not zero).` : ""}
          {totals.unparsed ? ` ${totals.unparsed} course(s) with a non-numeric credit value are not added.` : ""} Different credit systems are never added together or converted.
        </p>
      )}
      <ActionNotice status={status} />
    </section>
  );
}
