// Shared faceted filtering for the Programmes explorer and the deadline calendar (AP-03B).
//
// Semantics (documented in docs/design/design-system.md and D-78):
//   - OR within a facet: an item matches a facet when ANY of its values is selected;
//   - AND between facets and predicates: an item must match every active facet and every active predicate;
//   - an item is returned once, however many of its values match (no duplicates);
//   - an empty selection means the facet is inactive (it does not filter).
// Option counts are "faceted": for each option, the number of items that would match if that option were the
// only selection in its own facet while every other facet and predicate stays applied.

export interface Facet<T> {
  key: string;
  /** All values the item has for this facet; duplicates are ignored. An empty list never matches a selection. */
  values: (item: T) => string[];
}

export type Selection = Record<string, string[]>;
export type Predicate<T> = (item: T) => boolean;

function matchesFacet<T>(item: T, facet: Facet<T>, selected: string[] | undefined): boolean {
  if (!selected || selected.length === 0) return true;
  return facet.values(item).some((v) => selected.includes(v));
}

/** Items matching every facet selection (OR within, AND between) and every predicate, in input order. */
export function applyFilters<T>(items: T[], facets: Facet<T>[], selection: Selection, predicates: Predicate<T>[] = []): T[] {
  return items.filter((item) => predicates.every((p) => p(item)) && facets.every((f) => matchesFacet(item, f, selection[f.key])));
}

/** Faceted counts for one facet: each item counted once per distinct value it has, among items that match all
 * OTHER facets and every predicate. */
export function facetCounts<T>(items: T[], facets: Facet<T>[], selection: Selection, key: string, predicates: Predicate<T>[] = []): Map<string, number> {
  const facet = facets.find((f) => f.key === key);
  const counts = new Map<string, number>();
  if (!facet) return counts;
  const others = facets.filter((f) => f.key !== key);
  for (const item of items) {
    if (!predicates.every((p) => p(item))) continue;
    if (!others.every((f) => matchesFacet(item, f, selection[f.key]))) continue;
    for (const v of new Set(facet.values(item))) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return counts;
}

/** Total number of selected values across facets (for "n filters applied" summaries). */
export function selectionSize(selection: Selection): number {
  return Object.values(selection).reduce((n, values) => n + values.length, 0);
}
