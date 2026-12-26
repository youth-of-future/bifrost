import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { useQueryState } from "../hooks/useQueryState";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { PlannerGate } from "../components/planner/PlannerGate";
import { EmptyState } from "../components/EmptyState";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { ACTIVE_STAGES, STAGE_LABEL, applicationEvents, applicationReadiness, percent } from "../planner/logic";
import { STAGE_TONE } from "../planner/tones";
import { isoToday } from "../data/catalogue";
import { formatIsoDate } from "../data/dates";

type Scope = "active" | "all";

/** Applications the visitor recorded. Readiness always names its denominator; it is not a chance of admission. */
export function Applications() {
  const state = useExplorerData();
  const index = usePlannerIndex();
  const qs = useQueryState();
  const scope: Scope = qs.text("scope") === "all" ? "all" : "active";
  const today = isoToday();

  const rows = useMemo(() => {
    if (!index) return [];
    return index.data.applications
      .filter((a) => scope === "all" || ACTIVE_STAGES.includes(a.stage))
      .map((a) => {
        const events = state.status === "ready" ? applicationEvents(state.data, a).filter((e) => e.localDate >= today && e.obligation !== "results") : [];
        const next = events.sort((x, y) => x.localDate.localeCompare(y.localDate))[0] ?? null;
        const known = state.status === "ready" ? state.data.programmes.some((p) => p.id === a.opportunityId) || (state.data.scholarships ?? []).some((s) => s.id === a.opportunityId) : true;
        return { a, r: applicationReadiness(a, index.data), next, known };
      })
      .sort((x, y) => (x.next?.localDate ?? "9999").localeCompare(y.next?.localDate ?? "9999") || x.a.labelSnapshot.localeCompare(y.a.labelSnapshot));
  }, [index, state, scope, today]);

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header ap-page__header--row">
        <div>
          <h1 className="ap-page__title">My applications</h1>
          <p className="ap-page__lede">Start an application from “My plan” on a programme or scholarship page. Records stay in this browser.</p>
        </div>
        <SegmentedControl<Scope>
          label="Applications shown"
          size="sm"
          value={scope}
          onChange={(v) => qs.update({ scope: v === "all" ? "all" : null })}
          options={[
            { value: "active", label: "Active" },
            { value: "all", label: "All" },
          ]}
        />
      </div>
      <PlannerGate>
        {rows.length === 0 ? (
          <EmptyState
            icon={<ClipboardList size={22} />}
            title={scope === "active" && (index?.data.applications.length ?? 0) > 0 ? "No active applications" : "No applications recorded"}
            message="Applications are never created for you. Open a programme or scholarship page, go to “My plan”, then choose “Start an application record”."
            action={<Link className="ap-btn ap-btn--primary" to="/programmes">Explore programmes</Link>}
          />
        ) : (
          <ul role="list" className="ap-applist ap-ws-list">
            {rows.map(({ a, r, next, known }) => {
              const pct = percent(r.overall);
              return (
                <li key={a.id} className="ap-card ap-appcard">
                  <div className="ap-appcard__main">
                    <Link to={`/applications/${a.id}`} className="ap-appcard__name">
                      {a.labelSnapshot}
                    </Link>
                    <p className="ap-muted-line">
                      {a.kind === "programme" ? "Programme" : "Scholarship"}
                      {a.intake ? ` · ${a.intake}` : ""}
                      {a.submittedOn ? ` · submitted ${formatIsoDate(a.submittedOn)}` : ""}
                    </p>
                    <div className="ap-appcard__tags">
                      <StatusIndicator tone={STAGE_TONE[a.stage]}>{STAGE_LABEL[a.stage]}</StatusIndicator>
                      {!known && <StatusIndicator tone="caution">Not in the current catalogue; kept</StatusIndicator>}
                      {a.fundingRoutes.length > 0 && <span className="ap-muted-line num">{a.fundingRoutes.length} funding route{a.fundingRoutes.length === 1 ? "" : "s"}</span>}
                    </div>
                  </div>
                  <div className="ap-appcard__side">
                    <div className="ap-meter" aria-hidden="true">
                      <span style={{ width: `${pct ?? 0}%` }} />
                    </div>
                    <p className="ap-appcard__ready num">{pct === null ? "No preparation items yet" : `${r.overall.done} of ${r.overall.total} items ready`}</p>
                    <p className="ap-muted-line num">{next ? `Next official date ${formatIsoDate(next.localDate)}` : "No upcoming official date"}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </PlannerGate>
    </div>
  );
}
