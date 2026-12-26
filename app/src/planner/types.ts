// Personal planner record model (AP-04/AP-06). Everything here lives only in the visitor's own browser
// (IndexedDB) and in backup files the visitor saves. Nothing is ever bundled, fetched or published.
//
// Rules (planner architecture, section 4; summary in docs/architecture/overview.md):
// - ids are random UUIDs; every record has createdAt/updatedAt (ISO 8601 UTC);
// - unknown values are null - never 0, false or "";
// - dates are "YYYY-MM-DD" (or "YYYY-MM" for month-level history); a date never gains an invented time;
// - money is a decimal string in its own currency; currencies are never added together without an explicit rate;
// - catalogue items are referenced by stable id (PRG-, SCH-, DL-) plus a short label snapshot for display if
//   the id later disappears from the catalogue.

/** 1: AP-04/AP-06 model. 2 (AP-09): adds the `courses` and `readiness` stores and the optional
 * `certifiedHours` on employment periods. Additive only: no v1 record is rewritten by the upgrade. */
export const PLANNER_SCHEMA_VERSION = 2;

export interface BaseRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** Unknown fields found in an imported backup are preserved here, never dropped. */
  extra?: Record<string, unknown>;
}

export interface Money {
  /** Decimal string, e.g. "85.00". */
  amount: string;
  /** ISO 4217 code as the user or source gives it, e.g. "GBP". */
  currency: string;
}

/** Where a personal fact comes from. Owner confirmation is never presented as official evidence. */
export const EVIDENCE_BASIS = ["official-document", "owner-confirmed", "cv", "third-party", "unverified", "not-recorded"] as const;
export type EvidenceBasis = (typeof EVIDENCE_BASIS)[number];

export interface Qualification {
  id: string;
  level: string | null;
  title: string | null;
  discipline: string | null;
  institution: string | null;
  country: string | null;
  /** "YYYY-MM" or "YYYY-MM-DD". */
  start: string | null;
  graduation: string | null;
  /** Grade exactly as printed, e.g. "3.40" or "B+". Never converted. */
  gpa: string | null;
  gpaScale: string | null;
  gradeAsStated: string | null;
  /** Credits in their own system, e.g. { amount: "180", system: "Egyptian credit hours" }. No ECTS is derived. */
  credits: { amount: string; system: string } | null;
  mediumOfInstruction: string | null;
  subjects: string[];
  evidence: EvidenceBasis;
  notes: string | null;
}

export const EMPLOYMENT_MODES = ["full-time", "part-time", "internship", "volunteer", "freelance", "unknown"] as const;
export type EmploymentMode = (typeof EMPLOYMENT_MODES)[number];

export interface EmploymentPeriod {
  id: string;
  organisation: string | null;
  role: string | null;
  /** "YYYY-MM" (month-level; boundary months may be partial). */
  start: string | null;
  end: string | null;
  current: boolean;
  mode: EmploymentMode;
  /** Weekly hours only when stated; never inferred from the mode or the dates. */
  weeklyHours: number | null;
  location: string | null;
  evidence: EvidenceBasis;
  notes: string | null;
  /** AP-09: hours or days exactly as an employer certificate states them. Absent or null = not recorded (never 0). */
  certifiedHours?: CertifiedHours | null;
}

export const CERTIFIED_UNITS = ["hours", "days", "weeks", "months", "other"] as const;
export type CertifiedUnit = (typeof CERTIFIED_UNITS)[number];

export interface CertifiedHours {
  /** Decimal string exactly as certified, e.g. "1450". */
  amount: string;
  unit: CertifiedUnit;
  /** The period the certificate covers, as stated (free text, e.g. "2022-01 to 2023-06"). */
  period: string | null;
  /** The document record holding the certificate, if recorded. */
  documentId: string | null;
}

export const ACTIVITY_KINDS = ["leadership", "volunteering", "award", "certificate", "project", "other"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export interface Activity {
  id: string;
  kind: ActivityKind;
  title: string;
  organisation: string | null;
  start: string | null;
  end: string | null;
  evidence: EvidenceBasis;
  notes: string | null;
}

export interface Profile extends BaseRecord {
  displayName: string | null;
  nationality: string | null;
  applicantCategory: string | null;
  residence: string | null;
  qualifications: Qualification[];
  employment: EmploymentPeriod[];
  activities: Activity[];
  interests: string | null;
  preferredCountries: string[];
  preferredDisciplines: string[];
  fundingPreferences: string | null;
  budget: Money | null;
  budgetNote: string | null;
  notes: string | null;
}

export type OpportunityKind = "programme" | "scholarship";

export interface ShortlistEntry extends BaseRecord {
  opportunityId: string;
  kind: OpportunityKind;
  labelSnapshot: string;
  intake: string | null;
  /** Scholarship or embedded-route ids the user intends to pursue with this programme. */
  fundingRouteIds: string[];
  fundingNote: string | null;
  /** 1 (highest) to 5, or null when not set. */
  priority: number | null;
  reasons: string | null;
  notes: string | null;
  compare: boolean;
}

export const APPLICATION_STAGES = [
  "considering",
  "preparing",
  "ready",
  "submitted",
  "awaiting-decision",
  "interview",
  "conditional-offer",
  "unconditional-offer",
  "accepted",
  "deferred",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export const FUNDING_DECISIONS = ["not-applied", "applying", "applied", "awaiting", "awarded", "not-awarded", "declined", "unknown"] as const;
export type FundingDecision = (typeof FUNDING_DECISIONS)[number];

export interface FundingRouteChoice {
  /** Catalogue scholarship id or embedded-route id; null for a route the catalogue does not hold. */
  id: string | null;
  label: string;
  decision: FundingDecision;
  notes: string | null;
}

export const REQUIREMENT_CATEGORIES = ["document", "english", "referee", "academic", "funding", "condition", "other"] as const;
export type RequirementCategory = (typeof REQUIREMENT_CATEGORIES)[number];

export const REQUIREMENT_STATUSES = ["unknown", "not-started", "in-progress", "ready", "submitted", "not-applicable", "waived"] as const;
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export interface ApplicationRequirement {
  id: string;
  category: RequirementCategory;
  label: string;
  /** "catalogue" when suggested from source-backed requirements; "user" when added by hand. */
  origin: "catalogue" | "user";
  /** Claim ids or catalogue labels the suggestion came from. */
  sourceRefs: string[];
  status: RequirementStatus;
  documentId: string | null;
  refereeRequestId: string | null;
  dueDate: string | null;
  notes: string | null;
}

export interface StageChange {
  stage: ApplicationStage;
  at: string;
  note: string | null;
}

export interface ApplicationRecord extends BaseRecord {
  opportunityId: string;
  kind: OpportunityKind;
  labelSnapshot: string;
  intake: string | null;
  stage: ApplicationStage;
  stageHistory: StageChange[];
  fundingRoutes: FundingRouteChoice[];
  deadlineIds: string[];
  officialUrl: string | null;
  /** Private application reference, kept only in this browser and in personal backups. */
  portalReference: string | null;
  submittedOn: string | null;
  decisionOn: string | null;
  requirements: ApplicationRequirement[];
  notes: string | null;
  shortlistId: string | null;
}

export const DOCUMENT_TYPES = [
  "passport",
  "degree-certificate",
  "transcript",
  "course-descriptions",
  "moi-certificate",
  "english-test-certificate",
  "cv-professional",
  "cv-academic",
  "motivation-letter",
  "statement-of-purpose",
  "research-proposal",
  "recommendation-letter",
  "employment-certificate",
  "work-experience-form",
  "leadership-evidence",
  "scholarship-form",
  "other",
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_AVAILABILITY = ["available", "in-preparation", "requested", "not-started", "unknown"] as const;
export type DocumentAvailability = (typeof DOCUMENT_AVAILABILITY)[number];
export const TRANSLATION_STATUSES = ["not-needed", "needed", "in-progress", "done", "unknown"] as const;
export const CERTIFICATION_STATUSES = ["not-needed", "needed", "in-progress", "done", "unknown"] as const;

export interface DocumentRecord extends BaseRecord {
  title: string;
  type: DocumentType;
  availability: DocumentAvailability;
  language: string | null;
  translation: (typeof TRANSLATION_STATUSES)[number];
  certification: (typeof CERTIFICATION_STATUSES)[number];
  issueDate: string | null;
  expiryDate: string | null;
  version: string | null;
  /** Where the user keeps the file (free text). Files themselves are never stored. */
  locationHint: string | null;
  evidence: EvidenceBasis;
  applicationIds: string[];
  notes: string | null;
}

export const ENGLISH_EVIDENCE_KINDS = ["english-medium-degree", "moi-certificate", "test-planned", "test-booked", "test-completed", "other"] as const;
export type EnglishEvidenceKind = (typeof ENGLISH_EVIDENCE_KINDS)[number];
export const ENGLISH_TEST_TYPES = [
  "IELTS Academic",
  "IELTS General Training",
  "TOEFL iBT",
  "PTE Academic",
  "Cambridge C1 Advanced",
  "Cambridge C2 Proficiency",
  "Duolingo English Test",
  "Other",
] as const;

export interface EnglishScores {
  overall: string | null;
  listening: string | null;
  reading: string | null;
  writing: string | null;
  speaking: string | null;
}

export interface EnglishEvidence extends BaseRecord {
  kind: EnglishEvidenceKind;
  title: string;
  testType: string | null;
  testDate: string | null;
  /** A booking is only recorded when the user confirms it. */
  bookingConfirmed: boolean;
  scores: EnglishScores | null;
  targetScores: EnglishScores | null;
  certificateAvailable: "yes" | "no" | "unknown";
  validUntil: string | null;
  evidence: EvidenceBasis;
  documentId: string | null;
  notes: string | null;
}

export const GENERAL_LETTER_STATES = ["none", "draft", "signed", "unknown"] as const;

export interface Referee extends BaseRecord {
  name: string;
  relationship: string | null;
  category: "academic" | "professional" | "other";
  /** Optional private contact detail; never required. */
  contact: string | null;
  generalLetter: (typeof GENERAL_LETTER_STATES)[number];
  generalLetterEvidence: EvidenceBasis;
  notes: string | null;
}

export const REFEREE_REQUEST_STATUSES = [
  "identified",
  "agreement-requested",
  "agreed",
  "draft-prepared",
  "letter-received",
  "request-sent",
  "submission-owner-confirmed",
  "receipt-verified",
  "declined",
  "unknown",
] as const;
export type RefereeRequestStatus = (typeof REFEREE_REQUEST_STATUSES)[number];

export interface RefereeRequest extends BaseRecord {
  refereeId: string;
  applicationId: string | null;
  purpose: string | null;
  status: RefereeRequestStatus;
  dueDate: string | null;
  deadlineId: string | null;
  /** Only when known; never invented. */
  submittedOn: string | null;
  evidenceNote: string | null;
  notes: string | null;
}

export const TASK_CATEGORIES = ["document", "english", "referee", "application", "funding", "travel", "admin", "other"] as const;
export const TASK_STATUSES = ["open", "in-progress", "done", "dropped"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface Task extends BaseRecord {
  title: string;
  description: string | null;
  /** "target" marks a personal preparation target (shown distinctly from official deadlines). */
  kind: "task" | "target";
  category: (typeof TASK_CATEGORIES)[number];
  priority: "high" | "medium" | "low" | null;
  dueDate: string | null;
  status: TaskStatus;
  completedAt: string | null;
  applicationId: string | null;
  opportunityId: string | null;
  /** The official catalogue deadline this task prepares for (never overwritten by the task's own date). */
  deadlineId: string | null;
  origin: "user" | "suggested";
  notes: string | null;
}

export const EXPENSE_CATEGORIES = [
  "application-fee",
  "english-test",
  "translation",
  "certification",
  "visa",
  "travel",
  "tuition",
  "accommodation",
  "living",
  "other",
] as const;
export const EXPENSE_STATUSES = ["planned", "paid", "waived", "refunded"] as const;

export interface Expense extends BaseRecord {
  label: string;
  category: (typeof EXPENSE_CATEGORIES)[number];
  money: Money;
  status: (typeof EXPENSE_STATUSES)[number];
  basis: "estimate" | "actual";
  date: string | null;
  applicationId: string | null;
  opportunityId: string | null;
  notes: string | null;
}

export interface ExchangeRate extends BaseRecord {
  /** 1 unit of `from` = `rate` units of `to`. */
  from: string;
  to: string;
  rate: string;
  rateDate: string | null;
  source: string | null;
}

export const ASSESSMENT_AREAS = [
  "academic",
  "english",
  "scholarship",
  "nationality-residency",
  "work-experience",
  "leadership",
  "financial",
  "nomination",
  "return-obligation",
  "documents",
] as const;
export type AssessmentArea = (typeof ASSESSMENT_AREAS)[number];

export const ASSESSMENT_STATUSES = [
  "appears-satisfied",
  "potentially-satisfied",
  "evidence-missing",
  "unclear",
  "potential-mismatch",
  "explicit-mismatch",
  "not-applicable",
] as const;
export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

export interface Assessment extends BaseRecord {
  opportunityId: string;
  applicationId: string | null;
  area: AssessmentArea;
  /** Stable key of the requirement assessed (e.g. "english:tests"), so a review is not duplicated. */
  requirementKey: string;
  requirementText: string;
  sourceClaimIds: string[];
  status: AssessmentStatus;
  basis: string | null;
  reviewedAt: string;
}

// ---------- AP-09 private readiness workspace (schema 2) ----------

/** How one of your courses relates to a programme requirement. Only an institution can confirm a mapping. */
export const COURSE_MAPPING_STATUSES = ["owner-mapped", "institution-confirmed", "institution-rejected", "unclear"] as const;
export type CourseMappingStatus = (typeof COURSE_MAPPING_STATUSES)[number];

export interface CourseMapping {
  opportunityId: string;
  /** Stable key of the requirement (e.g. "academic:mathematics"), so a mapping is not duplicated. */
  requirementKey: string;
  requirementText: string;
  status: CourseMappingStatus;
  basis: string | null;
}

/** One course from a transcript, in its own credit system. Credits are never converted (for example, Egyptian
 * credit hours are not ECTS) and grades are kept exactly as printed. */
export interface CourseRecord extends BaseRecord {
  /** Id of the qualification in the profile this course belongs to, if recorded. */
  qualificationId: string | null;
  code: string | null;
  title: string;
  term: string | null;
  credits: { amount: string; system: string } | null;
  gradeAsStated: string | null;
  /** Your own subject grouping (e.g. "mathematics", "programming"); not an institutional classification. */
  subjectAreas: string[];
  mappings: CourseMapping[];
  evidence: EvidenceBasis;
  notes: string | null;
}

export const READINESS_AREAS = [
  "academic-profile",
  "native-credits",
  "course-mapping",
  "recognition",
  "english",
  "gre",
  "documents",
  "references",
  "employment",
  "certified-hours",
  "leadership",
  "scholarship",
  "finances",
  "other",
] as const;
export type ReadinessArea = (typeof READINESS_AREAS)[number];

/** Readiness states (AP-09 brief section 15). "Satisfied with evidence" needs at least one linked document;
 * nothing is ever set automatically, and a missing review is "unknown", never "satisfied" or "not satisfied". */
export const READINESS_STATES = [
  "satisfied-with-evidence",
  "potentially-satisfied",
  "institutional-confirmation-required",
  "evidence-missing",
  "not-satisfied",
  "not-applicable",
  "unknown",
] as const;
export type ReadinessState = (typeof READINESS_STATES)[number];

export interface ReadinessItem extends BaseRecord {
  /** Catalogue id (PRG-/SCH-) or null for a general item that applies to every application. */
  opportunityId: string | null;
  applicationId: string | null;
  area: ReadinessArea;
  /** Stable key so the same requirement is not tracked twice for the same application. */
  requirementKey: string;
  requirementText: string;
  sourceClaimIds: string[];
  state: ReadinessState;
  evidenceDocumentIds: string[];
  basis: string | null;
  reviewedAt: string;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}

export interface PlannerData {
  profile: Profile[];
  shortlist: ShortlistEntry[];
  applications: ApplicationRecord[];
  documents: DocumentRecord[];
  englishEvidence: EnglishEvidence[];
  referees: Referee[];
  refereeRequests: RefereeRequest[];
  tasks: Task[];
  expenses: Expense[];
  exchangeRates: ExchangeRate[];
  assessments: Assessment[];
  courses: CourseRecord[];
  readiness: ReadinessItem[];
}

export type StoreName = keyof PlannerData;

export const STORE_NAMES: StoreName[] = [
  "profile",
  "shortlist",
  "applications",
  "documents",
  "englishEvidence",
  "referees",
  "refereeRequests",
  "tasks",
  "expenses",
  "exchangeRates",
  "assessments",
  "courses",
  "readiness",
];

/** The stores of planner schema 1, frozen: the IndexedDB upgrade from nothing to version 1 creates exactly these. */
export const V1_STORE_NAMES: readonly StoreName[] = [
  "profile",
  "shortlist",
  "applications",
  "documents",
  "englishEvidence",
  "referees",
  "refereeRequests",
  "tasks",
  "expenses",
  "exchangeRates",
  "assessments",
];

export const STORE_LABEL: Record<StoreName, string> = {
  profile: "Profile",
  shortlist: "Shortlist entries",
  applications: "Applications",
  documents: "Documents",
  englishEvidence: "English evidence",
  referees: "Referees",
  refereeRequests: "Referee requests",
  tasks: "Tasks and targets",
  expenses: "Expenses",
  exchangeRates: "Exchange rates",
  assessments: "Eligibility reviews",
  courses: "Courses",
  readiness: "Readiness items",
};

export function emptyPlannerData(): PlannerData {
  return {
    profile: [],
    shortlist: [],
    applications: [],
    documents: [],
    englishEvidence: [],
    referees: [],
    refereeRequests: [],
    tasks: [],
    expenses: [],
    exchangeRates: [],
    assessments: [],
    courses: [],
    readiness: [],
  };
}

export function recordCount(data: PlannerData): number {
  return STORE_NAMES.reduce((n, s) => n + data[s].length, 0);
}
