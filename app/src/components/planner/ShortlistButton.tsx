import { Bookmark, BookmarkCheck } from "lucide-react";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { newShortlistEntry } from "../../planner/records";
import type { OpportunityKind } from "../../planner/types";

/** Add to / remove from the visitor's own shortlist. Hidden while browser storage is unavailable. Removing an
 * entry never deletes applications that point at it (they keep their own label snapshot). */
export function ShortlistButton({ id, kind, label, size = "sm" }: { id: string; kind: OpportunityKind; label: string; size?: "sm" | "md" }) {
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();
  if (!index) return null;
  const entry = index.shortlistById.get(id);
  const on = !!entry;
  return (
    <button
      type="button"
      className={`ap-btn ap-btn--${on ? "secondary" : "ghost"} ap-btn--${size} ap-shortlist-btn`}
      aria-pressed={on}
      data-on={on ? "true" : undefined}
      title={status?.tone === "problem" ? status.text : undefined}
      onClick={() => (entry ? void remove("shortlist", entry.id, "Removed from your shortlist.") : void save("shortlist", newShortlistEntry({ opportunityId: id, kind, labelSnapshot: label }), "Added to your shortlist."))}
    >
      <span className="ap-btn__icon" aria-hidden="true">
        {on ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
      </span>
      {on ? "Shortlisted" : "Shortlist"}
      {" "}<span className="visually-hidden">{label}</span>
    </button>
  );
}
