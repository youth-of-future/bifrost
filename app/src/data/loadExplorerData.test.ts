import { describe, expect, it, vi, afterEach } from "vitest";
import { loadExplorerData } from "./loadExplorerData";
import { makeDataset, makeMultiCountryProgramme, makeProgrammeWithScholarships } from "../tests/fixtures";

function mockFetch(body: unknown, ok = true, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok,
      status,
      json: async () => body,
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadExplorerData", () => {
  it("loads all programmes from a well-formed dataset", async () => {
    mockFetch(makeDataset([{ id: "PRG-A" }, { id: "PRG-B" }, { id: "PRG-C" }]));
    const result = await loadExplorerData();
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.data.programmes).toHaveLength(3);
      expect(result.data.programmes.map((p) => p.id)).toEqual(["PRG-A", "PRG-B", "PRG-C"]);
    }
  });

  it("preserves stable programme IDs", async () => {
    mockFetch(makeDataset([{ id: "PRG-STABLE-007" }]));
    const result = await loadExplorerData();
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.data.programmes[0].id).toBe("PRG-STABLE-007");
    }
  });

  it("handles missing/null optional fields without crashing", async () => {
    mockFetch(
      makeDataset([
        {
          id: "PRG-MIN",
          city: null,
          degree: null,
          applicationFee: null,
          applicationFeeCurrency: null,
        },
      ]),
    );
    const result = await loadExplorerData();
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      const p = result.data.programmes[0];
      expect(p.city).toBeNull();
      expect(p.applicationFee).toBeNull();
    }
  });

  it("handles nested scholarship relationships, including embedded awards with a null id", async () => {
    mockFetch(makeDataset([makeProgrammeWithScholarships()]));
    const result = await loadExplorerData();
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      const p = result.data.programmes[0];
      expect(p.scholarships).toHaveLength(2);
      expect(p.scholarships[0].id).toBe("SCH-001");
      expect(p.scholarships[1].id).toBeNull();
      expect(p.scholarships[0].livingAllowanceFrequency).toBe("per month");
    }
  });

  it("handles multi-country programmes with a coordinating/mandatory/optional mobility chain", async () => {
    mockFetch(makeDataset([makeMultiCountryProgramme()]));
    const result = await loadExplorerData();
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      const p = result.data.programmes[0];
      expect(p.countries).toEqual(["Belgium", "Sweden", "Egypt"]);
      expect(p.mobility).toHaveLength(3);
      expect(p.mobility.map((m) => m.role)).toEqual(["coordinating", "mandatory", "optional"]);
    }
  });

  it("distinguishes assessed from not-assessed programmes", async () => {
    mockFetch(
      makeDataset([
        { id: "PRG-DONE", verification: { researchStatus: "assessed", evidenceStatus: "complete", outstandingBlockers: null, supportingClaimIds: [] } },
        { id: "PRG-TODO", verification: { researchStatus: "not-assessed", evidenceStatus: null, outstandingBlockers: null, supportingClaimIds: [] } },
      ]),
    );
    const result = await loadExplorerData();
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.data.programmes[0].verification.researchStatus).toBe("assessed");
      expect(result.data.programmes[1].verification.researchStatus).toBe("not-assessed");
    }
  });

  it("rejects an unsupported schema version with a useful error", async () => {
    mockFetch({ schemaVersion: "99.0", snapshotDate: "2026-11-29", programmes: [] });
    const result = await loadExplorerData();
    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.message).toMatch(/schema version/i);
    }
  });

  it("reports a useful error on a malformed (non-object) payload", async () => {
    mockFetch([1, 2, 3]);
    const result = await loadExplorerData();
    expect(result.status).toBe("error");
  });

  it("reports a useful error on an HTTP failure", async () => {
    mockFetch(null, false, 404);
    const result = await loadExplorerData();
    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.message).toMatch(/404/);
    }
  });

  it("reports a useful error when fetch itself throws (e.g. missing file)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const result = await loadExplorerData();
    expect(result.status).toBe("error");
  });
});
