import type { ReactNode } from "react";

interface ExpandableListProps {
  /** Rendered list items (each needs its own key). */
  items: ReactNode[];
  /** How many items stay visible before the rest fold away. */
  visible?: number;
  /** Plural noun for the disclosure, e.g. "universities". */
  noun: string;
  className?: string;
}

/** AP-07.1 reusable long-list pattern: the first items are shown, the rest sit in a native disclosure so a long
 * list never becomes one concatenated paragraph. Nothing is truncated: every item is in the DOM. */
export function ExpandableList({ items, visible = 8, noun, className = "ap-bullets" }: ExpandableListProps) {
  const head = items.slice(0, visible);
  const rest = items.slice(visible);
  return (
    <>
      <ul role="list" className={className}>
        {head}
      </ul>
      {rest.length > 0 && (
        <details className="ap-expand">
          <summary>
            Show {rest.length} more {noun} (all {items.length})
          </summary>
          <ul role="list" className={className}>
            {rest}
          </ul>
        </details>
      )}
    </>
  );
}
