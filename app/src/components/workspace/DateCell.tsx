import { MONTHS, formatIsoDate, parseIsoDate } from "../../data/dates";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The date column of an agenda row: day and month in tabular figures, the weekday beneath, and the year only when
 *  it is not the current one. Calendar dates as published or recorded; no time zone is applied. */
export function DateCell({ date, today, label }: { date: string; today: string; label?: string }) {
  const p = parseIsoDate(date);
  if (!p) return <span className="ap-ws-date ap-ws-date--unknown">Date not recorded</span>;
  const weekday = WEEKDAY[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
  const showYear = String(p.y) !== today.slice(0, 4);
  return (
    <time className="ap-ws-date" dateTime={date}>
      <span className="ap-ws-date__main num" aria-hidden="true">
        {p.d} {MONTHS[p.m - 1]}
      </span>
      <span className="ap-ws-date__sub num" aria-hidden="true">
        {label ?? weekday}
        {showYear ? ` ${p.y}` : ""}
      </span>
      <span className="visually-hidden">
        {label ? `${label}, ` : `${weekday} `}
        {formatIsoDate(date)}
      </span>
    </time>
  );
}
