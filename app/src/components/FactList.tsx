import type { ReactNode } from "react";
import { SearchSlash } from "lucide-react";
import type { Fact } from "../types/explorer";
import { EvidencePopover } from "./ui/EvidencePopover";
import { StatusIndicator } from "./ui/StatusIndicator";
import { attributeLabel } from "../data/attributes";
import { ClaimBody } from "./ClaimBody";

/** Source statements exactly as captured, each with its own evidence. Historical and conflicting statements
 * are labelled, never hidden or merged. Long statements are laid out along their own boundaries (ClaimBody);
 * research-batch identifiers sit with the provenance. `exclude` drops statements shown elsewhere on the page. */
export function FactList({
  facts,
  context,
  max,
  exclude,
  foldAfter,
}: {
  facts: Fact[];
  context: string;
  max?: number;
  exclude?: (string | null | undefined)[];
  /** AP-09.1D: show this many statements and keep the rest in a disclosure that says how many it holds. A statement
   * that conflicts with another source is never folded away. */
  foldAfter?: number;
}) {
  const kept = exclude?.length ? facts.filter((f) => !exclude.includes(f.claimId)) : facts;
  const shown = max ? kept.slice(0, max) : kept;
  // one or two extra statements are simply shown; folding only pays off for longer lists
  if (foldAfter !== undefined && shown.length > foldAfter + 2) {
    const head = shown.filter((f, i) => i < foldAfter || f.conflicting);
    const rest = shown.filter((f, i) => !(i < foldAfter || f.conflicting));
    return (
      <>
        <FactItems facts={head} context={context} />
        {rest.length > 0 && (
          <details className="ap-expand ap-facts__more">
            <summary>
              Show {rest.length} more statement{rest.length === 1 ? "" : "s"} (all {shown.length})
            </summary>
            <FactItems facts={rest} context={context} />
          </details>
        )}
      </>
    );
  }
  return <FactItems facts={shown} context={context} />;
}

function FactItems({ facts, context }: { facts: Fact[]; context: string }) {
  return (
    <ul className="ap-facts" role="list">
      {facts.map((f) => (
        <li key={`${f.claimId}-${f.attribute}`} className="ap-fact">
          <div className="ap-fact__head">
            <span className="ap-fact__attr">{attributeLabel(f.attribute)}</span>
            {f.appliesTo && <span className="ap-fact__scope">{f.appliesTo}</span>}
            {f.previousCycle && <StatusIndicator tone="neutral">Previous cycle</StatusIndicator>}
            {f.conflicting && <StatusIndicator tone="problem">Conflicts with another source</StatusIndicator>}
          </div>
          <ClaimBody text={f.text} attribute={f.attribute} textBasis={f.textBasis} />
          <div className="ap-fact__meta">
            {f.amount && (
              <span className="num">
                {f.currency ? `${f.currency} ` : ""}
                {f.amount}
                {f.unit ? ` ${f.unit}` : ""}
              </span>
            )}
            {f.intake && <span>{f.intake}</span>}
            <EvidencePopover evidenceClass={f.class} sourceUrls={f.sourceUrl ? [f.sourceUrl] : []} verifiedOn={f.verifiedOn} claimIds={[f.claimId]} context={`${context}: ${attributeLabel(f.attribute)}`} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A visible research gap: nothing is inferred to fill it. */
export function Gap({ children }: { children?: ReactNode }) {
  return (
    <p className="ap-gap">
      <SearchSlash size={16} aria-hidden="true" />
      <span>{children ?? "Not captured in the catalogue yet. This is a research gap; nothing is assumed in its place."}</span>
    </p>
  );
}
