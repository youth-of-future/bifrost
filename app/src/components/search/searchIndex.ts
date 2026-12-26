// AP-09.1: the global search index (command palette). Pure functions over the public catalogue and the page list,
// so ranking is unit-tested without a browser. Nothing is sent anywhere: the index lives in memory only.
import type { ExplorerDataset } from "../../types/explorer";

export type SearchKind = "page" | "programme" | "scholarship" | "country" | "institution";

export interface SearchEntry {
  kind: SearchKind;
  id: string;
  title: string;
  /** Secondary line (institution and country, provider, counts). */
  detail: string;
  to: string;
  /** Normalised text the query is matched against. */
  haystack: string;
  /** Normalised title, for prefix and word-start bonuses. */
  key: string;
}

export interface PageLink {
  to: string;
  label: string;
  title: string;
}

/** Lower case without diacritics, so "krakow" finds "Kraków" and "sao" finds "São". */
export function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[łŁ]/g, "l")
    .replace(/ß/g, "ss")
    .replace(/[øØ]/g, "o")
    .replace(/[æÆ]/g, "ae")
    .toLowerCase();
}

export function buildSearchIndex(data: ExplorerDataset | null, pages: PageLink[]): SearchEntry[] {
  const entries: SearchEntry[] = [];
  const add = (kind: SearchKind, id: string, title: string, detail: string, to: string, extra = "") => {
    entries.push({ kind, id, title, detail, to, haystack: normalise(`${title} ${detail} ${extra}`), key: normalise(title) });
  };
  for (const p of pages) add("page", p.to, p.label, p.title === p.label ? "Page" : p.title, p.to);
  if (!data) return entries;
  for (const p of data.programmes) {
    const where = [p.institution, p.countries?.length > 1 ? p.countries.join(", ") : p.country].filter(Boolean).join(" · ");
    add("programme", p.id, p.name, where, `/programmes/${p.id}`, `${p.id} ${p.city ?? ""} ${p.degree ?? ""}`);
  }
  for (const s of data.scholarships ?? []) add("scholarship", s.id, s.name, [s.provider, s.country].filter(Boolean).join(" · "), `/scholarships/${s.id}`, s.id);
  for (const c of data.countries ?? []) {
    const parts = [`${c.programmeCount} programme${c.programmeCount === 1 ? "" : "s"}`];
    if (c.scholarshipCount) parts.push(`${c.scholarshipCount} scholarship scheme${c.scholarshipCount === 1 ? "" : "s"}`);
    add("country", c.name, c.name, parts.join(" · "), `/countries/${encodeURIComponent(c.name)}`);
  }
  for (const i of data.institutions ?? []) {
    add("institution", i.name, i.name, `${i.programmeIds.length} programme${i.programmeIds.length === 1 ? "" : "s"} · ${i.countries.join(", ")}`, `/programmes?institution=${encodeURIComponent(i.name)}`);
  }
  return entries;
}

const KIND_WEIGHT: Record<SearchKind, number> = { page: 6, country: 5, programme: 3, scholarship: 3, institution: 2 };

/** Every query word must appear; titles that start with the query, or whose words start with a query word, rank
 * first. Returns at most `limit` entries, best first, with ties broken by title for a stable order. */
export function searchEntries(index: SearchEntry[], query: string, limit = 40): SearchEntry[] {
  const q = normalise(query).trim();
  if (!q) return [];
  const words = q.split(/\s+/).filter(Boolean);
  const scored: { e: SearchEntry; score: number }[] = [];
  for (const e of index) {
    if (!words.every((w) => e.haystack.includes(w))) continue;
    let score = KIND_WEIGHT[e.kind];
    if (e.key === q) score += 100;
    else if (e.key.startsWith(q)) score += 60;
    else if (e.key.includes(q)) score += 30;
    for (const w of words) {
      if (new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(e.key)) score += 12;
      else if (e.key.includes(w)) score += 4;
    }
    if (e.id.toLowerCase() === q) score += 120; // exact record id, e.g. "prg-075"
    scored.push({ e, score });
  }
  scored.sort((a, b) => b.score - a.score || a.e.title.localeCompare(b.e.title));
  return scored.slice(0, limit).map((s) => s.e);
}
