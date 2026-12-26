import { useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardPlus, Lock } from "lucide-react";
import type { CatalogueScholarship, Programme } from "../../types/explorer";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { STAGE_LABEL, applicationReadiness } from "../../planner/logic";
import { STAGE_TONE } from "../../planner/tones";
import { planRecord } from "../../data/profileView";
import { Button } from "../Button";
import { StatusIndicator } from "../ui/StatusIndicator";
import { OpportunityWorkspace } from "../planner/OpportunityWorkspace";
import { ActionNotice } from "../planner/ActionNotice";
import { PlannerGate } from "../planner/PlannerGate";
import { ProfileSection, SectionLink } from "./ProfileShell";
import { useStartApplication } from "./usePlan";

export const MY_PLAN_ID = "my-plan";

const PrivateTag = () => (
  <span className="ap-plan__private">
    <Lock size={14} aria-hidden="true" />
    This browser only
  </span>
);

/** A short summary of what the visitor has saved for this programme or scheme, beside the sections on wide screens
 * and above them on narrow ones. Not shown at all when nothing is saved: the "My plan" section then offers the first
 * step instead. */
export function MyPlanSummary({ id }: { id: string }) {
  const index = usePlannerIndex();
  if (!index) return null;
  const plan = planRecord(id, index.data);
  if (!plan.hasRecord) return null;
  const firstApp = plan.applications[0];
  return (
    <section className="ap-plan ap-plan--summary" aria-labelledby="plan-summary-title">
      <div className="ap-plan__head">
        <h2 id="plan-summary-title" className="ap-plan__title">
          My plan at a glance
        </h2>
        <PrivateTag />
      </div>
      <dl className="ap-plan__facts">
        <div>
          <dt>Shortlist</dt>
          <dd>{plan.shortlist ? `Shortlisted${plan.shortlist.priority !== null ? `, priority ${plan.shortlist.priority}` : ""}` : "Not shortlisted"}</dd>
        </div>
        {plan.applications.map((a) => {
          const r = applicationReadiness(a, index.data);
          return (
            <div key={a.id}>
              <dt>{a.intake ? `${a.intake} application` : "Application"}</dt>
              <dd className="ap-plan__app">
                <StatusIndicator tone={STAGE_TONE[a.stage]}>{STAGE_LABEL[a.stage]}</StatusIndicator>
                {r.overall.total > 0 && (
                  <span className="ap-muted-line num">
                    {r.overall.done} of {r.overall.total} items ready
                  </span>
                )}
              </dd>
            </div>
          );
        })}
        {plan.readinessCount > 0 && (
          <div>
            <dt>Readiness</dt>
            <dd className="num">
              {plan.readinessCount} item{plan.readinessCount === 1 ? "" : "s"} you track
            </dd>
          </div>
        )}
        {plan.assessmentCount > 0 && (
          <div>
            <dt>Eligibility review</dt>
            <dd className="num">
              {plan.assessmentCount} area{plan.assessmentCount === 1 ? "" : "s"} reviewed by you
            </dd>
          </div>
        )}
      </dl>
      <div className="ap-plan__actions">
        {firstApp && (
          <Link className="ap-btn ap-btn--primary ap-btn--sm" to={`/applications/${firstApp.id}`}>
            Open application
          </Link>
        )}
        <SectionLink id={MY_PLAN_ID} className="ap-btn ap-btn--secondary ap-btn--sm">
          Edit my plan
        </SectionLink>
      </div>
    </section>
  );
}

function FirstStep({ id, kind, label, intake, routes, onOpen }: { id: string; kind: "programme" | "scholarship"; label: string; intake: string | null; routes: CatalogueScholarship[]; onOpen: () => void }) {
  const { start, status } = useStartApplication({ id, kind, label, intake, routes });
  return (
    <div className="ap-plan__empty">
      <p>
        Nothing is saved for this {kind} in this browser yet. Shortlist it at the top of the page to keep a priority and notes, or start an application record to
        track requirements, referees and costs.
      </p>
      <div className="ap-plan__actions">
        <Button size="sm" variant="primary" icon={<ClipboardPlus size={16} />} onClick={() => void start()}>
          Start an application record
        </Button>
        <Button size="sm" variant="secondary" onClick={onOpen}>
          {kind === "programme" ? "Review eligibility and readiness" : "Track readiness"}
        </Button>
      </div>
      <ActionNotice status={status} />
    </div>
  );
}

/** "My plan": the visitor's own record for this programme or scheme (shortlist entry, applications, eligibility review,
 * readiness), private to this browser. When nothing is saved it is reduced to the first step. */
export function MyPlanSection({ id, kind, label, intake, programme, routes }: { id: string; kind: "programme" | "scholarship"; label: string; intake: string | null; programme: Programme | null; routes: CatalogueScholarship[] }) {
  const index = usePlannerIndex();
  const [open, setOpen] = useState(false);
  const has = index ? planRecord(id, index.data).hasRecord : false;
  return (
    <ProfileSection id={MY_PLAN_ID} title="My plan" count={<PrivateTag />} className="ap-psec--plan">
      <PlannerGate>
        {index &&
          (has || open ? (
            <OpportunityWorkspace id={id} kind={kind} label={label} intake={intake} programme={programme} routes={routes} />
          ) : (
            <FirstStep id={id} kind={kind} label={label} intake={intake} routes={routes} onOpen={() => setOpen(true)} />
          ))}
      </PlannerGate>
    </ProfileSection>
  );
}
