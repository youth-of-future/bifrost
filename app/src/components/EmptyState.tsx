import type { ReactNode } from "react";
import { SearchX } from "lucide-react";

interface EmptyStateProps {
  title: string;
  message?: string;
  icon?: ReactNode;
  /** A way forward, e.g. a "Clear all filters" button. */
  action?: ReactNode;
}

export function EmptyState({ title, message, icon, action }: EmptyStateProps) {
  return (
    <div className="ap-state" role="status">
      <span className="ap-state__icon" aria-hidden="true">
        {icon ?? <SearchX size={22} />}
      </span>
      <strong className="ap-state__title">{title}</strong>
      {message && <p className="ap-state__message">{message}</p>}
      {action && <div className="ap-state__action">{action}</div>}
    </div>
  );
}
