import type { Deadline } from "../types/explorer";
import { daysBetween, isoToday } from "../data/catalogue";
import { daysLeftLabel, urgency } from "../data/discoverView";
import { DateMarker } from "./ui/DateMarker";
import { formatIsoDate } from "../data/dates";
import { StatusIndicator } from "./ui/StatusIndicator";
import type { StatusTone } from "./ui/StatusIndicator";

interface DeadlineDisplayProps {
  deadline: Deadline | null;
  label?: string;
  today?: string;
  /** "card" (default): date marker and status badges. "cell": a compact block for result rows and the quick preview. */
  variant?: "card" | "cell";
  /** Cell only: show where the date comes from (for example "Programme admission · General admission"). */
  showPurpose?: boolean;
}

/** The published time as stated, with its zone; a date without a published time is never given one. */
function publishedTime(d: Deadline): string {
  return d.time ? `${d.time}${d.timeZone ? ` ${d.timeZone}` : " (zone not stated)"}` : "";
}

/** Deadline urgency is its own status dimension (D-72): days left drives the tone; verification is shown
 * separately in words. A date without a published time is never given one. */
export function DeadlineDisplay({ deadline, label = "Next deadline", today = isoToday(), variant = "card", showPurpose = true }: DeadlineDisplayProps) {
  if (variant === "cell") {
    if (!deadline) return <span className="ap-dx-deadline ap-dx-deadline--none">No upcoming date recorded</span>;
    const days = daysBetween(today, deadline.date);
    const time = publishedTime(deadline);
    return (
      <span className="ap-dx-deadline">
        <span className="ap-dx-deadline__line">
          <span className="ap-dx-deadline__date num">{formatIsoDate(deadline.date)}</span>
          <span className="ap-dx-deadline__left num" data-urgency={urgency(days)}>
            {daysLeftLabel(days)}
          </span>
        </span>
        {(time || !deadline.verified) && (
          <span className="ap-dx-deadline__time num">
            {time}
            {!deadline.verified && <span className="ap-dx-deadline__unverified">{time ? " · " : ""}Unverified date</span>}
          </span>
        )}
        {showPurpose && <span className="ap-dx-deadline__purpose">{deadline.purpose}</span>}
      </span>
    );
  }
  if (!deadline) {
    return (
      <div className="ap-deadline-mini">
        <div className="ap-deadline-mini__body">
          <span className="ap-deadline-mini__label">{label}</span>
          <StatusIndicator tone="neutral">No upcoming date recorded</StatusIndicator>
        </div>
      </div>
    );
  }
  const days = daysBetween(today, deadline.date);
  const tone: StatusTone = days === null ? "neutral" : days < 0 ? "neutral" : days <= 14 ? "problem" : days <= 45 ? "caution" : "ok";
  const urgencyText = days === null ? "Date unclear" : days < 0 ? "Passed" : days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"} left`;
  return (
    <div className="ap-deadline-mini">
      <DateMarker date={deadline.date} size="sm" />
      <div className="ap-deadline-mini__body">
        <span className="ap-deadline-mini__label">
          {label} · {deadline.purpose}
        </span>
        <span className="ap-deadline-mini__date num">
          {formatIsoDate(deadline.date)}
          {deadline.time ? `, ${deadline.time}${deadline.timeZone ? ` ${deadline.timeZone}` : ""}` : ""}
        </span>
        <span className="ap-deadline-mini__status">
          <StatusIndicator tone={tone}>{urgencyText}</StatusIndicator>
          {!deadline.verified && <StatusIndicator tone="caution">Unverified</StatusIndicator>}
        </span>
      </div>
    </div>
  );
}
