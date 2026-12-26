// Country labels in the catalogue are free text written by the research pipeline ("Germany", "USA",
// "Joint (coordinator Spain)", "United Kingdom (unconfirmed)", ""). This module turns them into a structured
// form the UI can render with a flag, a readable name and an ISO code fallback - without rewriting the data.

/** Catalogue country name -> ISO 3166-1 alpha-2 code. Only names that occur in the catalogue are listed;
 * anything else falls back to text (never to a guessed flag). */
const ISO_BY_NAME: Record<string, string> = {
  Australia: "AU",
  Austria: "AT",
  Belgium: "BE",
  Canada: "CA",
  Cyprus: "CY",
  Czechia: "CZ",
  "Czech Republic": "CZ",
  Denmark: "DK",
  Egypt: "EG",
  Estonia: "EE",
  Finland: "FI",
  France: "FR",
  Germany: "DE",
  Greece: "GR",
  Hungary: "HU",
  Ireland: "IE",
  Italy: "IT",
  Luxembourg: "LU",
  Netherlands: "NL",
  Norway: "NO",
  Poland: "PL",
  Portugal: "PT",
  "Saudi Arabia": "SA",
  Slovenia: "SI",
  Spain: "ES",
  Sweden: "SE",
  Switzerland: "CH",
  "United Arab Emirates": "AE",
  USA: "US",
  "United States": "US",
  "United Kingdom": "GB",
  UK: "GB",
};

export type CountryLabel =
  | { kind: "country"; name: string; iso: string | null; qualifier: string | null; raw: string }
  | { kind: "joint"; name: string; detail: string | null; members: string[]; raw: string }
  | { kind: "unknown"; name: string; raw: string };

export function isoForCountry(name: string): string | null {
  return ISO_BY_NAME[name.trim()] ?? null;
}

/** Parse one catalogue country label. Pure and deterministic. */
export function parseCountryLabel(raw: string): CountryLabel {
  const label = (raw ?? "").trim();
  if (!label) return { kind: "unknown", name: "Country not recorded", raw };
  if (label.toLowerCase() === "unresolved") return { kind: "unknown", name: "Destination to be confirmed", raw };

  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(label);
  const base = m ? m[1].trim() : label;
  const inner = m ? m[2].trim() : null;

  if (base.toLowerCase() === "joint") {
    // "Joint (coordinator Spain)", "Joint (Finland, Denmark, ...)", "Joint (5 countries)", "Joint (multi-country)"
    const members = inner
      ? inner
          .replace(/^coordinator\s+/i, "")
          .split(/\s*,\s*/)
          .filter((part) => isoForCountry(part) !== null)
      : [];
    return { kind: "joint", name: "Joint programme", detail: inner, members, raw };
  }

  return { kind: "country", name: base, iso: isoForCountry(base), qualifier: inner, raw };
}

/** The country a label names, or null for joint, blank or unresolved labels. "United Kingdom (unconfirmed)" names the
 * United Kingdom, so a qualified label never counts as a second country. */
export function countryNameOf(label: string): string | null {
  const parsed = parseCountryLabel(label);
  return parsed.kind === "country" ? parsed.name : null;
}

/** AP-07.1 shared definition, used by Overview and Countries alike: a programme is multi-country when it lists more
 * than one country label, carries a joint/consortium label, or its mobility track names more than one distinct country.
 * Unresolved mobility stops do not count as a second country. */
export function isMultiCountryProgramme(p: { countries: string[]; mobility: { country: string }[] }): boolean {
  if (p.countries.length > 1) return true;
  if (p.countries.some((c) => parseCountryLabel(c).kind === "joint")) return true;
  const stops = new Set(p.mobility.map((m) => countryNameOf(m.country)).filter((n): n is string => n !== null));
  return stops.size > 1;
}

/** Sort key that puts real countries first (alphabetically), then joint labels, then unknown. */
export function countrySortKey(raw: string): string {
  const parsed = parseCountryLabel(raw);
  const rank = parsed.kind === "country" ? "0" : parsed.kind === "joint" ? "1" : "2";
  return `${rank}:${parsed.kind === "unknown" ? "" : raw.toLowerCase()}`;
}
