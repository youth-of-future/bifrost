import { Link } from "react-router-dom";
import { AlertTriangle, TriangleExclamationPoint } from "lucide-react";
import type { AgendaEntry, OverviewAgenda } from "../../data/workspaceView";
import { shortDayLabel } from "../../data/workspaceView";
import { formatIsoDate } from "../../data/dates";

function Row({ item, today }: { item: AgendaEntry; today: string }) {
  const o = item.official;
  const meta = o ? [o.obligation, o.round, o.time ?? "No closing time published"].filter(Boolean).join(" · ") : item.label;
  return (
    <li className="ap-ovw__row" data-overdue={item.overdue ? "true" : undefined}>
      <span className="ap-ovw__day num">
        {item.overdue ? (
          <>
            <AlertTriangle size={14} aria-hidden="true" /> Overdue
          </>
        ) : (
          shortDayLabel(item.date, today)
        )}
      </span>
      <span className="ap-ovw__body">
        <Link to={item.to} className="ap-ovw__title">
          {item.title}
        </Link>
        <span className="ap-ovw__meta num">
          {meta}
          {item.overdue ? ` · was due ${formatIsoDate(item.date)}` : ""}
        </span>
        {o?.zoneUnclear && (
          <span className="ap-ovw__note">
            <TriangleExclamationPoint size={12} aria-hidden="true" /> Time zone unclear; not converted
          </span>
        )}
      </span>
    </li>
  );
}

function Group({ title, items, today }: { title: string; items: AgendaEntry[]; today: string }) {
  if (items.length === 0) return null;
  return (
    <div className="ap-ovw__group">
      <h3 className="ap-ovw__grouptitle">{title}</h3>
      <ol role="list" className="ap-ovw__list">
        {items.map((i) => (
          <Row key={`${i.kind}-${i.id}`} item={i} today={today} />
        ))}
      </ol>
    </div>
  );
}

/** "Today and this week": the visitor's own dates and their opportunities' official dates, overdue first. When the
 *  week is empty it says so once and continues with what comes next, so the panel is never a dead end. */
export function OverviewWeek({ agenda, today }: { agenda: OverviewAgenda; today: string }) {
  const weekEmpty = agenda.overdue.length + agenda.today.length + agenda.week.length === 0;
  return (
    <section className="ap-ovw" aria-labelledby="ovw-title">
      <div className="ap-ovw__head">
        <h2 id="ovw-title" className="ap-ovw__heading">
          Today and this week
        </h2>
        <span className="ap-ovw__range num">
          {formatIsoDate(agenda.from).replace(/ \d{4}$/, "")} to {formatIsoDate(agenda.to)}
        </span>
      </div>
      {weekEmpty ? (
        <p className="ap-ovw__empty">Nothing of yours falls due this week. Dates you add to tasks, referees and applications appear here.</p>
      ) : (
        <>
          <Group title="Overdue" items={agenda.overdue} today={today} />
          <Group title="Today" items={agenda.today} today={today} />
          <Group title="This week" items={agenda.week} today={today} />
        </>
      )}
      <Group title="Coming up" items={agenda.later} today={today} />
      <Link to="/calendar?view=agenda&mine=1" className="ap-ovw__more">
        All your dates in the calendar
      </Link>
    </section>
  );
}
