import { Download, ExternalLink, GitCompareArrows, Info, TriangleExclamationPoint } from "lucide-react";
import { useDisplayTimeZone } from "../hooks/useDisplayTimeZone";
import { StatusIndicator } from "./ui/StatusIndicator";
import { CountryFlag } from "./ui/CountryFlag";
import { Button } from "./Button";
import { evidenceStatus } from "../data/evidence";
import { COVERAGE_LABEL, daysBetween } from "../data/catalogue";
import { formatIsoDate } from "../data/dates";
import {
  DEADLINE_CATEGORY_LABEL,
  ROUND_LABEL,
  eventCategory,
  localLabel,
  publishedLabel,
  relativeDays,
  roundKey,
  timeStatus,
  zoneQualification,
  zoneNoteSentence,
} from "../data/deadlines";
import type { EventContext } from "../data/deadlines";
import type { DeadlineEvent, ExplorerDataset } from "../types/explorer";
import { safeHref } from "../data/safeUrl";

const ROUND_HINT: Record<string, string> = {
  "full-scholarship": "The round in which full-scholarship applicants must apply.",
  "other-scholarship": "A round for another scholarship, fee waiver or funding scheme.",
  "self-funded": "The round for applicants paying their own way. It does not offer funding.",
  "admission-only": "A general admission deadline, not tied to a funding round and not a self-funded round. Funding, if any, is decided separately.",
  "not-stated": "The source does not say which funding round this date belongs to.",
  none: "This date is not classified as a funding round (for example documents, references or results).",
};

const ROUTE_LABEL: Record<string, string> = {
  "separate-application": "Separate application",
  automatic: "Considered automatically",
  "offer-required": "Offer required first",
  nomination: "Nomination required",
  unknown: "Route not stated",
};

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

interface DeadlineDetailProps {
  event: DeadlineEvent;
  context: EventContext;
  data: ExplorerDataset;
  today: string;
  /** Opens another event (used to jump between the two sides of a registered conflict). */
  onOpenEvent?: (id: string) => void;
  onExport?: () => void;
  /** Viewer's time zone; injectable for tests. */
  timeZone?: string | null;
}

/** Everything the catalogue knows about one deadline, with the limits of that knowledge stated plainly. */
export function DeadlineDetail({ event: e, context, data, today, onOpenEvent, onExport, timeZone }: DeadlineDetailProps) {
  const status = evidenceStatus(e.class);
  const ts = timeStatus(e);
  const qualifier = zoneQualification(e);
  const { zone: displayZone } = useDisplayTimeZone();
  const zone = timeZone === undefined ? displayZone : timeZone;
  const local = localLabel(e, zone ?? undefined);
  const round = roundKey(e);
  const scholarships = new Map((data.scholarships ?? []).map((s) => [s.id, s]));
  const programmes = new Map(data.programmes.map((p) => [p.id, p]));
  const others = e.conflict ? (data.deadlines ?? []).filter((o) => e.conflict!.withIds.includes(o.id)) : [];

  return (
    <div className="ap-detail">
      <div className="ap-detail__badges">
        <StatusIndicator tone="neutral" icon={null}>
          {DEADLINE_CATEGORY_LABEL[eventCategory(e)]}
        </StatusIndicator>
        <StatusIndicator tone={status.tone}>{status.label}</StatusIndicator>
        {e.conflict && (
          <StatusIndicator tone="problem" icon={<GitCompareArrows size={14} strokeWidth={2.25} />}>
            Official sources conflict
          </StatusIndicator>
        )}
      </div>

      {e.conflict && (
        <div className="ap-callout" data-tone="problem" role="note">
          <span className="ap-callout__icon" aria-hidden="true">
            <GitCompareArrows size={18} />
          </span>
          <div className="ap-callout__body">
            <p className="ap-callout__title">Unresolved conflict between official sources</p>
            <p className="ap-callout__text">{e.conflict.note}</p>
            {others.length > 0 && onOpenEvent && (
              <div className="ap-callout__actions">
                {others.map((o) => (
                  <Button key={o.id} size="sm" onClick={() => onOpenEvent(o.id)}>
                    Open the other date ({publishedLabel(o)})
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {e.reconciliation && (
        <p className="ap-callout-line" data-tone="info">
          Reconciled duplicate: {e.reconciliation} Both source statements are kept below
          {e.aliasIds?.length ? ` (earlier id ${e.aliasIds.join(", ")} still opens this entry)` : ""}.
        </p>
      )}

      <section className="ap-detail__section" aria-labelledby="dd-applies">
        <h3 id="dd-applies" className="ap-detail__h">
          Applies to
        </h3>
        <ul role="list" className="ap-detail__opps">
          {context.opportunities.map((o) => (
            <li key={o.id} className="ap-detail__opp">
              <span className="ap-detail__opp-name">{o.name}</span>
              <span className="ap-detail__opp-meta">
                <span>{o.kind === "programme" ? "Programme" : o.kind === "scholarship" ? "Scholarship" : "General procedure, not a listed programme"}</span>
                {o.institution && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{o.institution}</span>
                  </>
                )}
              </span>
              {o.countries.length > 0 && (
                <span className="ap-detail__opp-flags">
                  {o.countries
                    .filter((c) => c.toLowerCase() !== "unresolved")
                    .map((c) => (
                      <CountryFlag key={c} label={c} />
                    ))}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="ap-detail__section" aria-labelledby="dd-when">
        <h3 id="dd-when" className="ap-detail__h">
          When
        </h3>
        <dl className="ap-detail__dl">
          <div>
            <dt>As published</dt>
            <dd className="num">{publishedLabel(e)}</dd>
          </div>
          <div>
            <dt>Your time</dt>
            <dd className="num">
              {ts === "converted" && local
                ? local
                : ts === "date-only"
                  ? "Not applicable: no closing time is published, and none is assumed."
                  : "Not converted."}
            </dd>
          </div>
          <div>
            <dt>Days remaining</dt>
            <dd className="num">{relativeDays(daysBetween(today, e.localDate))}</dd>
          </div>
          {e.intake && (
            <div>
              <dt>Intake</dt>
              <dd>{e.intake}</dd>
            </div>
          )}
        </dl>
        {ts === "ambiguous-zone" && (
          <p className="ap-detail__warn">
            <TriangleExclamationPoint size={14} aria-hidden="true" />
            {zoneNoteSentence(e)} Read the time as published and confirm it on the official page.
          </p>
        )}
        {ts === "unrecognised-zone" && (
          <p className="ap-detail__warn">
            <TriangleExclamationPoint size={14} aria-hidden="true" />
            The source's time zone {e.timeZone ? `“${e.timeZone}”` : "is not stated, so it"} cannot be matched to a known offset,
            so no converted time is shown. Read the time as published.
          </p>
        )}
        {qualifier && (
          <p className="ap-detail__warn">
            <TriangleExclamationPoint size={14} aria-hidden="true" />
            The source's zone wording is qualified: “{qualifier}”. Converted times use the zone exactly as published; they are
            not corrected.
          </p>
        )}
        {ts === "converted" && (
          <p className="ap-detail__hint">
            <Info size={14} aria-hidden="true" />
            Converted with the catalogue's tested zone rules, including daylight-saving time. Day counts use calendar dates.
          </p>
        )}
      </section>

      <section className="ap-detail__section" aria-labelledby="dd-funding">
        <h3 id="dd-funding" className="ap-detail__h">
          Funding
        </h3>
        <p className="ap-detail__p">
          <strong>{ROUND_LABEL[round]}.</strong> {ROUND_HINT[round]}
        </p>
        {context.links.length > 0 && (
          <ul role="list" className="ap-detail__links">
            {context.links.map((l) => (
              <li key={l.id}>
                <span className="ap-detail__opp-name">{scholarships.get(l.scholarshipId)?.name ?? l.scholarshipId}</span>
                <span className="ap-detail__opp-meta">
                  <span>for {programmes.get(l.programmeId)?.name ?? l.programmeId}</span>
                  <span aria-hidden="true">·</span>
                  <span>{COVERAGE_LABEL[l.coverage as keyof typeof COVERAGE_LABEL] ?? "Coverage not stated"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ROUTE_LABEL[l.applicationRoute] ?? l.applicationRoute}</span>
                </span>
                {l.fundingStatus && <span className="ap-detail__small">Status as recorded: {l.fundingStatus}</span>}
                {l.uncertainty && <span className="ap-detail__small">Open question: {l.uncertainty}</span>}
              </li>
            ))}
          </ul>
        )}
        <p className="ap-detail__small">
          A deadline or a funding route is not an award, and says nothing about whether a particular applicant qualifies.
        </p>
      </section>

      <section className="ap-detail__section" aria-labelledby="dd-evidence">
        <h3 id="dd-evidence" className="ap-detail__h">
          Evidence
        </h3>
        <p className="ap-detail__p">
          <strong>{status.label}.</strong> {status.description}
        </p>
        <ul role="list" className="ap-detail__evidence">
          {e.evidence.map((ev) => (
            <li key={ev.claimId}>
              <span>{ev.verifiedOn ? `Checked ${formatIsoDate(ev.verifiedOn)}` : "Check date not recorded"}</span>
              {ev.sourceUrl && (
                <a className="ap-extlink" href={safeHref(ev.sourceUrl)} target="_blank" rel="noopener noreferrer">
                  {hostOf(ev.sourceUrl)}
                  <ExternalLink size={12} aria-hidden="true" />
                  {" "}<span className="visually-hidden">(opens in a new tab)</span>
                </a>
              )}
            </li>
          ))}
        </ul>
        <blockquote className="ap-detail__quote">
          <p>{e.description}</p>
          <footer>Wording recorded from the source</footer>
        </blockquote>
        <details className="ap-detail__ids">
          <summary>Source details</summary>
          <dl className="ap-detail__dl">
            <div>
              <dt>Deadline record</dt>
              <dd>
                <span className="ap-code">{e.id}</span>
              </dd>
            </div>
            <div>
              <dt>Claims</dt>
              <dd>
                {e.evidence.length ? e.evidence.map((ev) => <span key={ev.claimId} className="ap-code">{ev.claimId}</span>) : "None recorded"}
              </dd>
            </div>
            <div>
              <dt>Catalogue records</dt>
              <dd>
                {context.opportunities.map((o) => (
                  <span key={o.id} className="ap-code">
                    {o.id}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </details>
      </section>

      {onExport && (
        <div className="ap-detail__actions">
          <Button icon={<Download size={16} />} onClick={onExport}>
            Download this deadline (.ics)
          </Button>
          <p className="ap-detail__small">
            Saves a calendar file to your device with this date as published. Nothing is synced or sent anywhere.
          </p>
        </div>
      )}
    </div>
  );
}
