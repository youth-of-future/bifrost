import type { ReactNode } from "react";
import type { FundingComponent } from "../types/explorer";
import { LIVING_SUPPORT_LABEL } from "../data/insights";

type Tone = "stated" | "none" | "unknown";

function Row({ label, tone, children }: { label: string; tone: Tone; children: ReactNode }) {
  return (
    <div className="ap-fincard" data-tone={tone}>
      <dt className="ap-fincard__label">{label}</dt>
      <dd className="ap-fincard__value">{children}</dd>
    </div>
  );
}

/** Structured award components (schema 1.3) as a "what it covers" list: one row per element, each value exactly as
 * the source states it. "Not captured" (unknown) is kept visually distinct from "none" stated by the source, and a
 * living allowance is never presented as covering all living costs. Conditions stay visible under the rows. */
export function FundingComponents({ items }: { items: FundingComponent[] }) {
  return (
    <ul role="list" className="ap-components">
      {items.map((c) => (
        <li key={c.id} className="ap-award">
          <p className="ap-award__title">{c.award}</p>
          <dl className="ap-fincards">
            <Row label="Tuition" tone={c.tuition ? "stated" : "unknown"}>
              {c.tuition ?? "Not captured"}
            </Row>
            <Row label="Living support or stipend" tone={c.livingSupport === "none" ? "none" : c.livingAllowance ? "stated" : "unknown"}>
              {c.livingAllowance ?? LIVING_SUPPORT_LABEL[c.livingSupport]}
              {c.livingAllowance && c.livingSupport !== "none" && <span className="ap-fincard__note">{LIVING_SUPPORT_LABEL[c.livingSupport]}</span>}
            </Row>
            <Row label="Travel" tone={c.travel ? "stated" : "unknown"}>
              {c.travel ?? "Not captured"}
            </Row>
            <Row label="Insurance" tone={c.insurance ? "stated" : "unknown"}>
              {c.insurance ?? "Not captured"}
            </Row>
            {c.accommodation && (
              <Row label="Accommodation" tone="stated">
                {c.accommodation}
              </Row>
            )}
            <Row label="Not covered (remaining costs)" tone={c.notCovered ? "stated" : "unknown"}>
              {c.notCovered ?? "Not captured: remaining costs unknown"}
            </Row>
          </dl>
          {c.conditions && (
            <p className="ap-fincard__conditions">
              <strong>Conditions:</strong> {c.conditions}
            </p>
          )}
          <details className="ap-quiet">
            <summary>Source records</summary>
            <p className="ap-mono">{c.claimIds.join(", ") || "not recorded"}</p>
          </details>
        </li>
      ))}
    </ul>
  );
}
