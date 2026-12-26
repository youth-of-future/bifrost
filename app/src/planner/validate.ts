// Record validation for the personal planner. Used for every write that comes from outside the typed UI
// (backup import, private migration file), so a malformed file can never put a malformed record into the
// database. Small hand-written rules - no schema library.
import {
  ACTIVITY_KINDS,
  APPLICATION_STAGES,
  ASSESSMENT_AREAS,
  ASSESSMENT_STATUSES,
  CERTIFICATION_STATUSES,
  CERTIFIED_UNITS,
  COURSE_MAPPING_STATUSES,
  DOCUMENT_AVAILABILITY,
  DOCUMENT_TYPES,
  EMPLOYMENT_MODES,
  ENGLISH_EVIDENCE_KINDS,
  EVIDENCE_BASIS,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUSES,
  FUNDING_DECISIONS,
  GENERAL_LETTER_STATES,
  READINESS_AREAS,
  READINESS_STATES,
  REFEREE_REQUEST_STATUSES,
  REQUIREMENT_CATEGORIES,
  REQUIREMENT_STATUSES,
  TASK_CATEGORIES,
  TASK_STATUSES,
  TRANSLATION_STATUSES,
} from "./types";
import type { StoreName } from "./types";
import { isDecimal } from "./money";

type Rule = (value: unknown, path: string, errors: string[]) => void;

const DATE_RE = /^\d{4}-\d{2}(-\d{2})?$/;
const ISO_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const str = (opts: { nullable?: boolean; min?: number; max?: number } = {}): Rule => (v, p, e) => {
  if (v === null && opts.nullable) return;
  if (typeof v !== "string") return void e.push(`${p} must be ${opts.nullable ? "text or null" : "text"}`);
  if (opts.min !== undefined && v.trim().length < opts.min) e.push(`${p} must not be empty`);
  if (v.length > (opts.max ?? 20_000)) e.push(`${p} is too long`);
};
const date = (nullable = true): Rule => (v, p, e) => {
  if (v === null && nullable) return;
  if (typeof v !== "string" || !DATE_RE.test(v)) e.push(`${p} must be a date (YYYY-MM-DD or YYYY-MM)${nullable ? " or null" : ""}`);
};
const timestamp: Rule = (v, p, e) => {
  if (typeof v !== "string" || !ISO_TS_RE.test(v)) e.push(`${p} must be an ISO timestamp in UTC`);
};
const oneOf = (values: readonly string[], nullable = false): Rule => (v, p, e) => {
  if (v === null && nullable) return;
  if (typeof v !== "string" || !values.includes(v)) e.push(`${p} must be one of: ${values.join(", ")}`);
};
const bool: Rule = (v, p, e) => {
  if (typeof v !== "boolean") e.push(`${p} must be true or false`);
};
const num = (opts: { nullable?: boolean; min?: number; max?: number; int?: boolean } = {}): Rule => (v, p, e) => {
  if (v === null && opts.nullable) return;
  if (typeof v !== "number" || !Number.isFinite(v)) return void e.push(`${p} must be a number`);
  if (opts.int && !Number.isInteger(v)) e.push(`${p} must be a whole number`);
  if (opts.min !== undefined && v < opts.min) e.push(`${p} must be at least ${opts.min}`);
  if (opts.max !== undefined && v > opts.max) e.push(`${p} must be at most ${opts.max}`);
};
const arrayOf = (rule: Rule): Rule => (v, p, e) => {
  if (!Array.isArray(v)) return void e.push(`${p} must be a list`);
  v.forEach((item, i) => rule(item, `${p}[${i}]`, e));
};
const money = (nullable = false): Rule => (v, p, e) => {
  if (v === null && nullable) return;
  if (!isObj(v)) return void e.push(`${p} must be an amount with a currency`);
  if (typeof v.amount !== "string" || !isDecimal(v.amount)) e.push(`${p}.amount must be a decimal string such as "85.00"`);
  if (typeof v.currency !== "string" || !/^[A-Z]{3}$/.test(v.currency)) e.push(`${p}.currency must be a three-letter currency code`);
};
const shape = (fields: Record<string, Rule>, opts: { optional?: string[] } = {}): Rule => (v, p, e) => {
  if (!isObj(v)) return void e.push(`${p} must be an object`);
  for (const [k, rule] of Object.entries(fields)) {
    if (!(k in v)) {
      if (!opts.optional?.includes(k)) e.push(`${p}.${k} is missing`);
      continue;
    }
    rule(v[k], `${p}.${k}`, e);
  }
};
const nullableShape = (fields: Record<string, Rule>): Rule => (v, p, e) => (v === null ? undefined : shape(fields)(v, p, e));

const ID = str({ min: 1, max: 200 });
const TEXT = str({ nullable: true });
const LABEL = str({ min: 1, max: 2_000 });
const SCORES = nullableShape({ overall: TEXT, listening: TEXT, reading: TEXT, writing: TEXT, speaking: TEXT });

const BASE: Record<string, Rule> = { id: ID, createdAt: timestamp, updatedAt: timestamp };

const QUALIFICATION = shape({
  id: ID,
  level: TEXT,
  title: TEXT,
  discipline: TEXT,
  institution: TEXT,
  country: TEXT,
  start: date(),
  graduation: date(),
  gpa: TEXT,
  gpaScale: TEXT,
  gradeAsStated: TEXT,
  credits: nullableShape({ amount: str({ min: 1 }), system: str({ min: 1 }) }),
  mediumOfInstruction: TEXT,
  subjects: arrayOf(str()),
  evidence: oneOf(EVIDENCE_BASIS),
  notes: TEXT,
});
const EMPLOYMENT = shape({
  id: ID,
  organisation: TEXT,
  role: TEXT,
  start: date(),
  end: date(),
  current: bool,
  mode: oneOf(EMPLOYMENT_MODES),
  weeklyHours: num({ nullable: true, min: 0, max: 100 }),
  location: TEXT,
  evidence: oneOf(EVIDENCE_BASIS),
  notes: TEXT,
  certifiedHours: nullableShape({
    amount: (v, p, e) => {
      if (typeof v !== "string" || !isDecimal(v) || v.trim().startsWith("-")) e.push(`${p} must be a non-negative decimal string such as "1450"`);
    },
    unit: oneOf(CERTIFIED_UNITS),
    period: TEXT,
    documentId: str({ nullable: true }),
  }),
}, { optional: ["certifiedHours"] });
const ACTIVITY = shape({ id: ID, kind: oneOf(ACTIVITY_KINDS), title: LABEL, organisation: TEXT, start: date(), end: date(), evidence: oneOf(EVIDENCE_BASIS), notes: TEXT });
const REQUIREMENT = shape({
  id: ID,
  category: oneOf(REQUIREMENT_CATEGORIES),
  label: LABEL,
  origin: oneOf(["catalogue", "user"]),
  sourceRefs: arrayOf(str()),
  status: oneOf(REQUIREMENT_STATUSES),
  documentId: str({ nullable: true }),
  refereeRequestId: str({ nullable: true }),
  dueDate: date(),
  notes: TEXT,
});

export const STORE_RULES: Record<StoreName, Record<string, Rule>> = {
  profile: {
    ...BASE,
    displayName: TEXT,
    nationality: TEXT,
    applicantCategory: TEXT,
    residence: TEXT,
    qualifications: arrayOf(QUALIFICATION),
    employment: arrayOf(EMPLOYMENT),
    activities: arrayOf(ACTIVITY),
    interests: TEXT,
    preferredCountries: arrayOf(str()),
    preferredDisciplines: arrayOf(str()),
    fundingPreferences: TEXT,
    budget: money(true),
    budgetNote: TEXT,
    notes: TEXT,
  },
  shortlist: {
    ...BASE,
    opportunityId: ID,
    kind: oneOf(["programme", "scholarship"]),
    labelSnapshot: LABEL,
    intake: TEXT,
    fundingRouteIds: arrayOf(ID),
    fundingNote: TEXT,
    priority: num({ nullable: true, min: 1, max: 5, int: true }),
    reasons: TEXT,
    notes: TEXT,
    compare: bool,
  },
  applications: {
    ...BASE,
    opportunityId: ID,
    kind: oneOf(["programme", "scholarship"]),
    labelSnapshot: LABEL,
    intake: TEXT,
    stage: oneOf(APPLICATION_STAGES),
    stageHistory: arrayOf(shape({ stage: oneOf(APPLICATION_STAGES), at: timestamp, note: TEXT })),
    fundingRoutes: arrayOf(shape({ id: str({ nullable: true }), label: LABEL, decision: oneOf(FUNDING_DECISIONS), notes: TEXT })),
    deadlineIds: arrayOf(ID),
    officialUrl: TEXT,
    portalReference: TEXT,
    submittedOn: date(),
    decisionOn: date(),
    requirements: arrayOf(REQUIREMENT),
    notes: TEXT,
    shortlistId: str({ nullable: true }),
  },
  documents: {
    ...BASE,
    title: LABEL,
    type: oneOf(DOCUMENT_TYPES),
    availability: oneOf(DOCUMENT_AVAILABILITY),
    language: TEXT,
    translation: oneOf(TRANSLATION_STATUSES),
    certification: oneOf(CERTIFICATION_STATUSES),
    issueDate: date(),
    expiryDate: date(),
    version: TEXT,
    locationHint: TEXT,
    evidence: oneOf(EVIDENCE_BASIS),
    applicationIds: arrayOf(ID),
    notes: TEXT,
  },
  englishEvidence: {
    ...BASE,
    kind: oneOf(ENGLISH_EVIDENCE_KINDS),
    title: LABEL,
    testType: TEXT,
    testDate: date(),
    bookingConfirmed: bool,
    scores: SCORES,
    targetScores: SCORES,
    certificateAvailable: oneOf(["yes", "no", "unknown"]),
    validUntil: date(),
    evidence: oneOf(EVIDENCE_BASIS),
    documentId: str({ nullable: true }),
    notes: TEXT,
  },
  referees: {
    ...BASE,
    name: LABEL,
    relationship: TEXT,
    category: oneOf(["academic", "professional", "other"]),
    contact: TEXT,
    generalLetter: oneOf(GENERAL_LETTER_STATES),
    generalLetterEvidence: oneOf(EVIDENCE_BASIS),
    notes: TEXT,
  },
  refereeRequests: {
    ...BASE,
    refereeId: ID,
    applicationId: str({ nullable: true }),
    purpose: TEXT,
    status: oneOf(REFEREE_REQUEST_STATUSES),
    dueDate: date(),
    deadlineId: str({ nullable: true }),
    submittedOn: date(),
    evidenceNote: TEXT,
    notes: TEXT,
  },
  tasks: {
    ...BASE,
    title: LABEL,
    description: TEXT,
    kind: oneOf(["task", "target"]),
    category: oneOf(TASK_CATEGORIES),
    priority: oneOf(["high", "medium", "low"], true),
    dueDate: date(),
    status: oneOf(TASK_STATUSES),
    completedAt: str({ nullable: true }),
    applicationId: str({ nullable: true }),
    opportunityId: str({ nullable: true }),
    deadlineId: str({ nullable: true }),
    origin: oneOf(["user", "suggested"]),
    notes: TEXT,
  },
  expenses: {
    ...BASE,
    label: LABEL,
    category: oneOf(EXPENSE_CATEGORIES),
    money: money(),
    status: oneOf(EXPENSE_STATUSES),
    basis: oneOf(["estimate", "actual"]),
    date: date(),
    applicationId: str({ nullable: true }),
    opportunityId: str({ nullable: true }),
    notes: TEXT,
  },
  exchangeRates: {
    ...BASE,
    from: str({ min: 3, max: 3 }),
    to: str({ min: 3, max: 3 }),
    rate: (v, p, e) => {
      if (typeof v !== "string" || !isDecimal(v) || Number(v) <= 0) e.push(`${p} must be a positive decimal string`);
    },
    rateDate: date(),
    source: TEXT,
  },
  assessments: {
    ...BASE,
    opportunityId: ID,
    applicationId: str({ nullable: true }),
    area: oneOf(ASSESSMENT_AREAS),
    requirementKey: ID,
    requirementText: LABEL,
    sourceClaimIds: arrayOf(str()),
    status: oneOf(ASSESSMENT_STATUSES),
    basis: TEXT,
    reviewedAt: timestamp,
  },
  courses: {
    ...BASE,
    qualificationId: str({ nullable: true }),
    code: TEXT,
    title: LABEL,
    term: TEXT,
    credits: nullableShape({ amount: str({ min: 1 }), system: str({ min: 1 }) }),
    gradeAsStated: TEXT,
    subjectAreas: arrayOf(str()),
    mappings: arrayOf(
      shape({ opportunityId: ID, requirementKey: ID, requirementText: LABEL, status: oneOf(COURSE_MAPPING_STATUSES), basis: TEXT }),
    ),
    evidence: oneOf(EVIDENCE_BASIS),
    notes: TEXT,
  },
  readiness: {
    ...BASE,
    opportunityId: str({ nullable: true }),
    applicationId: str({ nullable: true }),
    area: oneOf(READINESS_AREAS),
    requirementKey: ID,
    requirementText: LABEL,
    sourceClaimIds: arrayOf(str()),
    state: oneOf(READINESS_STATES),
    evidenceDocumentIds: arrayOf(ID),
    basis: TEXT,
    reviewedAt: timestamp,
  },
};

/** Rules across fields of one record (after the field rules pass). */
const RECORD_RULES: Partial<Record<StoreName, (r: Record<string, unknown>, path: string, e: string[]) => void>> = {
  readiness: (r, p, e) => {
    // "Satisfied with evidence" is never a bare claim: at least one document record must be linked.
    if (r.state === "satisfied-with-evidence" && Array.isArray(r.evidenceDocumentIds) && r.evidenceDocumentIds.length === 0)
      e.push(`${p}.state "satisfied-with-evidence" needs at least one linked evidence document`);
  },
};

/** Validates one record of a store. Returns error messages (empty when valid). Fields not in the rules are
 * allowed and preserved (see `splitUnknownFields`). */
export function validateRecord(store: StoreName, record: unknown, path: string = store): string[] {
  const errors: string[] = [];
  shape(STORE_RULES[store], { optional: ["extra"] })(record, path, errors);
  if (!errors.length && isObj(record)) RECORD_RULES[store]?.(record, path, errors);
  return errors;
}

/** Moves fields the current schema does not know into `extra`, so nothing from a backup is silently lost. */
export function splitUnknownFields<T extends Record<string, unknown>>(store: StoreName, record: T): T {
  const known = new Set([...Object.keys(STORE_RULES[store]), "extra"]);
  const extra: Record<string, unknown> = isObj(record.extra) ? { ...record.extra } : {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (known.has(k)) out[k] = v;
    else extra[k] = v;
  }
  if (Object.keys(extra).length > 0) out.extra = extra;
  else delete out.extra;
  return out as T;
}
