// Types for the private, candidate-specific overlay (outputs/explorer-private.json). This file is NEVER bundled,
// never fetched automatically, and never committed/published - the owner imports it locally at runtime, and it is
// joined in-memory against the public dataset by stable programme/scholarship IDs. See the Checkpoint 7B.2 record (local project records).

export interface PrivateScholarshipAssessment {
  id: string | null;
  compatibility: string;
  applicationPriority: string | null;
  moiAccepted: string;
  ieltsLater: string;
}

export interface DocumentReadinessNote {
  item: string;
  status: string;
  detail: string;
}

export interface PrivateProgrammeAssessment {
  id: string;
  destination: string;
  recommendation: string;
  academicSuitability: string | null;
  scholarships: PrivateScholarshipAssessment[];
  documentReadiness: DocumentReadinessNote[];
}

export interface PrivateOverlay {
  schemaVersion: string;
  snapshotDate: string;
  note?: string;
  programmes: PrivateProgrammeAssessment[];
}

export interface PrivateOverlayValidation {
  ok: boolean;
  errors: string[];
}

export function validatePrivateOverlay(data: unknown, supportedVersions: readonly string[]): PrivateOverlayValidation {
  const errors: string[] = [];
  if (typeof data !== "object" || data === null) {
    return { ok: false, errors: ["File is not a JSON object."] };
  }
  const d = data as Record<string, unknown>;
  if (typeof d.schemaVersion !== "string") {
    errors.push("Missing or invalid 'schemaVersion'.");
  } else if (!supportedVersions.includes(d.schemaVersion)) {
    errors.push(`Unsupported schemaVersion '${d.schemaVersion}'. Supported: ${supportedVersions.join(", ")}.`);
  }
  if (!Array.isArray(d.programmes)) {
    errors.push("Missing or invalid 'programmes' array.");
  } else {
    d.programmes.forEach((p, i) => {
      if (typeof p !== "object" || p === null || typeof (p as Record<string, unknown>).id !== "string") {
        errors.push(`programmes[${i}] is missing a valid 'id'.`);
      }
    });
  }
  return { ok: errors.length === 0, errors };
}
