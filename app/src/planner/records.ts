// Factories for new personal records. Every field starts at its documented "unknown" value (null), never at
// a guessed default, and every record gets a fresh UUID and UTC timestamps.
import type {
  ApplicationRecord,
  ApplicationRequirement,
  Assessment,
  CourseRecord,
  DocumentRecord,
  EnglishEvidence,
  Expense,
  ExchangeRate,
  Profile,
  ReadinessItem,
  Referee,
  RefereeRequest,
  ShortlistEntry,
  Task,
} from "./types";

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const nowIso = () => new Date().toISOString();

function base() {
  const t = nowIso();
  return { id: newId(), createdAt: t, updatedAt: t };
}

/** Returns a copy with a fresh `updatedAt`. */
export function touched<T extends { updatedAt: string }>(r: T): T {
  return { ...r, updatedAt: nowIso() };
}

export const PROFILE_ID = "me";

export function newProfile(): Profile {
  const t = nowIso();
  return {
    id: PROFILE_ID,
    createdAt: t,
    updatedAt: t,
    displayName: null,
    nationality: null,
    applicantCategory: null,
    residence: null,
    qualifications: [],
    employment: [],
    activities: [],
    interests: null,
    preferredCountries: [],
    preferredDisciplines: [],
    fundingPreferences: null,
    budget: null,
    budgetNote: null,
    notes: null,
  };
}

export function newShortlistEntry(p: Pick<ShortlistEntry, "opportunityId" | "kind" | "labelSnapshot"> & Partial<ShortlistEntry>): ShortlistEntry {
  return {
    ...base(),
    intake: null,
    fundingRouteIds: [],
    fundingNote: null,
    priority: null,
    reasons: null,
    notes: null,
    compare: false,
    ...p,
  };
}

export function newApplication(p: Pick<ApplicationRecord, "opportunityId" | "kind" | "labelSnapshot"> & Partial<ApplicationRecord>): ApplicationRecord {
  const b = base();
  const stage = p.stage ?? "considering";
  return {
    ...b,
    intake: null,
    stage,
    stageHistory: [{ stage, at: b.createdAt, note: null }],
    fundingRoutes: [],
    deadlineIds: [],
    officialUrl: null,
    portalReference: null,
    submittedOn: null,
    decisionOn: null,
    requirements: [],
    notes: null,
    shortlistId: null,
    ...p,
  };
}

export function newRequirement(p: Pick<ApplicationRequirement, "category" | "label"> & Partial<ApplicationRequirement>): ApplicationRequirement {
  return { id: newId(), origin: "user", sourceRefs: [], status: "unknown", documentId: null, refereeRequestId: null, dueDate: null, notes: null, ...p };
}

export function newDocument(p: Pick<DocumentRecord, "title" | "type"> & Partial<DocumentRecord>): DocumentRecord {
  return {
    ...base(),
    availability: "unknown",
    language: null,
    translation: "unknown",
    certification: "unknown",
    issueDate: null,
    expiryDate: null,
    version: null,
    locationHint: null,
    evidence: "not-recorded",
    applicationIds: [],
    notes: null,
    ...p,
  };
}

export function newEnglishEvidence(p: Pick<EnglishEvidence, "kind" | "title"> & Partial<EnglishEvidence>): EnglishEvidence {
  return {
    ...base(),
    testType: null,
    testDate: null,
    bookingConfirmed: false,
    scores: null,
    targetScores: null,
    certificateAvailable: "unknown",
    validUntil: null,
    evidence: "not-recorded",
    documentId: null,
    notes: null,
    ...p,
  };
}

export function newReferee(p: Pick<Referee, "name"> & Partial<Referee>): Referee {
  return { ...base(), relationship: null, category: "academic", contact: null, generalLetter: "unknown", generalLetterEvidence: "not-recorded", notes: null, ...p };
}

export function newRefereeRequest(p: Pick<RefereeRequest, "refereeId"> & Partial<RefereeRequest>): RefereeRequest {
  return {
    ...base(),
    applicationId: null,
    purpose: null,
    status: "identified",
    dueDate: null,
    deadlineId: null,
    submittedOn: null,
    evidenceNote: null,
    notes: null,
    ...p,
  };
}

export function newTask(p: Pick<Task, "title"> & Partial<Task>): Task {
  return {
    ...base(),
    description: null,
    kind: "task",
    category: "other",
    priority: null,
    dueDate: null,
    status: "open",
    completedAt: null,
    applicationId: null,
    opportunityId: null,
    deadlineId: null,
    origin: "user",
    notes: null,
    ...p,
  };
}

export function newExpense(p: Pick<Expense, "label" | "money"> & Partial<Expense>): Expense {
  return {
    ...base(),
    category: "other",
    status: "planned",
    basis: "estimate",
    date: null,
    applicationId: null,
    opportunityId: null,
    notes: null,
    ...p,
  };
}

export function newExchangeRate(p: Pick<ExchangeRate, "from" | "to" | "rate"> & Partial<ExchangeRate>): ExchangeRate {
  return { ...base(), rateDate: null, source: "user-provided", ...p };
}

export function newCourse(p: Pick<CourseRecord, "title"> & Partial<CourseRecord>): CourseRecord {
  return { ...base(), qualificationId: null, code: null, term: null, credits: null, gradeAsStated: null, subjectAreas: [], mappings: [], evidence: "not-recorded", notes: null, ...p };
}

/** A readiness item starts as "unknown" unless the caller sets a state: nothing is pre-judged. */
export function newReadinessItem(p: Pick<ReadinessItem, "area" | "requirementKey" | "requirementText"> & Partial<ReadinessItem>): ReadinessItem {
  const b = base();
  return { ...b, opportunityId: null, applicationId: null, sourceClaimIds: [], state: "unknown", evidenceDocumentIds: [], basis: null, reviewedAt: b.createdAt, ...p };
}

export function newAssessment(
  p: Pick<Assessment, "opportunityId" | "area" | "requirementKey" | "requirementText" | "status"> & Partial<Assessment>,
): Assessment {
  const b = base();
  return { ...b, applicationId: null, sourceClaimIds: [], basis: null, reviewedAt: b.createdAt, ...p };
}
