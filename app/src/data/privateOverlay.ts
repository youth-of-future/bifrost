import { validatePrivateOverlay } from "../types/private";
import type { PrivateOverlay, PrivateProgrammeAssessment } from "../types/private";
import { SUPPORTED_SCHEMA_VERSIONS } from "../types/explorer";

export type PrivateLoadResult =
  | { status: "empty" }
  | { status: "error"; message: string }
  | { status: "ready"; overlay: PrivateOverlay; byProgrammeId: Map<string, PrivateProgrammeAssessment> };

/** Parses and validates a locally-imported private overlay file. Never sent anywhere - stays in memory only
 * for the current browser session (persistent storage is CP7B.4's job, not this checkpoint's). */
export async function readPrivateOverlayFile(file: File): Promise<PrivateLoadResult> {
  let parsed: unknown;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch {
    return { status: "error", message: "That file is not valid JSON." };
  }
  const validation = validatePrivateOverlay(parsed, SUPPORTED_SCHEMA_VERSIONS);
  if (!validation.ok) {
    return { status: "error", message: `Private overlay file is invalid: ${validation.errors.join(" ")}` };
  }
  const overlay = parsed as PrivateOverlay;
  const byProgrammeId = new Map(overlay.programmes.map((p) => [p.id, p]));
  return { status: "ready", overlay, byProgrammeId };
}
