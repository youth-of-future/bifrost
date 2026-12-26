import { CircleCheck, CircleDashed, CircleExclamationPoint, CircleQuestionMark, Flag, Info } from "lucide-react";
import type { ReactNode } from "react";

export type StatusTone = "ok" | "caution" | "problem" | "info" | "neutral" | "accent";

const DEFAULT_ICON: Record<StatusTone, ReactNode> = {
  ok: <CircleCheck size={14} strokeWidth={2.25} />,
  caution: <CircleExclamationPoint size={14} strokeWidth={2.25} />,
  problem: <Flag size={14} strokeWidth={2.25} />,
  info: <Info size={14} strokeWidth={2.25} />,
  neutral: <CircleDashed size={14} strokeWidth={2.25} />,
  accent: <CircleQuestionMark size={14} strokeWidth={2.25} />,
};

interface StatusIndicatorProps {
  tone: StatusTone;
  children: ReactNode;
  /** Override the default icon for this tone. Pass null to hide the icon (the text still carries meaning). */
  icon?: ReactNode | null;
  variant?: "badge" | "inline";
  title?: string;
}

/** A status is always colour + icon + text, never colour alone (D-76). */
export function StatusIndicator({ tone, children, icon, variant = "badge", title }: StatusIndicatorProps) {
  const glyph = icon === undefined ? DEFAULT_ICON[tone] : icon;
  return (
    <span className={`ap-status ap-status--${variant}`} data-tone={tone} title={title}>
      {glyph && (
        <span className="ap-status__icon" aria-hidden="true">
          {glyph}
        </span>
      )}
      <span className="ap-status__text">{children}</span>
    </span>
  );
}
