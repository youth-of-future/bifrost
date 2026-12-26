import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Bookmark, GitCompareArrows, Trash } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { usePlannerActions } from "../planner/usePlannerActions";
import { PlannerGate } from "../components/planner/PlannerGate";
import { ActionNotice } from "../components/planner/ActionNotice";
import { EmptyState } from "../components/EmptyState";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { CheckboxField } from "../components/ui/Form";
import { IconButton } from "../components/Button";
import { STAGE_LABEL } from "../planner/logic";
import { STAGE_TONE } from "../planner/tones";
import type { ShortlistEntry } from "../planner/types";

/** The visitor's saved programmes and schemes. Entries whose catalogue id has disappeared are kept and flagged,
 * never deleted silently. */
export function Shortlist() {
  const state = useExplorerData();
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();

  const known = useMemo(() => {
    if (state.status !== "ready") return null;
    const m = new Map<string, { name: string; sub: string }>();
    state.data.programmes.forEach((p) => m.set(p.id, { name: p.name, sub: p.institution }));
    state.data.scholarships?.forEach((s) => m.set(s.id, { name: s.name, sub: s.provider }));
    return m;
  }, [state]);

  const entries = useMemo(
    () =>
      (index?.data.shortlist ?? [])
        .slice()
        .sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.labelSnapshot.localeCompare(b.labelSnapshot)),
    [index],
  );
  const compareCount = entries.filter((e) => e.compare && e.kind === "programme").length;

  function renderItem(e: ShortlistEntry) {
    const cat = known?.get(e.opportunityId);
    const orphan = known !== null && !cat;
    const apps = index?.applicationsById.get(e.opportunityId) ?? [];
    const to = `/${e.kind === "programme" ? "programmes" : "scholarships"}/${e.opportunityId}`;
    return (
      <li key={e.id} className="ap-card ap-shortitem">
        <div className="ap-shortitem__main">
          {orphan ? <span className="ap-shortitem__name">{e.labelSnapshot}</span> : <Link to={to} className="ap-shortitem__name">{cat?.name ?? e.labelSnapshot}</Link>}
          <p className="ap-muted-line">
            {e.kind === "programme" ? "Programme" : "Scholarship"} · {cat?.sub ?? "label saved when shortlisted"} {e.intake ? `· ${e.intake}` : ""}
          </p>
          <div className="ap-shortitem__tags">
            {e.priority !== null && <StatusIndicator tone="info" icon={null} variant="inline">Priority {e.priority}</StatusIndicator>}
            {orphan && <StatusIndicator tone="caution">No longer in the catalogue ({e.opportunityId}); kept</StatusIndicator>}
            {apps.map((a) => (
              <Link key={a.id} to={`/applications/${a.id}`}>
                <StatusIndicator tone={STAGE_TONE[a.stage]}>{STAGE_LABEL[a.stage]}</StatusIndicator>
              </Link>
            ))}
          </div>
          {e.reasons && <p className="ap-shortitem__reasons">{e.reasons}</p>}
        </div>
        <div className="ap-shortitem__side">
          {e.kind === "programme" && (
            <CheckboxField label="Compare" checked={e.compare} onChange={(v) => void save("shortlist", { ...e, compare: v }, v ? "Added to comparison." : "Removed from comparison.")} />
          )}
          <IconButton
            label={`Remove ${e.labelSnapshot} from shortlist`}
            icon={<Trash size={16} />}
            onClick={() => {
              if (window.confirm(`Remove “${e.labelSnapshot}” from your shortlist? Applications you recorded for it are kept.`)) void remove("shortlist", e.id, "Removed from your shortlist.");
            }}
          />
        </div>
      </li>
    );
  }

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header ap-page__header--row">
        <div>
          <h1 className="ap-page__title">My shortlist</h1>
          <p className="ap-page__lede">Saved in this browser only. Edit priority, reasons and funding routes in “My plan” on each programme or scholarship page.</p>
        </div>
        {compareCount >= 2 && (
          <Link to="/compare" className="ap-btn ap-btn--secondary">
            <span className="ap-btn__icon" aria-hidden="true"><GitCompareArrows size={16} /></span>
            Compare {compareCount}
          </Link>
        )}
      </div>
      <PlannerGate>
        <ActionNotice status={status} />
        {entries.length === 0 ? (
          <EmptyState
            icon={<Bookmark size={22} />}
            title="Your shortlist is empty"
            message="Use “Shortlist” on a programme or scholarship to save it here. Nothing is added for you."
            action={<Link className="ap-btn ap-btn--primary" to="/programmes">Explore programmes</Link>}
          />
        ) : (
          <>
            {(["programme", "scholarship"] as const).map((k) => {
              const list = entries.filter((e) => e.kind === k);
              if (!list.length) return null;
              return (
                <section key={k} aria-labelledby={`sl-${k}`} className="ap-section">
                  <h2 id={`sl-${k}`} className="ap-section__title num">
                    {k === "programme" ? "Programmes" : "Scholarships"} ({list.length})
                  </h2>
                  <ul role="list" className="ap-shortlist ap-ws-list">
                    {list.map(renderItem)}
                  </ul>
                </section>
              );
            })}
            {compareCount > 4 && <p className="ap-callout-line" data-tone="caution">{compareCount} programmes are marked for comparison; Compare shows the first four.</p>}
          </>
        )}
      </PlannerGate>
    </div>
  );
}
