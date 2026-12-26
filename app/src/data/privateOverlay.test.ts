import { describe, expect, it } from "vitest";
import { readPrivateOverlayFile } from "./privateOverlay";
import { makePrivateOverlay } from "../tests/fixtures";

function jsonFile(body: unknown, name = "overlay.json"): File {
  return new File([JSON.stringify(body)], name, { type: "application/json" });
}

describe("readPrivateOverlayFile", () => {
  it("loads a valid overlay and indexes programmes by stable id", async () => {
    const result = await readPrivateOverlayFile(jsonFile(makePrivateOverlay()));
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.byProgrammeId.has("PRG-TEST")).toBe(true);
      expect(result.byProgrammeId.get("PRG-TEST")?.recommendation).toBe("Strong match");
    }
  });

  it("joins scholarship assessments by stable scholarship id", async () => {
    const result = await readPrivateOverlayFile(jsonFile(makePrivateOverlay()));
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      const prg = result.byProgrammeId.get("PRG-TEST");
      expect(prg?.scholarships[0].id).toBe("SCH-001");
      expect(prg?.scholarships[0].compatibility).toBe("compatible");
    }
  });

  it("rejects a file that is not valid JSON", async () => {
    const file = new File(["not json {{{"], "bad.json", { type: "application/json" });
    const result = await readPrivateOverlayFile(file);
    expect(result.status).toBe("error");
  });

  it("rejects an overlay missing schemaVersion", async () => {
    const result = await readPrivateOverlayFile(jsonFile({ programmes: [] }));
    expect(result.status).toBe("error");
    if (result.status === "error") expect(result.message).toMatch(/schemaVersion/);
  });

  it("rejects an overlay with an unsupported schema version", async () => {
    const result = await readPrivateOverlayFile(jsonFile({ schemaVersion: "77.0", programmes: [] }));
    expect(result.status).toBe("error");
    if (result.status === "error") expect(result.message).toMatch(/Unsupported schemaVersion/);
  });

  it("rejects an overlay whose programmes entries lack a stable id", async () => {
    const result = await readPrivateOverlayFile(
      jsonFile({ schemaVersion: "1.0", programmes: [{ destination: "Nowhere" }] }),
    );
    expect(result.status).toBe("error");
    if (result.status === "error") expect(result.message).toMatch(/missing a valid 'id'/);
  });

  it("rejects a non-object payload", async () => {
    const result = await readPrivateOverlayFile(jsonFile([1, 2, 3]));
    expect(result.status).toBe("error");
  });
});
