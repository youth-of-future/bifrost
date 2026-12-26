import type { ReactNode } from "react";
import { CalendarClock, GitCompareArrows, TriangleExclamationPoint } from "lucide-react";
import { DateMarker } from "./ui/DateMarker";
import { StatusIndicator } from "./ui/StatusIndicator";
import { CountryFlag } from "./ui/CountryFlag";
import { EvidencePopover } from "./ui/EvidencePopover";
import { evidenceStatus } from "../data/evidence";
import { daysBetween } from "../data/catalogue";
import { COVERAGE_LABEL } from "../data/catalogue";
import { DEADLINE_CATEGORY_LABEL, KIND_LABEL, ROUND_LABEL, eventKindLabel, eventCategory, relativeDays, roundKey, timeStatus } from "../data/deadlines";
import type { EventContext } from "../data/deadlines";
import type { DeadlineEvent } from "../types/explorer";

interface DeadlineItemProps {
  event: DeadlineEvent;
  context: EventContext;
  today: string;
  /** Renders the title as an action (a button or link) that opens the details. */
  renderTitle?: (title: ReactNode) => ReactNode;
  showDate?: boolean;
  /** "agenda" (AP-09.1D, calendar agenda): the published time leads in its own column, and days left are left to the
   *  date heading the row sits under. The default layout is unchanged for every other caller. */
  layout?: "default" | "agenda";
}

/** The note shown wherever a time is published in a zone that cannot be converted unambiguously. */
function ZoneNote({ e }: { e: DeadlineEvent }) {
  if (timeStatus(e) !== "ambiguous-zone") return null;
  return (
    <span className="ap-deadline__zonenote">
      <TriangleExclamationPoint size={12} aria-hidden="true" />
      Time zone unclear; not converted
    </span>
  );
}

/** One deadline row: identity, place, category, published time, funding round, days left and evidence. Used by
 * the Overview list, the calendar agenda and the selected-day panel, so they always agree. */
export function DeadlineItem({ event: e, context, today, renderTitle, showDate = true, layout = "default" }: DeadlineItemProps) {
  const first = context.opportunities[0];
  const others = context.opportunities.length - 1;
  const status = evidenceStatus(e.class);
  const days = daysBetween(today, e.localDate);
  const round = roundKey(e);
  const showRound = round !== "none";
  const dateOnly = e.dateOnly || !e.localTime;
  const agenda = layout === "agenda";
  const title = (
    <>
      {first?.name ?? "Unnamed opportunity"}
      {others > 0 && <span className="ap-deadline__more"> + {others} more</span>}
    </>
  );
  return (
    <div
      className={`ap-deadline${agenda ? " ap-deadline--agenda" : ""}`}
      data-past={days !== null && days < 0 ? "true" : undefined}
      data-nodate={showDate && !agenda ? undefined : "true"}
    >
      {showDate && !agenda && <DateMarker date={e.localDate} showYear />}
      {agenda && (
        <div className="ap-deadline__time">
          {dateOnly ? (
            <span className="ap-deadline__dateonly">No closing time published</span>
          ) : (
            <>
              <span className="ap-deadline__clock num">{e.localTime}</span>
              <span className="ap-deadline__zone">{e.timeZone ?? "(zone not stated)"}</span>
            </>
          )}
          <ZoneNote e={e} />
        </div>
      )}
      <div className="ap-deadline__body">
        <p className="ap-deadline__name">{renderTitle ? renderTitle(title) : title}</p>
        <p className="ap-deadline__inst">
          {context.countries.slice(0, 3).map((c) => (
            <CountryFlag key={c} label={c} display="compact" />
          ))}
          {context.countries.length > 3 && <span className="num">+{context.countries.length - 3}</span>}
          <span className="ap-deadline__inst-name">
            {first?.institution ?? (first?.kind === "context" ? "Not tied to a listed programme" : "Institution not recorded")}
          </span>
        </p>
        <p className="ap-deadline__meta">
          <span>{DEADLINE_CATEGORY_LABEL[eventCategory(e)]}</span>
          {(eventCategory(e) === "other" || (eventCategory(e) !== "registration" && eventKindLabel(e) !== (KIND_LABEL[e.kind] ?? e.kind))) && (
            <>
              <span aria-hidden="true">·</span>
              <span>{eventKindLabel(e)}</span>
            </>
          )}
          {!agenda && (
            <>
              <span aria-hidden="true">·</span>
              <span className="num">{dateOnly ? "No closing time published" : `${e.localTime} ${e.timeZone ?? "(zone not stated)"}`}</span>
            </>
          )}
          {showRound && (
            <>
              <span aria-hidden="true">·</span>
              <span>{ROUND_LABEL[round]}</span>
            </>
          )}
          {context.linkedCoverage.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Linked funding: {context.linkedCoverage.map((k) => COVERAGE_LABEL[k]).join(", ")}</span>
            </>
          )}
        </p>
        {!agenda && <ZoneNote e={e} />}
      </div>
      <div className="ap-deadline__side">
        {!agenda && (
          <span className="ap-deadline__days num">
            <CalendarClock size={14} aria-hidden="true" />
            {relativeDays(days)}
          </span>
        )}
        <StatusIndicator tone={status.tone}>{status.label}</StatusIndicator>
        {e.conflict && (
          <StatusIndicator tone="problem" icon={<GitCompareArrows size={14} strokeWidth={2.25} />}>
            Sources conflict
          </StatusIndicator>
        )}
        <EvidencePopover
          evidenceClass={e.class}
          sourceUrls={e.sourceUrls.length ? e.sourceUrls : e.sourceUrl ? [e.sourceUrl] : []}
          verifiedOn={e.evidence[0]?.verifiedOn ?? null}
          claimIds={e.claimIds}
          context={first?.name ?? e.id}
        />
      </div>
    </div>
  );
}
