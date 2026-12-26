export interface Choice {
  value: string;
  label: string;
}

/** Options for a select from an enum list, with optional explicit labels (default: "not-started" -> "Not started"). */
export function choices<T extends string>(values: readonly T[], labels?: Partial<Record<T, string>>): Choice[] {
  return values.map((v) => ({ value: v, label: labels?.[v] ?? v.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) }));
}
