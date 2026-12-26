// Types for the AP-09 research partitions (scripts/research_layer.py, schema "research-1"), loaded on demand from
// data/research/... . Every field is optional: a missing field is unknown, never zero, false or "not required".
// Keep in sync with build_requirements/build_dot10/build_finance/build_countries/build in research_layer.py.

export interface Sourced {
  sources?: string[];
  verifiedOn?: string;
  status?: string;
  limitation?: string;
}

export interface RequirementRecord extends Sourced {
  record?: string;
  academic?: {
    summary?: string;
    subjectCredits?: string;
    subjectGroups?: string[];
    degree?: Record<string, string>;
  };
  english?: {
    summary?: string;
    tests?: { test?: string; overall?: string; components?: string; notes?: string }[];
    cefr?: string;
    validity?: string;
    egyptMoi?: string;
    mandatoryTest?: string;
    moiRoute?: string;
  };
  exams?: { gre?: string; greText?: string; interview?: string; items?: { exam?: string; status?: string }[] };
  documents?: { name?: string; status?: string; timing?: string }[];
  referees?: Record<string, string | number | boolean>;
  procedure?: { steps?: string[]; portal?: string[] };
}

export interface EnglishCompatibility extends Sourced {
  intake?: string;
  families?: string[];
  tests?: { test?: string; overall?: string }[];
  moi?: { key?: string; label?: string; evidence?: string[] };
  timing?: string[];
  restrictions?: string[];
  currentIntakeExclusion?: boolean;
}

export interface EnglishTestPolicy extends Sourced {
  test?: string;
  overall?: string;
  componentMinimum?: string;
  componentScope?: string;
  conditions?: string;
}

export interface NamedText extends Sourced {
  name?: string;
  area?: string;
  text?: string;
}

export interface CurriculumModule extends Sourced {
  name?: string;
  code?: string;
  credits?: number;
  unit?: string;
  cycle?: string;
  programmeIds?: string[];
}

export interface ResearchItem extends Sourced {
  id?: string;
  kind?: string;
  kindLabel?: string;
  name?: string;
  text?: string;
  access?: string;
  workstream?: string;
  programmeIds?: string[];
}

/** A DOT-08 amount: exact (`amount`), a published range, parts (amount per period) or wording as stated. */
export interface AmountFields {
  amount?: number | string;
  amountKnown?: boolean;
  amountRange?: [number, number];
  /** Alternative published amounts (e.g. award tiers); never averaged. */
  amountOptions?: number[];
  amountParts?: { amount: number; months?: number }[];
  amountText?: string;
}

export interface CostItem extends Sourced, AmountFields {
  category?: string;
  role?: string;
  currency?: string;
  frequency?: string;
  unit?: string;
  intake?: string;
  applicantCategory?: string;
  refundable?: string;
  reimbursable?: string;
  note?: string;
}

export interface BenefitItem extends Sourced, AmountFields {
  scheme?: string;
  schemeKey?: string;
  scholarshipIds?: string[];
  category?: string;
  currency?: string;
  frequency?: string;
  duration?: string;
  recipient?: string;
  paymentMethod?: string;
  scope?: string;
  intake?: string;
}

export interface FinancialScenario {
  id?: string;
  type?: string;
  scheme?: string;
  currency?: string;
  livingProfile?: string;
  programmeMonths?: number;
  fundedMonths?: number;
  figures?: Record<string, number>;
  proofOfFunds?: { amount?: number; currency?: string; period?: string };
  assumptions?: string[];
  missingInputs?: string[];
  notAdditive?: string[];
  completeness?: string;
  conversion?: string;
}

export interface FundingEvidence extends Sourced {
  scholarship?: string;
  scholarshipIds?: string[];
  fundingClass?: string;
  awardCount?: string;
  evidence?: string;
}

export interface DeadlineEvidence {
  group: string;
  date?: string;
  time?: string;
  zone?: string;
  cairo?: string;
  dateOnly?: boolean;
  type?: string;
  kind?: string;
  decision?: "promote" | "linked" | "matches-existing" | "evidence" | string;
  reason?: string;
  assignments?: string[];
  statuses?: string[];
  notes?: string[];
  linkedEventIds?: string[];
  verifiedOn?: string;
  sources?: string[];
}

export interface CorrectionItem {
  field?: string;
  original?: string;
  new?: string;
  old?: string;
  intake?: string;
  effective?: string;
  reason?: string;
  treatment?: string;
  resolution?: string;
  assignment?: string;
  verifiedOn?: string;
  sources?: string[];
}

export interface ProgrammeResearch {
  id: string;
  schema: string;
  identityNotice?: { treatment?: string; note?: string; ids?: string[] };
  requirements?: RequirementRecord[];
  englishCompatibility?: EnglishCompatibility[];
  englishTestPolicies?: EnglishTestPolicy[];
  dot10Requirements?: NamedText[];
  dot10RequirementDetails?: NamedText[];
  curriculum?: { components?: NamedText[]; modules?: CurriculumModule[] };
  research?: ResearchItem[];
  finance?: { costs?: CostItem[]; benefits?: BenefitItem[]; scenarios?: FinancialScenario[]; schemeKeys?: string[] };
  fundingEvidence?: FundingEvidence[];
  countryLinks?: (Sourced & { country?: string; iso?: string; relationship?: string })[];
  deadlineEvidence?: DeadlineEvidence[];
  corrections?: CorrectionItem[];
}

export interface SchemeCondition {
  category?: string;
  text?: string;
  intake?: string;
  mandatory?: string;
  resolution?: string;
}

/** One award scheme as DOT-08 describes it. Values are strings, string lists or numbers; nothing is inferred. */
export type SchemeRecord = Sourced & Record<string, unknown> & { names?: string[]; conditions?: SchemeCondition[]; programmeIds?: string[] };

export interface ScholarshipResearch {
  id: string;
  schema: string;
  schemes?: SchemeRecord[];
  programmeRelationships?: FundingEvidence[];
  deadlineEvidence?: DeadlineEvidence[];
  corrections?: CorrectionItem[];
}

export type LegalStatus = "current" | "enacted-future" | "proposed" | "historical" | "conflicting" | "unresolved";

export interface CountryResearch {
  schema: string;
  iso: string;
  name?: string;
  officialName?: string;
  currency?: string;
  jurisdiction?: string;
  eu?: string;
  eea?: string;
  schengen?: string;
  identityNotes?: string;
  summary?: string;
  scope?: string;
  verifiedOn?: string;
  status?: string;
  limitations?: string[];
  counts?: Record<string, number>;
  legalStatusCounts?: Record<string, number>;
  [section: string]: unknown;
}

export interface ResearchIndex {
  schema: string;
  kindLabels: Record<string, string>;
  items: ResearchItem[];
  modules: CurriculumModule[];
}
