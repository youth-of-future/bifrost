import { isSupportedSchema, SUPPORTED_SCHEMA_VERSIONS } from "../types/explorer";
import type { ExplorerDataset } from "../types/explorer";

export type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: ExplorerDataset };

function basicShapeErrors(data: unknown): string[] {
  const errors: string[] = [];
  if (typeof data !== "object" || data === null) {
    return ["The research data file is not a JSON object."];
  }
  const d = data as Record<string, unknown>;
  if (typeof d.schemaVersion !== "string") errors.push("Missing 'schemaVersion'.");
  if (typeof d.snapshotDate !== "string") errors.push("Missing 'snapshotDate'.");
  if (!Array.isArray(d.programmes)) errors.push("Missing 'programmes' array.");
  return errors;
}

export async function loadExplorerData(url = "./data/explorer-data.json"): Promise<LoadState> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return { status: "error", message: `Could not load the research data file (HTTP ${res.status}).` };
    }
    const data: unknown = await res.json();
    const shapeErrors = basicShapeErrors(data);
    if (shapeErrors.length) {
      return { status: "error", message: `The research data file is malformed: ${shapeErrors.join(" ")}` };
    }
    const dataset = data as ExplorerDataset;
    if (!isSupportedSchema(dataset.schemaVersion)) {
      return {
        status: "error",
        message:
          `This build of the Explorer supports schema version(s) ${SUPPORTED_SCHEMA_VERSIONS.join(", ")}, ` +
          `but the data file is version '${dataset.schemaVersion}'. Regenerate the data or update the Explorer.`,
      };
    }
    return { status: "ready", data: dataset };
  } catch (err) {
    return {
      status: "error",
      message: err instanceof Error ? `Could not load research data: ${err.message}` : "Could not load research data.",
    };
  }
}
