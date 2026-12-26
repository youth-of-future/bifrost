// Sports relevance (AP-07/08 brief section 7). Values come only from the generator's `sports` field, which is built
// from the accepted DOT-05 claims (category and subcategory codes as DOT-05 assigned them) or, for programmes DOT-05
// did not classify, from the catalogue's sports-analytics lead track. No keyword matching on names or descriptions.
// Sports relevance never changes a funding, eligibility or availability classification.
import type { Programme, SportsSegments } from "../types/explorer";

const NONE = "none";
const NOT_CLASSIFIED = "not-classified";

export const SPORTS_RELEVANCE_ORDER = ["dedicated", "technical-pathway", "lead", NONE] as const;
export const SPORTS_RELEVANCE_LABEL: Record<string, string> = {
  dedicated: "Dedicated sports degree",
  "technical-pathway": "Technical degree with a documented sports research pathway",
  lead: "Sports-analytics lead list only (not classified by the sports review)",
  unparsed: "Sports pathway recorded (see the original statement)",
  [NONE]: "No sports relevance recorded",
};
export const SPORTS_RELEVANCE_SHORT: Record<string, string> = {
  dedicated: "Dedicated sports degree",
  "technical-pathway": "Sports research pathway",
  lead: "Sports lead (unclassified)",
  unparsed: "Sports pathway recorded",
};
export const SPORTS_RELEVANCE_HINT: Record<string, string> = {
  "technical-pathway": "A general computing or data degree where the sports review documented a sports research route (groups, theses or projects). Access is not guaranteed.",
  lead: "Listed in the catalogue's sports-analytics lead track. The sports review did not assess it, so its sports content is unverified.",
  [NONE]: "Nothing recorded. This is a research gap, not proof that no sports route exists.",
};

/** DOT-05 subcategory names, as the DOT-05 report defines them (C10, negative or incompatible, is not used as a tag). */
export const SPORTS_FOCUS_ORDER = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", NOT_CLASSIFIED] as const;
export const SPORTS_FOCUS_LABEL: Record<string, string> = {
  C1: "Sports data and analytics",
  C2: "Sports technology and engineering",
  C3: "Football analytics and technology",
  C4: "AI, machine learning and computer vision",
  C5: "Wearables, IoT and sensors",
  C6: "Computational biomechanics",
  C7: "Performance analytics",
  C8: "General computing with evidenced sports research",
  C9: "Business analytics with substantial technical content",
  [NOT_CLASSIFIED]: "Not classified by the sports review",
};

export const SPORTS_SEGMENT_LABEL: Record<keyof SportsSegments, string> = {
  orientation: "Technical orientation",
  pathway: "Sports research pathway",
  evidenceType: "Type of evidence",
  groupsLabs: "Research groups and labs",
  industryEvidence: "Industry and partnership evidence",
  dissertationInternship: "Dissertation and internship route",
};
export const SPORTS_SEGMENT_ORDER: (keyof SportsSegments)[] = ["orientation", "pathway", "groupsLabs", "industryEvidence", "dissertationInternship", "evidenceType"];

export function sportsRelevanceValue(p: Programme): string {
  const r = p.sports?.relevance;
  if (!r) return NONE;
  return r === "unparsed" ? "technical-pathway" : r;
}

export function sportsFocusValues(p: Programme): string[] {
  const subs = p.sports?.subcategories ?? [];
  return subs.length ? SPORTS_FOCUS_ORDER.filter((c) => subs.includes(c)) : [NOT_CLASSIFIED];
}

/** Counts for the coverage note beside the sports filters. */
export function sportsCoverage(programmes: Programme[]) {
  const c = { dedicated: 0, pathway: 0, lead: 0, none: 0 };
  for (const p of programmes) {
    const v = sportsRelevanceValue(p);
    if (v === "dedicated") c.dedicated++;
    else if (v === "technical-pathway") c.pathway++;
    else if (v === "lead") c.lead++;
    else c.none++;
  }
  return c;
}
