import { MONTHS, formatIsoDate, parseIsoDate } from "../../data/dates";

interface DateMarkerProps {
  date: string;
  size?: "md" | "sm";
  /** Show the year under the day (when it differs from the reference year, or always). */
  showYear?: boolean;
}

/** The "tear-off" calendar marker - the app's signature element. A compact, scannable date tile; the full
 * date is always present as text for assistive technology. */
export function DateMarker({ date, size = "md", showYear = false }: DateMarkerProps) {
  const p = parseIsoDate(date);
  if (!p) {
    return (
      <span className={`ap-datemarker ap-datemarker--${size} ap-datemarker--unknown`}>
        <span className="ap-datemarker__month" aria-hidden="true">
          Date
        </span>
        <span className="ap-datemarker__day" aria-hidden="true">
          ?
        </span>
        <span className="visually-hidden">Date not recorded</span>
      </span>
    );
  }
  return (
    <time className={`ap-datemarker ap-datemarker--${size}`} dateTime={date}>
      <span className="ap-datemarker__month" aria-hidden="true">
        {MONTHS[p.m - 1]}
      </span>
      <span className="ap-datemarker__day" aria-hidden="true">
        {p.d}
      </span>
      {showYear && (
        <span className="ap-datemarker__year" aria-hidden="true">
          {p.y}
        </span>
      )}
      <span className="visually-hidden">{formatIsoDate(date)}</span>
    </time>
  );
}
