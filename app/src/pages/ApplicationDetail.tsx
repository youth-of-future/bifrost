import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Lock, Plus, Trash } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { useQueryState } from "../hooks/useQueryState";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { usePlannerActions } from "../planner/usePlannerActions";
import { PlannerGate } from "../components/planner/PlannerGate";
import { ActionNotice } from "../components/planner/ActionNotice";
import { TaskList } from "../components/planner/TaskList";
import { ExpenseList } from "../components/planner/ExpenseList";
import { RefereeRequestList } from "../components/planner/RefereeRequestList";
import { EligibilityReview } from "../components/planner/EligibilityReview";
import { ReadinessTracker } from "../components/planner/ReadinessTracker";
import { EmptyState } from "../components/EmptyState";
import { DeadlineItem } from "../components/DeadlineItem";
import { Button, IconButton } from "../components/Button";
import { Tabs } from "../components/ui/Tabs";
import type { TabSpec } from "../components/ui/Tabs";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { choices } from "../components/ui/choices";
import { FormGrid, SelectField, TextArea, TextField } from "../components/ui/Form";
import { APPLICATION_STAGES, FUNDING_DECISIONS, REQUIREMENT_CATEGORIES, REQUIREMENT_STATUSES } from "../planner/types";
import type { ApplicationRecord, ApplicationRequirement, ApplicationStage, FundingDecision, RequirementCategory, RequirementStatus } from "../planner/types";
import {
  REQUIREMENT_CATEGORY_LABEL,
  REQUIREMENT_STATUS_LABEL,
  STAGE_LABEL,
  applicationEvents,
  applicationReadiness,
  percent,
  suggestedRequirements,
} from "../planner/logic";
import { REQUIREMENT_TONE, STAGE_TONE } from "../planner/tones";
import { newRequirement, nowIso } from "../planner/records";
import { OBLIGATION_LABEL, buildContextIndex, compareEvents, obligationOf } from "../data/deadlines";
import { isoToday } from "../data/catalogue";
import { formatIsoDate } from "../data/dates";
import { COMPLETENESS_LABEL, programmeCompleteness, programmeRoutes } from "../data/insights";

type Tab = "overview" | "funding" | "requirements" | "deadlines" | "referees" | "tasks" | "costs" | "eligibility" | "readiness";

const DECISION_LABEL: Record<FundingDecision, string> = {
  "not-applied": "Not applied",
  applying: "Preparing application",
  applied: "Applied or selected in the application",
  awaiting: "Awaiting decision",
  awarded: "Awarded",
  "not-awarded": "Not awarded",
  declined: "Declined by you",
  unknown: "Unknown",
};

function RatioLine({ label, done, total, unknown }: { label: string; done: number; total: number; unknown: number }) {
  if (total === 0) return null;
  return (
    <div className="ap-ratio">
      <span className="ap-ratio__label">{label}</span>
      <span className="ap-meter" aria-hidden="true">
        <span style={{ width: `${Math.round((done / total) * 100)}%` }} />
      </span>
      <span className="ap-ratio__value num">
        {done} of {total}
        {unknown ? ` (${unknown} unknown)` : ""}
      </span>
    </div>
  );
}

export function ApplicationDetail() {
  return (
    <PlannerGate>
      <ApplicationDetailInner />
    </PlannerGate>
  );
}

function ApplicationDetailInner() {
  const { id = "" } = useParams();
  const state = useExplorerData();
  const index = usePlannerIndex();
  const qs = useQueryState();
  const navigate = useNavigate();
  const { save, apply, status } = usePlannerActions();
  const today = isoToday();
  const [routeDraft, setRouteDraft] = useState("");
  const [customRoute, setCustomRoute] = useState<string | null>(null);
  const [reqDraft, setReqDraft] = useState<{ label: string | null; category: RequirementCategory }>({ label: null, category: "document" });
  const [picked, setPicked] = useState<string[]>([]);

  const app = index?.data.applications.find((a) => a.id === id) ?? null;
  const cat = useMemo(() => {
    if (state.status !== "ready" || !app) return null;
    const programme = state.data.programmes.find((p) => p.id === app.opportunityId) ?? null;
    const scholarship = (state.data.scholarships ?? []).find((s) => s.id === app.opportunityId) ?? null;
    const schemes = programme ? programmeRoutes(state.data, programme).schemes : [];
    const selectedSchemes = (state.data.scholarships ?? []).filter((s) => app.fundingRoutes.some((r) => r.id === s.id));
    const events = applicationEvents(state.data, app).sort(compareEvents);
    return { programme, scholarship, schemes, selectedSchemes, events, ctx: buildContextIndex(state.data) };
  }, [state, app]);

  if (!index) return null;
  if (!app)
    return (
      <div className="ap-page ap-ws-page">
        <EmptyState title="Application not found" message="This application is not in this browser’s planner. It may have been deleted, or recorded in another browser." action={<Link className="ap-btn ap-btn--primary" to="/applications">My applications</Link>} />
      </div>
    );

  const readiness = applicationReadiness(app, index.data);
  const pct = percent(readiness.overall);
  const catalogueGaps = cat?.programme ? programmeCompleteness(cat.programme).filter((x) => x.state === "missing").map((x) => COMPLETENESS_LABEL[x.area]) : [];
  const suggestions = cat ? suggestedRequirements(cat.programme, cat.selectedSchemes, app) : [];
  const update = (patch: Partial<ApplicationRecord>, ok = "Application saved.") => save("applications", { ...app, ...patch }, ok);
  const orphan = state.status === "ready" && !cat?.programme && !cat?.scholarship;

  function setStage(stage: ApplicationStage) {
    if (stage === app!.stage) return;
    void update({ stage, stageHistory: [...app!.stageHistory, { stage, at: nowIso(), note: null }] }, `Stage changed to ${STAGE_LABEL[stage]}.`);
  }
  function setReq(r: ApplicationRequirement, patch: Partial<ApplicationRequirement>) {
    void update({ requirements: app!.requirements.map((x) => (x.id === r.id ? { ...x, ...patch } : x)) }, "Requirement saved.");
  }
  async function deleteApplication() {
    const linked = [
      ...index!.data.tasks.filter((t) => t.applicationId === app!.id).map((t) => ({ type: "put" as const, store: "tasks" as const, record: { ...t, applicationId: null, updatedAt: nowIso() } })),
      ...index!.data.expenses.filter((t) => t.applicationId === app!.id).map((t) => ({ type: "put" as const, store: "expenses" as const, record: { ...t, applicationId: null, updatedAt: nowIso() } })),
      ...index!.data.refereeRequests.filter((t) => t.applicationId === app!.id).map((t) => ({ type: "put" as const, store: "refereeRequests" as const, record: { ...t, applicationId: null, updatedAt: nowIso() } })),
      ...index!.data.assessments.filter((t) => t.applicationId === app!.id).map((t) => ({ type: "put" as const, store: "assessments" as const, record: { ...t, applicationId: null, updatedAt: nowIso() } })),
      // readiness items keep their programme or scheme id, so they stay visible on its workspace after unlinking
      ...index!.data.readiness.filter((t) => t.applicationId === app!.id).map((t) => ({ type: "put" as const, store: "readiness" as const, record: { ...t, applicationId: null, updatedAt: nowIso() } })),
    ];
    const msg = `Delete this application record? ${linked.length ? `${linked.length} linked task(s), expense(s), referee request(s), review(s) or readiness item(s) are kept and unlinked.` : ""} Export a backup first if you may need it.`;
    if (!window.confirm(msg)) return;
    if (await apply([...linked, { type: "delete", store: "applications", id: app!.id }], "Application deleted.")) navigate("/applications");
  }

  const tabs: TabSpec<Tab>[] = [
    { value: "overview", label: "Overview" },
    { value: "funding", label: `Funding (${app.fundingRoutes.length})` },
    { value: "requirements", label: `Requirements (${app.requirements.length})` },
    { value: "deadlines", label: "Deadlines" },
    { value: "referees", label: "Referees" },
    { value: "tasks", label: "Tasks" },
    { value: "costs", label: "Costs" },
    ...(cat?.programme ? [{ value: "eligibility" as const, label: "Eligibility" }] : []),
    { value: "readiness", label: "Readiness" },
  ];
  const tabParam = qs.text("tab") as Tab;
  const tab: Tab = tabs.some((t) => t.value === tabParam) ? tabParam : "overview";
  const routeOptions = (cat?.schemes ?? []).filter((s) => !app.fundingRoutes.some((r) => r.id === s.id));

  return (
    <div className="ap-page ap-profile ap-ws-page">
      <Link to="/applications" className="ap-backlink">
        <ArrowLeft size={16} aria-hidden="true" /> My applications
      </Link>
      <div className="ap-page__header ap-profile__header">
        <div>
          <h1 className="ap-page__title">{app.labelSnapshot}</h1>
          <p className="ap-profile__sub">
            {cat?.programme ? (
              <>
                <span>{cat.programme.institution}</span>
                {app.intake && <span className="num"> · {app.intake}</span>}{" "}
                <Link to={`/programmes/${app.opportunityId}`} className="ap-ws-sublink">
                  Programme page
                </Link>
              </>
            ) : cat?.scholarship ? (
              <>
                <span>{cat.scholarship.provider}</span>
                {app.intake && <span className="num"> · {app.intake}</span>}{" "}
                <Link to={`/scholarships/${app.opportunityId}`} className="ap-ws-sublink">
                  Scholarship page
                </Link>
              </>
            ) : (
              <>
                {app.opportunityId}
                {app.intake ? ` · ${app.intake}` : ""}
              </>
            )}
          </p>
          <div className="ap-profile__tags">
            <StatusIndicator tone={STAGE_TONE[app.stage]}>{STAGE_LABEL[app.stage]}</StatusIndicator>
            {orphan && <StatusIndicator tone="caution">Not in the current catalogue; your record is kept with its saved label</StatusIndicator>}
          </div>
        </div>
        <div className="ap-profile__actions">
          <label className="ap-select-wrap">
            <span className="ap-select-wrap__label">Stage</span>
            <select className="ap-select" value={app.stage} onChange={(e) => setStage(e.target.value as ApplicationStage)}>
              {APPLICATION_STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <ActionNotice status={status} />

      <section className="ap-panel ap-readiness" aria-labelledby="readiness-title">
        <div className="ap-readiness__head">
          <h2 id="readiness-title" className="ap-panel__title">
            Preparation readiness
          </h2>
          <span className="ap-readiness__pct num">{pct === null ? "No items yet" : `${pct}%`}</span>
        </div>
        <p className="ap-panel__subtitle">{readiness.explanation}</p>
        <p className="ap-panel__note">{readiness.limits}</p>
        {catalogueGaps.length > 0 && (
          <p className="ap-callout-line" data-tone="caution">
            Research for this programme is incomplete: the catalogue has not captured {catalogueGaps.join(", ").toLowerCase()}. Requirements in those areas may exist
            but cannot appear in this checklist until they are researched or you add them yourself.
          </p>
        )}
        <div className="ap-ratios">
          {REQUIREMENT_CATEGORIES.map((c) => (
            <RatioLine key={c} label={REQUIREMENT_CATEGORY_LABEL[c]} {...readiness.byCategory[c]} />
          ))}
          <RatioLine label="Referee requests" {...readiness.referees} />
          <RatioLine label="Tasks" {...readiness.tasks} />
        </div>
        {readiness.eligibility.total > 0 && (
          <p className="ap-muted-line num">
            Eligibility reviews: {readiness.eligibility.done} of {readiness.eligibility.total} areas appear satisfied
            {readiness.eligibility.mismatches ? `, ${readiness.eligibility.mismatches} possible mismatch(es)` : ""}. Reviews are shown separately and are not part of the readiness figure.
          </p>
        )}
      </section>

      <Tabs label="Application" tabs={tabs} value={tab} onChange={(v) => qs.update({ tab: v === "overview" ? null : v })}>
        {tab === "overview" && (
          <div className="ap-profile__grid">
            <section className="ap-panel">
              <h2 className="ap-panel__title">Details</h2>
              <OverviewForm key={app.updatedAt} app={app} onSave={(patch) => void update(patch)} />
            </section>
            <section className="ap-panel">
              <h2 className="ap-panel__title">Stage history</h2>
              <ol role="list" className="ap-history">
                {app.stageHistory
                  .slice()
                  .reverse()
                  .map((h, i) => (
                    <li key={`${h.at}-${i}`}>
                      <StatusIndicator tone={STAGE_TONE[h.stage]} variant="inline">
                        {STAGE_LABEL[h.stage]}
                      </StatusIndicator>
                      <span className="ap-muted-line num">{h.at.length > 10 ? formatIsoDate(h.at.slice(0, 10)) : formatIsoDate(h.at)}</span>
                      {h.note && <span className="ap-muted-line">{h.note}</span>}
                    </li>
                  ))}
              </ol>
              <div className="ap-danger-zone">
                <Button variant="danger" size="sm" icon={<Trash size={16} />} onClick={() => void deleteApplication()}>
                  Delete application record
                </Button>
              </div>
            </section>
          </div>
        )}

        {tab === "funding" && (
          <section className="ap-panel">
            <h2 className="ap-panel__title">Funding routes for this application</h2>
            <p className="ap-panel__subtitle">Selecting or applying for a route is not an award. Record a decision only when you receive one.</p>
            {app.fundingRoutes.length === 0 ? (
              <p className="ap-muted-line">No funding route recorded.</p>
            ) : (
              <ul role="list" className="ap-rowlist">
                {app.fundingRoutes.map((r, i) => (
                  <li key={`${r.id ?? r.label}-${i}`} className="ap-rowlist__item">
                    {r.id ? (
                      <Link to={`/scholarships/${r.id}`} className="ap-rowlist__title">
                        {r.label}
                      </Link>
                    ) : (
                      <span className="ap-rowlist__title">
                        {r.label} <span className="ap-muted-line">(not in the catalogue)</span>
                      </span>
                    )}
                    <label className="ap-select-wrap ap-select-wrap--field">
                      <span className="visually-hidden">Decision for {r.label}</span>
                      <select
                        className="ap-select"
                        value={r.decision}
                        onChange={(e) => void update({ fundingRoutes: app.fundingRoutes.map((x, j) => (j === i ? { ...x, decision: e.target.value as FundingDecision } : x)) }, "Funding route saved.")}
                      >
                        {FUNDING_DECISIONS.map((d) => (
                          <option key={d} value={d}>
                            {DECISION_LABEL[d]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {r.notes && <span className="ap-muted-line">{r.notes}</span>}
                    <IconButton label={`Remove ${r.label}`} size="sm" icon={<Trash size={16} />} onClick={() => window.confirm(`Remove ${r.label} from this application?`) && void update({ fundingRoutes: app.fundingRoutes.filter((_, j) => j !== i) }, "Funding route removed.")} />
                  </li>
                ))}
              </ul>
            )}
            <div className="ap-subpanel ap-addform">
              <FormGrid>
                {routeOptions.length > 0 && (
                  <SelectField label="Add a linked scheme" value={routeDraft} allowEmpty="Choose a scheme" options={routeOptions.map((s) => ({ value: s.id, label: s.name }))} onChange={setRouteDraft} />
                )}
                <TextField label="Or add a route not in the catalogue" value={customRoute} onChange={setCustomRoute} />
              </FormGrid>
              <Button
                size="sm"
                icon={<Plus size={16} />}
                disabled={!routeDraft && !customRoute}
                onClick={() => {
                  const add = routeDraft
                    ? { id: routeDraft, label: routeOptions.find((s) => s.id === routeDraft)?.name ?? routeDraft, decision: "not-applied" as const, notes: null }
                    : { id: null, label: customRoute!, decision: "not-applied" as const, notes: null };
                  void update({ fundingRoutes: [...app.fundingRoutes, add] }, "Funding route added.");
                  setRouteDraft("");
                  setCustomRoute(null);
                }}
              >
                Add route
              </Button>
            </div>
          </section>
        )}

        {tab === "requirements" && (
          <div className="ap-profile__stack">
            <section className="ap-panel">
              <h2 className="ap-panel__title">Requirements checklist</h2>
              {app.requirements.length === 0 ? (
                <p className="ap-muted-line">No requirements recorded. Add your own or pick from the suggestions below.</p>
              ) : (
                REQUIREMENT_CATEGORIES.map((c) => {
                  const items = app.requirements.filter((r) => r.category === c);
                  if (!items.length) return null;
                  return (
                    <div key={c} className="ap-reqgroup">
                      <h3 className="ap-subtitle">{REQUIREMENT_CATEGORY_LABEL[c]}</h3>
                      <ul role="list" className="ap-rowlist">
                        {items.map((r) => (
                          <li key={r.id} className="ap-rowlist__item">
                            <span className="ap-rowlist__title">{r.label}</span>
                            {r.origin === "catalogue" && <span className="ap-muted-line">from catalogue{r.sourceRefs.length ? ` (${r.sourceRefs.slice(0, 3).join(", ")})` : ""}</span>}
                            <StatusIndicator tone={REQUIREMENT_TONE[r.status]} variant="inline">
                              {REQUIREMENT_STATUS_LABEL[r.status]}
                            </StatusIndicator>
                            <label className="ap-select-wrap ap-select-wrap--field">
                              <span className="visually-hidden">Status of {r.label}</span>
                              <select className="ap-select" value={r.status} onChange={(e) => setReq(r, { status: e.target.value as RequirementStatus })}>
                                {REQUIREMENT_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {REQUIREMENT_STATUS_LABEL[s]}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <IconButton label={`Remove ${r.label}`} size="sm" icon={<Trash size={16} />} onClick={() => window.confirm(`Remove “${r.label}”?`) && void update({ requirements: app.requirements.filter((x) => x.id !== r.id) }, "Requirement removed.")} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
              <form
                className="ap-subpanel ap-addform"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reqDraft.label) return;
                  void update({ requirements: [...app.requirements, newRequirement({ category: reqDraft.category, label: reqDraft.label })] }, "Requirement added.");
                  setReqDraft((d) => ({ ...d, label: null }));
                }}
              >
                <FormGrid>
                  <TextField label="New requirement" value={reqDraft.label} onChange={(v) => setReqDraft((d) => ({ ...d, label: v }))} />
                  <SelectField label="Category" value={reqDraft.category} options={choices(REQUIREMENT_CATEGORIES, REQUIREMENT_CATEGORY_LABEL)} onChange={(v) => setReqDraft((d) => ({ ...d, category: v as RequirementCategory }))} />
                </FormGrid>
                <Button type="submit" size="sm" variant="primary" disabled={!reqDraft.label}>
                  Add requirement
                </Button>
              </form>
            </section>
            {suggestions.length > 0 && (
              <section className="ap-panel">
                <h2 className="ap-panel__title">Suggestions from the catalogue</h2>
                <p className="ap-panel__subtitle">Based on this programme’s recorded requirements and the funding routes you selected. Nothing is added until you choose.</p>
                <ul role="list" className="ap-suggestions">
                  {suggestions.map((s) => (
                    <li key={s.label}>
                      <label className="ap-checkline">
                        <input type="checkbox" className="ap-checkbox" checked={picked.includes(s.label)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, s.label] : p.filter((x) => x !== s.label)))} />
                        <span>
                          {s.label} <span className="ap-muted-line">· {REQUIREMENT_CATEGORY_LABEL[s.category]}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  disabled={!picked.length}
                  onClick={() => {
                    void update({ requirements: [...app.requirements, ...suggestions.filter((s) => picked.includes(s.label))] }, `${picked.length} requirement(s) added.`);
                    setPicked([]);
                  }}
                >
                  Add {picked.length || ""} selected
                </Button>
              </section>
            )}
          </div>
        )}

        {tab === "deadlines" && (
          <section className="ap-panel">
            <h2 className="ap-panel__title">Official catalogue dates</h2>
            <p className="ap-panel__subtitle">For this opportunity and the funding routes you selected. Your own targets are listed under Tasks and never replace these dates.</p>
            {!cat || cat.events.length === 0 ? (
              <p className="ap-muted-line">No catalogue dates for this application.</p>
            ) : (
              <ol role="list" className="ap-deadlines">
                {cat.events.map((e) => (
                  <li key={e.id} data-passed={e.localDate < today ? "true" : undefined}>
                    <p className="ap-obligation">{OBLIGATION_LABEL[obligationOf(e)]}</p>
                    <DeadlineItem event={e} context={cat.ctx(e)} today={today} />
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {tab === "referees" && (
          <section className="ap-panel">
            <h2 className="ap-panel__title">Referee requests</h2>
            <RefereeRequestList filter={(r) => r.applicationId === app.id} defaults={{ applicationId: app.id }} />
          </section>
        )}

        {tab === "tasks" && (
          <section className="ap-panel">
            <h2 className="ap-panel__title">Tasks and personal targets</h2>
            <TaskList filter={(t) => t.applicationId === app.id} defaults={{ applicationId: app.id, opportunityId: app.opportunityId }} emptyText="No open tasks for this application." />
          </section>
        )}

        {tab === "costs" && (
          <section className="ap-panel">
            <h2 className="ap-panel__title">Costs</h2>
            <ExpenseList filter={(e) => e.applicationId === app.id} defaults={{ applicationId: app.id, opportunityId: app.opportunityId }} emptyText="No costs recorded for this application." />
          </section>
        )}

        {tab === "eligibility" && cat?.programme && (
          <section className="ap-panel">
            <h2 className="ap-panel__title">Eligibility review for this application</h2>
            <EligibilityReview programme={cat.programme} routes={cat.selectedSchemes} applicationId={app.id} />
          </section>
        )}

        {tab === "readiness" && (
          <section className="ap-panel">
            <h2 className="ap-panel__title">Readiness for this application</h2>
            <ReadinessTracker opportunityId={app.opportunityId} applicationId={app.id} />
          </section>
        )}
      </Tabs>
    </div>
  );
}

function OverviewForm({ app, onSave }: { app: ApplicationRecord; onSave: (patch: Partial<ApplicationRecord>) => void }) {
  const [d, setD] = useState({ intake: app.intake, submittedOn: app.submittedOn, decisionOn: app.decisionOn, officialUrl: app.officialUrl, portalReference: app.portalReference, notes: app.notes });
  const dirty = JSON.stringify(d) !== JSON.stringify({ intake: app.intake, submittedOn: app.submittedOn, decisionOn: app.decisionOn, officialUrl: app.officialUrl, portalReference: app.portalReference, notes: app.notes });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(d);
      }}
    >
      <FormGrid>
        <TextField label="Intake" value={d.intake} onChange={(v) => setD((x) => ({ ...x, intake: v }))} />
        <TextField label="Submitted on" type="date" value={d.submittedOn} onChange={(v) => setD((x) => ({ ...x, submittedOn: v }))} hint="Leave empty if not submitted or not known." />
        <TextField label="Decision received on" type="date" value={d.decisionOn} onChange={(v) => setD((x) => ({ ...x, decisionOn: v }))} />
        <TextField label="Application portal link" type="url" value={d.officialUrl} onChange={(v) => setD((x) => ({ ...x, officialUrl: v }))} />
        <TextField
          label="Application reference (private)"
          value={d.portalReference}
          onChange={(v) => setD((x) => ({ ...x, portalReference: v }))}
          hint="Kept only in this browser and in backups you save. Never shown in shared exports or calendar files."
          wide
        />
        <TextArea label="Notes" value={d.notes} onChange={(v) => setD((x) => ({ ...x, notes: v }))} />
      </FormGrid>
      <div className="ap-inline-actions">
        <Button type="submit" size="sm" variant="primary" disabled={!dirty} icon={<Lock size={16} />}>
          Save details
        </Button>
      </div>
    </form>
  );
}
