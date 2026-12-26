import type { Programme } from "../types/explorer";
import { StatusIndicator } from "./ui/StatusIndicator";
import type { StatusTone } from "./ui/StatusIndicator";

/** Document requirement states, kept distinct (AP-07.1 brief §8A E): unknown is never read as optional or not required. */
const DOC_STATES: { status: string; label: string; tone: StatusTone; note?: string }[] = [
  { status: "Required", label: "Required", tone: "info" },
  { status: "Conditional", label: "Conditional", tone: "caution", note: "required only in some cases; see the application statements" },
  { status: "Optional", label: "Optional", tone: "neutral" },
  { status: "Not required", label: "Not required", tone: "ok" },
  { status: "Unknown", label: "Not established", tone: "neutral", note: "not yet researched; this is not the same as optional or not required" },
];

/** A programme's document requirements grouped by state: a compact status list instead of one truncated badge per row.
 * These are the programme's requirements only; the visitor's own document readiness lives in the planner. */
export function DocumentRequirements({ docs }: { docs: Programme["documentRequirements"] }) {
  const known = new Set(DOC_STATES.map((s) => s.status));
  const groups = [
    ...DOC_STATES.map((s) => ({ ...s, items: docs.filter((d) => d.status === s.status).map((d) => d.type) })),
    // a status the app does not know yet is shown as recorded, never folded into another state
    ...[...new Set(docs.map((d) => d.status).filter((st) => !known.has(st)))].map((st) => ({
      status: st, label: st, tone: "neutral" as StatusTone, note: undefined, items: docs.filter((d) => d.status === st).map((d) => d.type),
    })),
  ].filter((g) => g.items.length > 0);
  return (
    <dl className="ap-docgroups">
      {groups.map((g) => (
        <div key={g.status} className="ap-docgroups__group" data-status={g.status}>
          <dt>
            <StatusIndicator tone={g.tone} variant="inline">
              {g.label} <span className="num">({g.items.length})</span>
            </StatusIndicator>
            {g.note && <span className="ap-docgroups__note">{g.note}</span>}
          </dt>
          <dd>
            <ul role="list" className="ap-docgroups__items">
              {g.items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  );
}
