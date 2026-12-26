import { Link } from "react-router-dom";
import { ErrorState } from "../ErrorState";
import { useResearch, humanize } from "../../data/research";
import type { ScholarshipResearch as SR } from "../../types/research";
import { LoadingState } from "../LoadingState";
import { Gap } from "../FactList";
import { CorrectionList, DeadlineEvidenceTable, RecordList, ResearchBlock } from "./ResearchParts";

const SCHEME_FIELDS = ["fundingClasses", "eligibility", "availability", "tuitionPayableAnnual", "stipendMonthly", "stipendTotal", "fundedMonths", "paymentTiming", "renewal", "returnService", "stacking", "unresolved"];
const SCHEME_LABELS: Record<string, string> = {
  fundingClasses: "Funding class",
  tuitionPayableAnnual: "Tuition still payable per year",
  stipendMonthly: "Stipend per month",
  stipendTotal: "Stipend in total",
  fundedMonths: "Funded months",
  paymentTiming: "Payment timing",
  returnService: "Return or service obligation",
  stacking: "Combining with other awards",
  unresolved: "Unresolved",
};

/** DOT-08 scheme detail: coverage partitions, conditions and obligations kept separate. An award is never assumed. */
export function ScholarshipResearch({ path }: { path?: string }) {
  const state = useResearch<SR>(path);
  if (!path) return <Gap>No further research detail for this scheme. This is a research gap, not a negative finding.</Gap>;
  if (state.status === "loading" || state.status === "idle") return <LoadingState />;
  if (state.status === "error") return <ErrorState title="The scheme research detail could not be loaded" message={state.message} onRetry={state.retry} />;
  const d = state.data;
  return (
    <div className="ap-research">
      <p className="ap-panel__note">
        Research evidence with its own sources and check dates. Amounts stay in their own currency; a zero is a stated zero and a blank is unknown. A
        waiver is not income and proof of funds is not an expense.
      </p>
      {d.schemes?.length ? (
        <ResearchBlock title="Scheme terms" count={d.schemes.length} open>
          {d.schemes.map((sc, i) => (
            <div key={String(sc.schemeKey ?? i)}>
              <RecordList items={[{ ...sc, title: (sc.names ?? []).join(" / ") || "Scheme", conditions: undefined }]} titleKey="title" fields={SCHEME_FIELDS} labels={SCHEME_LABELS} />
              {sc.programmeIds?.length ? (
                <p className="ap-muted-line">
                  Programmes named in this research:{" "}
                  {sc.programmeIds.map((pid, n) => (
                    <span key={pid}>
                      {n > 0 && ", "}
                      <Link to={`/programmes/${pid}`}>{pid}</Link>
                    </span>
                  ))}
                </p>
              ) : null}
              {sc.conditions?.length ? (
                <details className="ap-fact__original" open>
                  <summary>Conditions ({sc.conditions.length})</summary>
                  <RecordList
                    items={sc.conditions.map((c) => ({ ...c, category: humanize(c.category ?? "condition") }))}
                    titleKey="category"
                    fields={["text", "intake", "mandatory", "resolution"]}
                    labels={{ mandatory: "Binding?", resolution: "Status" }}
                  />
                </details>
              ) : null}
            </div>
          ))}
        </ResearchBlock>
      ) : null}
      {d.programmeRelationships?.length ? (
        <ResearchBlock title="Programme relationships" count={d.programmeRelationships.length} note="A relationship to a programme is not an award and does not mean you qualify.">
          <RecordList items={d.programmeRelationships as Record<string, unknown>[]} titleKey="scholarship" fields={["fundingClass", "awardCount", "evidence", "limitation"]} />
        </ResearchBlock>
      ) : null}
      {d.deadlineEvidence?.length ? (
        <ResearchBlock title="Deadline observations" count={d.deadlineEvidence.length}>
          <DeadlineEvidenceTable items={d.deadlineEvidence} />
        </ResearchBlock>
      ) : null}
      {d.corrections?.length ? (
        <ResearchBlock title="Corrections and conflicts" count={d.corrections.length} open>
          <CorrectionList items={d.corrections} />
        </ResearchBlock>
      ) : null}
    </div>
  );
}
