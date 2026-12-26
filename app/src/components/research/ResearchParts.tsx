import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { safeHref } from "../../data/safeUrl";
import { DECISION_LABEL, LEGAL_STATUS_LABEL, domainOf, humanize } from "../../data/research";
import type { CorrectionItem, DeadlineEvidence } from "../../types/research";
import { StatusIndicator } from "../ui/StatusIndicator";
import type { StatusTone } from "../ui/StatusIndicator";

/** A collapsible research section. Closed by default so long evidence never forms a wall of text; the count says what
 * is inside before it is opened. */
export function ResearchBlock({ title, count, note, children, open }: { title: string; count?: number; note?: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details className="ap-rblock" open={open}>
      <summary className="ap-rblock__summary">
        <span className="ap-rblock__title">{title}</span>
        {count !== undefined && <span className="ap-rblock__count num">{count}</span>}
      </summary>
      <div className="ap-rblock__body">
        {note && <p className="ap-panel__note">{note}</p>}
        {children}
      </div>
    </details>
  );
}

/** Official public sources only (the generator drops anything local or private). */
export function SourceLinks({ urls, max = 4 }: { urls?: string[]; max?: number }) {
  if (!urls?.length) return <span className="ap-muted-line">No public source link recorded</span>;
  return (
    <span className="ap-rsources">
      {urls.slice(0, max).map((u) => (
        <a key={u} className="ap-extlink" href={safeHref(u)} target="_blank" rel="noreferrer noopener">
          {domainOf(u)} <ExternalLink size={12} aria-hidden="true" />
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      ))}
      {urls.length > max && <span className="ap-muted-line">+{urls.length - max} more</span>}
    </span>
  );
}

export function Provenance({ verifiedOn, status, sources, extra }: { verifiedOn?: string; status?: string; sources?: string[]; extra?: ReactNode }) {
  return (
    <div className="ap-fact__meta">
      {status && <span className="ap-rstatus">{status}</span>}
      {verifiedOn && <span>Checked {verifiedOn}</span>}
      {extra}
      <SourceLinks urls={sources} />
    </div>
  );
}

function show(v: unknown): ReactNode {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return <span className="num">{v.toLocaleString("en-GB", { maximumFractionDigits: 2 })}</span>;
  if (Array.isArray(v)) {
    const parts = v.map((x) => (typeof x === "object" && x !== null ? JSON.stringify(x) : String(x))).filter(Boolean);
    if (!parts.length) return null;
    if (parts.length === 1) return parts[0];
    return (
      <ul className="ap-fact__items">
        {parts.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
    );
  }
  if (typeof v === "object") {
    const rows = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== null && x !== undefined && x !== "");
    if (!rows.length) return null;
    return rows.map(([k, x]) => `${humanize(k)}: ${typeof x === "object" ? JSON.stringify(x) : String(x)}`).join("; ");
  }
  return String(v);
}

const SKIP = new Set(["sources", "verifiedOn", "status", "id", "schemeKey", "programmeIds", "scholarshipIds", "legalStatus"]);
const LEGAL_TONE: Record<string, StatusTone> = { current: "ok", "enacted-future": "info", proposed: "caution", historical: "neutral", conflicting: "problem", unresolved: "neutral" };

/** Generic evidence records: a title field, then the remaining fields in the given order (unknown fields last,
 * humanised). Empty values are not shown and are never read as "no" or zero. */
export function RecordList({ items, titleKey, fields, labels }: { items: Record<string, unknown>[]; titleKey?: string; fields?: string[]; labels?: Record<string, string> }) {
  if (!items.length) return null;
  return (
    <ul className="ap-facts" role="list">
      {items.map((it, idx) => {
        const keys = [...(fields ?? []), ...Object.keys(it).filter((k) => !(fields ?? []).includes(k))].filter((k) => k !== titleKey && !SKIP.has(k));
        const rows = keys.map((k) => [k, show(it[k])] as const).filter(([, v]) => v !== null);
        const legal = typeof it.legalStatus === "string" ? it.legalStatus : null;
        return (
          <li key={String(it.id ?? idx)} className="ap-fact">
            {(titleKey || legal) && (
              <div className="ap-fact__head">
                {titleKey && <span className="ap-fact__attr">{show(it[titleKey]) ?? "Untitled record"}</span>}
                {legal && (
                  <StatusIndicator tone={LEGAL_TONE[legal] ?? "neutral"} variant="inline">
                    {LEGAL_STATUS_LABEL[legal] ?? humanize(legal)}
                  </StatusIndicator>
                )}
              </div>
            )}
            {rows.length > 0 && (
              <dl className="ap-fact__kv">
                {rows.map(([k, v]) => (
                  <div key={k} className="ap-fact__kvrow">
                    <dt>{labels?.[k] ?? humanize(k)}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            <Provenance verifiedOn={it.verifiedOn as string | undefined} status={it.status as string | undefined} sources={it.sources as string[] | undefined} />
          </li>
        );
      })}
    </ul>
  );
}

const DECISION_TONE: Record<string, StatusTone> = { promote: "ok", linked: "ok", "matches-existing": "info", evidence: "neutral" };

/** Dated observations from DOT-06-10, with what the integration did with each. Evidence-only rows are never deadlines. */
export function DeadlineEvidenceTable({ items }: { items: DeadlineEvidence[] }) {
  if (!items.length) return null;
  return (
    <div className="ap-table-wrap">
      <table className="ap-table ap-table--compact">
        <caption className="ap-table__caption">
          Observed dates as the research recorded them. A time is shown only with its published zone; nothing here records anything you have done.
        </caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">What</th>
            <th scope="col">Treatment</th>
            <th scope="col">Evidence</th>
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.group}>
              <td className="num">
                {d.date ?? "—"}
                {d.time && (
                  <span className="ap-muted-line">
                    {" "}
                    {d.time} {d.zone ?? "(zone not stated)"}
                  </span>
                )}
                {d.dateOnly && !d.time && <span className="ap-muted-line"> date only</span>}
              </td>
              <td>
                {d.type ?? "—"}
                {d.notes?.length ? <span className="ap-muted-line"> · {d.notes[0]}</span> : null}
              </td>
              <td>
                <StatusIndicator tone={DECISION_TONE[d.decision ?? ""] ?? "neutral"} variant="inline">
                  {DECISION_LABEL[d.decision ?? ""] ?? d.decision ?? "Not classified"}
                </StatusIndicator>
                {d.decision === "evidence" && d.reason && <span className="ap-muted-line"> · {d.reason}</span>}
              </td>
              <td>
                <span className="ap-muted-line">{[d.statuses?.[0], d.verifiedOn && `checked ${d.verifiedOn}`].filter(Boolean).join(" · ")}</span>{" "}
                <SourceLinks urls={d.sources} max={2} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Corrections and conflicts are shown next to the record they concern; none is applied automatically. */
export function CorrectionList({ items }: { items: CorrectionItem[] }) {
  if (!items.length) return null;
  return (
    <RecordList
      items={items as Record<string, unknown>[]}
      titleKey="field"
      fields={["original", "old", "new", "reason", "intake", "effective", "treatment", "resolution", "assignment"]}
      labels={{ original: "Earlier evidence", old: "Earlier evidence", new: "Newer evidence", treatment: "Proposed treatment", resolution: "Resolution status" }}
    />
  );
}
