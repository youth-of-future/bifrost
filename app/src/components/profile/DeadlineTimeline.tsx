import { Link } from "react-router-dom";
import { GitCompareArrows, TriangleAlert } from "lucide-react";
import { DeadlineItem } from "../DeadlineItem";
import { Gap } from "../FactList";
import { useDisplayTimeZone } from "../../hooks/useDisplayTimeZone";
import { OBLIGATION_LABEL, localLabel, obligationOf, timeStatus, zoneNoteSentence } from "../../data/deadlines";
import type { ContextIndex } from "../../data/deadlines";
import type { DeadlineEvent } from "../../types/explorer";

function EventNotes({ event: e, zone }: { event: DeadlineEvent; zone: string | null }) {
  const ts = timeStatus(e);
  const local = ts === "converted" ? localLabel(e, zone ?? undefined) : null;
  return (
    <>
      {e.conflict && (
        <p className="ap-timeline__note" data-tone="problem">
          <GitCompareArrows size={14} aria-hidden="true" />
          <span>
            Official sources conflict: {e.conflict.note}{" "}
            <Link to={`/calendar?view=agenda&event=${encodeURIComponent(e.id)}`}>See both dates in the calendar</Link>
          </span>
        </p>
      )}
      {ts === "ambiguous-zone" && (
        <p className="ap-timeline__note" data-tone="caution">
          <TriangleAlert size={14} aria-hidden="true" />
          <span>{zoneNoteSentence(e)} Read the time as published and confirm it on the official page.</span>
        </p>
      )}
      {ts === "unrecognised-zone" && (
        <p className="ap-timeline__note" data-tone="caution">
          <TriangleAlert size={14} aria-hidden="true" />
          <span>
            The published time zone {e.timeZone ? `“${e.timeZone}”` : "is not stated and"} cannot be matched to a known offset, so no local time is shown.
          </span>
        </p>
      )}
      {local && (
        <p className="ap-timeline__note num">
          <span>Your time: {local}</span>
        </p>
      )}
    </>
  );
}

/** Published deadlines in calendar order, each with what it obliges, the time exactly as published (with its zone),
 * days left and evidence. "Your time" comes only from the generator's stored instant; date-only deadlines never get
 * a time, and an ambiguous zone or a source conflict keeps its warning. Passed dates fold away below. */
export function DeadlineTimeline({ events, ctx, today }: { events: DeadlineEvent[]; ctx: ContextIndex; today: string }) {
  const { zone } = useDisplayTimeZone();
  if (events.length === 0) return <Gap>No deadline captured.</Gap>;
  const upcoming = events.filter((e) => e.localDate >= today);
  const passed = events.filter((e) => e.localDate < today);
  const item = (e: DeadlineEvent) => {
    const shared = ctx(e).opportunities.length - 1;
    return (
      <li key={e.id} className="ap-timeline__item">
        <DeadlineItem
          event={e}
          context={ctx(e)}
          today={today}
          renderTitle={() => (
            <Link to={`/calendar?view=agenda&event=${encodeURIComponent(e.id)}`} className="ap-deadline__open">
              {OBLIGATION_LABEL[obligationOf(e)] ?? obligationOf(e)}
              {shared > 0 && <span className="ap-deadline__more"> · shared with {shared} other listing{shared === 1 ? "" : "s"}</span>}
            </Link>
          )}
        />
        <EventNotes event={e} zone={zone} />
      </li>
    );
  };
  return (
    <>
      {upcoming.length > 0 ? (
        <ol role="list" className="ap-timeline">
          {upcoming.map(item)}
        </ol>
      ) : (
        <Gap>No upcoming deadline captured. Passed dates are listed below.</Gap>
      )}
      {passed.length > 0 && (
        <details className="ap-expand ap-timeline__passed" open={upcoming.length === 0}>
          <summary>
            {passed.length} passed date{passed.length === 1 ? "" : "s"}
          </summary>
          <ol role="list" className="ap-timeline">
            {passed.map(item)}
          </ol>
        </details>
      )}
    </>
  );
}
