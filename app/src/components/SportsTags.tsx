import type { Programme } from "../types/explorer";
import { SPORTS_FOCUS_LABEL, SPORTS_RELEVANCE_LABEL, SPORTS_RELEVANCE_SHORT } from "../data/sports";

/** Sports relevance as DOT-05 recorded it: the relevance class, then up to three subcategory tags. Nothing is shown
 * for programmes with no record (absence is a research gap, so it is not labelled "not relevant" on a card). */
export function SportsTags({ programme, max = 3 }: { programme: Programme; max?: number }) {
  const s = programme.sports;
  if (!s) return null;
  const focus = s.subcategories.filter((c) => c !== "C8").slice(0, max);
  return (
    <ul role="list" className="ap-sports-tags" aria-label="Sports relevance">
      <li className="ap-sports-tag" data-kind={s.relevance} title={SPORTS_RELEVANCE_LABEL[s.relevance]}>
        {SPORTS_RELEVANCE_SHORT[s.relevance] ?? s.relevance}
      </li>
      {focus.map((c) => (
        <li key={c} className="ap-sports-tag" data-kind="focus">
          {SPORTS_FOCUS_LABEL[c] ?? c}
        </li>
      ))}
    </ul>
  );
}
