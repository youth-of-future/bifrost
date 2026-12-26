import { Button } from "../Button";
import { EmptyState } from "../EmptyState";

interface NoResultsProps {
  title: string;
  /** Plural noun for counts, e.g. "programmes". */
  noun: string;
  /** The applied filter whose removal brings back the most results, with that count. */
  suggestion: { label: string; count: number } | null;
  onRemoveSuggestion?: () => void;
  onClearAll?: () => void;
  /** Overrides the explanation (for example when two filters exclude each other). */
  message?: string;
  /** Wording of the clear-everything button (default "Clear all filters"). */
  clearLabel?: string;
}

/** Never an empty page: name the filter that removed the most results and offer to remove it, plus "Clear all". */
export function NoResults({ title, noun, suggestion, onRemoveSuggestion, onClearAll, message, clearLabel = "Clear all filters" }: NoResultsProps) {
  // A label that already quotes something (a search term) is not wrapped in a second pair of quotes.
  const named = suggestion ? (/[“"]/.test(suggestion.label) ? suggestion.label : `“${suggestion.label}”`) : "";
  const text =
    message ??
    (suggestion
      ? `${named} removes the most: without it, ${suggestion.count} ${suggestion.count === 1 ? noun.replace(/s$/, "") : noun} match. Filters of different kinds must all match.`
      : "Try a shorter search or fewer filters. Filters of different kinds must all match; options within one filter match any of them.");
  return (
    <EmptyState
      title={title}
      message={text}
      action={
        onClearAll || (suggestion && onRemoveSuggestion) ? (
          <div className="ap-state__actions">
            {suggestion && onRemoveSuggestion && (
              <Button variant="primary" onClick={onRemoveSuggestion}>
                Remove {named.startsWith("“") ? named : named.charAt(0).toLowerCase() + named.slice(1)}
              </Button>
            )}
            {onClearAll && (
              <Button variant={suggestion ? "secondary" : "primary"} onClick={onClearAll}>
                {clearLabel}
              </Button>
            )}
          </div>
        ) : undefined
      }
    />
  );
}
