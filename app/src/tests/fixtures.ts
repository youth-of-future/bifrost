import type { DeadlineEvent, ExplorerDataset, FundingLink, Programme } from "../types/explorer";
import type { PrivateOverlay } from "../types/private";

function baseProgramme(overrides: Partial<Programme> = {}): Programme {
  return {
    id: "PRG-TEST",
    name: "Test Programme",
    institution: "Test University",
    country: "Testland",
    countries: ["Testland"],
    city: null,
    degree: null,
    intake: null,
    teachingLanguage: null,
    applicationFee: null,
    applicationFeeCurrency: null,
    mobility: [],
    deadlines: [],
    scholarships: [],
    englishRequirements: { testsAccepted: null, ieltsComponents: null },
    academic: { prerequisitesSummary: null, greRequired: null, interviewRequired: null },
    documentRequirements: [],
    referenceRequirements: {
      mandatoryTotal: null,
      academicMinimum: null,
      professionalMinimum: null,
      professionalPermitted: null,
      optional: null,
      submissionMethod: null,
    },
    officialLinks: [],
    verification: {
      researchStatus: "not-assessed",
      evidenceStatus: null,
      outstandingBlockers: null,
      supportingClaimIds: [],
    },
    ...overrides,
  };
}

export function makeDataset(programmes: Partial<Programme>[] = [{}]): ExplorerDataset {
  return {
    schemaVersion: "1.0",
    snapshotDate: "2026-11-29",
    programmes: programmes.map((p) => baseProgramme(p)),
  };
}

export function makeMultiCountryProgramme(): Partial<Programme> {
  return {
    id: "PRG-JOINT",
    name: "Joint Erasmus Programme",
    countries: ["Belgium", "Sweden", "Egypt"],
    mobility: [
      { institution: "Université Libre de Bruxelles", country: "Belgium", role: "coordinating", stage: "Year 1", notes: null },
      { institution: "KTH Royal Institute of Technology", country: "Sweden", role: "mandatory", stage: "Year 2", notes: null },
      { institution: "Nile University", country: "Egypt", role: "optional", stage: null, notes: "Exchange semester" },
    ],
  };
}

export function makeProgrammeWithScholarships(): Partial<Programme> {
  return {
    id: "PRG-SCH",
    name: "Programme with nested scholarships",
    scholarships: [
      {
        id: "SCH-001",
        name: "Full scholarship",
        coverage: "Full tuition and stipend",
        currentCycle: true,
        tuitionAmount: null,
        tuitionCurrency: null,
        tuitionCoveragePercent: 100,
        scholarshipAmount: null,
        remainingTuition: 0,
        livingAllowanceAmount: 1400,
        livingAllowanceCurrency: "EUR",
        livingAllowanceFrequency: "per month",
        applicationRoute: "separate-application",
        nominationRequired: null,
        returnHomeRestriction: null,
        englishDeadline: "2027-02-01",
        referenceRequirements: {
          mandatoryTotal: "2",
          academicMinimum: "2",
          professionalMinimum: "0",
          professionalPermitted: "No",
          optional: "None recorded",
          submissionMethod: "Unknown",
        },
      },
      {
        id: null,
        name: "Embedded tuition waiver",
        coverage: "Tuition waived",
        currentCycle: true,
        tuitionAmount: 0,
        tuitionCurrency: "EUR",
        tuitionCoveragePercent: 100,
        scholarshipAmount: null,
        remainingTuition: 0,
        livingAllowanceAmount: null,
        livingAllowanceCurrency: null,
        livingAllowanceFrequency: null,
        applicationRoute: "automatic",
        nominationRequired: null,
        returnHomeRestriction: null,
        englishDeadline: null,
        referenceRequirements: {
          mandatoryTotal: null,
          academicMinimum: null,
          professionalMinimum: null,
          professionalPermitted: null,
          optional: null,
          submissionMethod: null,
        },
      },
    ],
  };
}

export function makePrivateOverlay(overrides: Partial<PrivateOverlay> = {}): PrivateOverlay {
  return {
    schemaVersion: "1.0",
    snapshotDate: "2026-11-29",
    programmes: [
      {
        id: "PRG-TEST",
        destination: "Testland",
        recommendation: "Strong match",
        academicSuitability: "Meets all prerequisites",
        scholarships: [
          { id: "SCH-001", compatibility: "compatible", applicationPriority: "high", moiAccepted: "Unknown", ieltsLater: "At application" },
        ],
        documentReadiness: [{ item: "Passport", status: "available", detail: "Valid until 2030" }],
      },
    ],
    ...overrides,
  };
}

// ---------- AP-03B: catalogue sections for calendar / funding-filter tests (synthetic, public-style data only) ----------

export function makeEvent(overrides: Partial<DeadlineEvent> = {}): DeadlineEvent {
  return {
    id: "DL-test",
    kind: "application",
    localDate: "2027-01-15",
    localTime: null,
    timeZone: null,
    cairo: null,
    cairoNote: "date only - no closing time stated, none assumed",
    utc: null,
    dateOnly: true,
    class: "confirmed",
    roundFunding: null,
    intake: null,
    description: "Synthetic deadline",
    sourceUrl: "https://example.org/admissions",
    sourceUrls: ["https://example.org/admissions"],
    evidence: [{ tier: "current-official", status: "verified", class: "confirmed", verifiedOn: "2026-12-01", sourceUrl: "https://example.org/admissions", claimId: "CLM-T1" }],
    opportunityIds: ["PRG-A"],
    claimIds: ["CLM-T1"],
    conflict: null,
    ...overrides,
  };
}

export function makeLink(overrides: Partial<FundingLink> = {}): FundingLink {
  return {
    id: "MAP-T",
    scholarshipId: "SCH-T",
    programmeId: "PRG-A",
    coverage: "full-cost",
    applicationRoute: "separate-application",
    academicYear: "2027/28",
    fundingStatus: null,
    restrictions: null,
    uncertainty: null,
    deadlineClaimId: null,
    ...overrides,
  };
}

/** A schema-1.2 dataset with programmes, scholarships, funding links and a deadline feed. */
export function makeCatalogue(): ExplorerDataset {
  const ds = makeDataset([
    { id: "PRG-A", name: "Alpha Data Science", institution: "Alpha University", country: "Germany", countries: ["Germany"], fundingLinkIds: ["MAP-1", "MAP-2"], verification: { researchStatus: "assessed", evidenceStatus: null, outstandingBlockers: null, supportingClaimIds: [] } },
    { id: "PRG-B", name: "Beta Analytics", institution: "Beta University", country: "Italy", countries: ["Italy"], fundingLinkIds: ["MAP-3"] },
    { id: "PRG-C", name: "Gamma Robotics", institution: "Gamma consortium (not verified)", country: "Joint (coordinator Spain)", countries: ["Joint (coordinator Spain)"], fundingLinkIds: ["MAP-4"] },
    { id: "PRG-D", name: "Delta Statistics", institution: "Alpha University", country: "Germany", countries: ["Germany"] },
  ]);
  ds.schemaVersion = "1.2";
  ds.snapshotDate = "2026-12-24";
  ds.scholarships = [
    { id: "SCH-1", name: "Alpha Excellence Award", provider: "Alpha University", country: "Germany", fundingCategory: "fully-funded", verificationStatus: "verified", programmeIds: ["PRG-A"], coverage: [], eligibility: [], obligations: [], officialLinks: [] },
  ];
  ds.fundingLinks = [
    makeLink({ id: "MAP-1", programmeId: "PRG-A", coverage: "full-cost", scholarshipId: "SCH-1", deadlineClaimId: "CLM-S1" }),
    makeLink({ id: "MAP-2", programmeId: "PRG-A", coverage: "partial-tuition" }),
    makeLink({ id: "MAP-3", programmeId: "PRG-B", coverage: "partial-tuition" }),
    makeLink({ id: "MAP-4", programmeId: "PRG-C", coverage: "unknown" }),
  ];
  ds.institutions = [
    { name: "Alpha University", countries: ["Germany"], programmeIds: ["PRG-A", "PRG-D"] },
    { name: "Beta University", countries: ["Italy"], programmeIds: ["PRG-B"] },
    { name: "Gamma consortium (not verified)", countries: ["Joint (coordinator Spain)"], programmeIds: ["PRG-C"] },
  ];
  ds.deadlines = [
    makeEvent({ id: "DL-past", localDate: "2026-12-01", opportunityIds: ["PRG-B"], claimIds: ["CLM-P"] }),
    makeEvent({ id: "DL-a1", localDate: "2027-01-15", opportunityIds: ["PRG-A"], claimIds: ["CLM-A1"], roundFunding: "admission-only" }),
    makeEvent({
      id: "DL-s1", kind: "scholarship", localDate: "2027-01-15", localTime: "23:59", timeZone: "CET", dateOnly: false,
      cairo: "2027-01-16 00:59", cairoNote: null, utc: "2027-01-15T22:59Z", opportunityIds: ["SCH-1", "PRG-A"], claimIds: ["CLM-S1"], roundFunding: "full-scholarship",
    }),
    makeEvent({ id: "DL-b1", localDate: "2027-01-15", opportunityIds: ["PRG-B"], claimIds: ["CLM-B1"], class: "unconfirmed" }),
    makeEvent({ id: "DL-c1", kind: "documents", localDate: "2027-01-15", opportunityIds: ["PRG-C"], claimIds: ["CLM-C1"] }),
    makeEvent({
      id: "DL-et", localDate: "2027-02-01", localTime: "12:00", timeZone: "ET", dateOnly: false, cairo: null,
      cairoNote: "source time zone 'ET' not recognised - no Cairo time derived", utc: null, opportunityIds: ["PRG-B"], claimIds: ["CLM-ET"],
    }),
    makeEvent({
      id: "DL-x14", localDate: "2027-04-14", localTime: "15:00", timeZone: "EEST", dateOnly: false, cairo: "2027-04-14 14:00", cairoNote: null,
      utc: "2027-04-14T12:00Z", roundFunding: "self-funded", opportunityIds: ["PRG-C"], claimIds: ["CLM-X14"],
      conflict: { withIds: ["DL-x15"], claimIds: ["CLM-X14", "CLM-X15"], note: "Two official pages disagree on the self-funded close." },
    }),
    makeEvent({
      id: "DL-x15", localDate: "2027-04-15", localTime: "15:00", timeZone: "Helsinki time (as stated)", dateOnly: false, cairo: "2027-04-15 14:00", cairoNote: null,
      utc: "2027-04-15T12:00Z", roundFunding: "self-funded", opportunityIds: ["PRG-C"], claimIds: ["CLM-X15"],
      conflict: { withIds: ["DL-x14"], claimIds: ["CLM-X14", "CLM-X15"], note: "Two official pages disagree on the self-funded close." },
    }),
    makeEvent({
      id: "DL-cest", localDate: "2026-12-31", localTime: "23:59", timeZone: "CEST (as stated; likely page error for CET)", dateOnly: false,
      cairo: "2026-12-31 23:59", cairoNote: null, utc: "2026-12-31T21:59Z", opportunityIds: ["PRG-D"], claimIds: ["CLM-CEST"],
    }),
    makeEvent({ id: "DL-ctx", localDate: "2027-03-01", opportunityIds: ["IMM-001"], claimIds: ["CLM-CTX"] }),
  ];
  return ds;
}

const ev = (claimId: string) => ({ tier: "current-official", status: "verified", class: "confirmed" as const, verifiedOn: "2026-12-01", sourceUrl: "https://example.org/p", claimId });

/** Schema 1.3 synthetic catalogue: structured English routes, duration, facts, an unlinked scheme and a general
 * procedure with a public name. No real applicant data. */
export function makeCatalogue13(): ExplorerDataset {
  const ds = makeCatalogue();
  ds.schemaVersion = "1.3";
  const a = ds.programmes.find((p) => p.id === "PRG-A")!;
  a.discipline = "data-cs-ai";
  a.duration = { months: 12, text: "12 months", claimId: "CLM-D1", verified: true };
  a.degree = "MSc";
  a.intake = "2027/28";
  a.english = {
    tests: [{ exam: "IELTS Academic", overall: "6.5", components: { writing: "6.0" }, dateRule: "within 2 years", conditions: null, claimIds: ["CLM-E1"] }],
    notAccepted: [{ exam: "IELTS General Training", claimIds: ["CLM-E2"] }],
    alternatives: [{ type: "medium-of-instruction", conditions: "Degree taught entirely in English, with an official certificate", claimIds: ["CLM-E3"] }],
    timing: "at-application",
    timingAsStated: "With the application",
    timingClaimIds: ["CLM-E4"],
  };
  a.facts = {
    academic: [{ ...ev("CLM-AC1"), attribute: "academic_requirements", text: "A bachelor degree in computer science or a related field.", intake: null, appliesTo: null, amount: null, currency: null, unit: null, previousCycle: false, conflicting: false }],
    fees: [{ ...ev("CLM-F1"), attribute: "tuition_international", text: "EUR 1,500 per semester", intake: null, appliesTo: "non-EU", amount: "1500", currency: "EUR", unit: "per semester", previousCycle: false, conflicting: false }],
  };
  a.documentRequirements = [
    { type: "CV", status: "Required" },
    { type: "Transcript", status: "Required" },
  ];
  a.referenceRequirements = { ...a.referenceRequirements, mandatoryTotal: "2" };
  ds.scholarships!.push({ id: "SCH-2", name: "Unlinked Mobility Grant", provider: "Grant Agency", country: "Italy", fundingCategory: "partial", verificationStatus: "unverified", programmeIds: [], coverage: [], eligibility: [], obligations: [], officialLinks: [] });
  ds.scholarships![0].eligibility = [{ ...ev("CLM-EL1"), text: "Applicants need two years of work experience and demonstrated leadership.", intake: null }];
  ds.scholarships![0].obligations = [{ ...ev("CLM-OB1"), text: "Return to the home country for two years.", intake: null }];
  ds.contexts = [{ id: "IMM-001", type: "immigration", typeLabel: "Immigration route", name: "Student visa appointment window", institution: null, country: "Germany" }];
  ds.deadlines!.push(makeEvent({ id: "DL-imm", localDate: "2027-03-10", opportunityIds: ["IMM-001"], claimIds: ["CLM-IMM"], obligation: "other" }));
  return ds;
}
