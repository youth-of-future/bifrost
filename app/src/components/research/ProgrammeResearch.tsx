import { Link } from "react-router-dom";
import { ErrorState } from "../ErrorState";
import { useResearch, FIGURE_LABEL, GRE_LABEL, IDENTITY_NOTICE_LABEL, MOI_LABEL, formatAmount, humanize } from "../../data/research";
import type { AmountFields, BenefitItem, CostItem, FinancialScenario, ProgrammeResearch as PR, RequirementRecord } from "../../types/research";
import type { Programme } from "../../types/explorer";
import { LoadingState } from "../LoadingState";
import { Gap } from "../FactList";
import { CorrectionList, DeadlineEvidenceTable, Provenance, RecordList, ResearchBlock, SourceLinks } from "./ResearchParts";

function Requirement({ r }: { r: RequirementRecord }) {
  const a = r.academic ?? {};
  const e = r.english ?? {};
  const x = r.exams ?? {};
  const refs = Object.entries(r.referees ?? {}).filter(([, v]) => v !== "" && v !== null && v !== undefined);
  return (
    <div className="ap-rreq">
      <dl className="ap-fact__kv">
        {a.summary && (
          <div className="ap-fact__kvrow">
            <dt>Academic entry</dt>
            <dd>{a.summary}</dd>
          </div>
        )}
        {a.subjectGroups?.length ? (
          <div className="ap-fact__kvrow">
            <dt>Subject areas named</dt>
            <dd>{a.subjectGroups.join("; ")}</dd>
          </div>
        ) : null}
        {a.subjectCredits && (
          <div className="ap-fact__kvrow">
            <dt>Subject credits (as stated)</dt>
            <dd>{a.subjectCredits}</dd>
          </div>
        )}
        {e.summary && (
          <div className="ap-fact__kvrow">
            <dt>English</dt>
            <dd>{e.summary}</dd>
          </div>
        )}
        {e.moiRoute && (
          <div className="ap-fact__kvrow">
            <dt>Medium of instruction</dt>
            <dd>{e.moiRoute}</dd>
          </div>
        )}
        {e.egyptMoi && (
          <div className="ap-fact__kvrow">
            <dt>Egyptian MOI certificate</dt>
            <dd>{e.egyptMoi}</dd>
          </div>
        )}
        {e.validity && (
          <div className="ap-fact__kvrow">
            <dt>Test validity</dt>
            <dd>{e.validity}</dd>
          </div>
        )}
        {(x.gre || x.greText) && (
          <div className="ap-fact__kvrow">
            <dt>GRE</dt>
            <dd>
              {x.gre ? GRE_LABEL[x.gre] ?? x.gre : null}
              {x.greText && <span className="ap-muted-line"> · {x.greText}</span>}
            </dd>
          </div>
        )}
        {x.interview && (
          <div className="ap-fact__kvrow">
            <dt>Interview</dt>
            <dd>{x.interview}</dd>
          </div>
        )}
        {x.items?.length ? (
          <div className="ap-fact__kvrow">
            <dt>Exams and selection steps</dt>
            <dd>
              <ul className="ap-fact__items">
                {x.items.map((it, i) => (
                  <li key={i}>
                    {it.exam}
                    {it.status && <span className="ap-muted-line"> · {it.status}</span>}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ) : null}
        {r.documents?.length ? (
          <div className="ap-fact__kvrow">
            <dt>Documents</dt>
            <dd>
              <ul className="ap-fact__items">
                {r.documents.map((d, i) => (
                  <li key={i}>
                    {d.name}
                    {(d.status || d.timing) && <span className="ap-muted-line"> · {[d.status, d.timing].filter(Boolean).join(" · ")}</span>}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ) : null}
        {refs.length > 0 && (
          <div className="ap-fact__kvrow">
            <dt>References</dt>
            <dd>{refs.map(([k, v]) => `${humanize(k)}: ${String(v)}`).join("; ")}</dd>
          </div>
        )}
        {r.procedure?.steps?.length ? (
          <div className="ap-fact__kvrow">
            <dt>Procedure, in the published order</dt>
            <dd>
              <ol className="ap-fact__items ap-steps">
                {r.procedure.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </dd>
          </div>
        ) : null}
      </dl>
      <Provenance verifiedOn={r.verifiedOn} sources={r.sources} />
    </div>
  );
}

/** An amount as DOT-08 published it: exact, a range, parts per period, or wording as stated. Never averaged. */
function money(a: AmountFields, currency?: string) {
  if (a.amountRange) return `${formatAmount(a.amountRange[0], currency)} to ${formatAmount(a.amountRange[1])} (range)`;
  if (a.amountOptions?.length) return `${a.amountOptions.map((n, i) => formatAmount(n, i === 0 ? currency : undefined)).join(", ")} (alternative amounts)`;
  if (a.amountParts?.length) return a.amountParts.map((p) => `${formatAmount(p.amount, currency)}${p.months ? ` for ${p.months} months` : ""}`).join("; ");
  if (a.amountText) return <span>{a.amountText} <span className="ap-muted-line">(as stated)</span></span>;
  if (a.amountKnown === false || a.amount === undefined) return <span className="ap-muted-line">Amount not published</span>;
  return formatAmount(a.amount, currency) ?? <span className="ap-muted-line">Not stated</span>;
}

function CostTable({ costs }: { costs: CostItem[] }) {
  return (
    <div className="ap-table-wrap">
      <table className="ap-table ap-table--compact">
        <caption className="ap-table__caption">
          Cost components in their own currency. Refundable deposits and proof of funds are not costs; nothing is converted or added up here.
        </caption>
        <thead>
          <tr>
            <th scope="col">Component</th>
            <th scope="col" className="num">
              Amount
            </th>
            <th scope="col">Frequency or unit</th>
            <th scope="col">Applies to</th>
            <th scope="col">Evidence</th>
          </tr>
        </thead>
        <tbody>
          {costs.map((c, i) => (
            <tr key={i}>
              <th scope="row">
                {humanize(c.category ?? "cost")}
                {c.refundable && /yes|true|refund/i.test(c.refundable) && <span className="ap-muted-line"> · refundable</span>}
                {c.note && <span className="ap-muted-line"> · {c.note}</span>}
              </th>
              <td className="num">{money(c, c.currency)}</td>
              <td>{[c.frequency, c.unit].filter(Boolean).join(" · ") || "—"}</td>
              <td>{c.applicantCategory ?? "—"}</td>
              <td>
                <span className="ap-muted-line">{[c.status, c.verifiedOn].filter(Boolean).join(" · ")}</span> <SourceLinks urls={c.sources} max={1} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BenefitTable({ items }: { items: BenefitItem[] }) {
  return (
    <div className="ap-table-wrap">
      <table className="ap-table ap-table--compact">
        <caption className="ap-table__caption">Award components as published. A tuition waiver is not income; an award is never assumed to be made.</caption>
        <thead>
          <tr>
            <th scope="col">Scheme</th>
            <th scope="col">Component</th>
            <th scope="col" className="num">
              Amount
            </th>
            <th scope="col">Frequency, duration</th>
            <th scope="col">Evidence</th>
          </tr>
        </thead>
        <tbody>
          {items.map((b, i) => (
            <tr key={i}>
              <th scope="row">
                {b.scholarshipIds?.length ? <Link to={`/scholarships/${b.scholarshipIds[0]}`}>{b.scheme ?? b.scholarshipIds[0]}</Link> : (b.scheme ?? "—")}
              </th>
              <td>
                {humanize(b.category ?? "benefit")}
                {b.recipient && <span className="ap-muted-line"> · paid to {b.recipient}</span>}
              </td>
              <td className="num">{money(b, b.currency)}</td>
              <td>{[b.frequency, b.duration].filter(Boolean).join(" · ") || "—"}</td>
              <td>
                <span className="ap-muted-line">{[b.status, b.verifiedOn].filter(Boolean).join(" · ")}</span> <SourceLinks urls={b.sources} max={1} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Scenario({ s }: { s: FinancialScenario }) {
  const figures = Object.entries(s.figures ?? {});
  return (
    <div className="ap-rscenario">
      <p className="ap-rscenario__head">
        <strong>{s.scheme ? `${s.scheme}` : humanize(s.type ?? "scenario")}</strong>
        <span className="ap-muted-line">
          {" "}
          · {[s.type && humanize(s.type), s.livingProfile && `${s.livingProfile} living costs`, s.programmeMonths && `${s.programmeMonths} months`].filter(Boolean).join(" · ")}
        </span>
      </p>
      {(figures.length > 0 || s.proofOfFunds?.amount !== undefined) && (
        <dl className="ap-fact__kv">
          {figures.map(([k, v]) => (
            <div key={k} className="ap-fact__kvrow">
              <dt>{FIGURE_LABEL[k] ?? humanize(k)}</dt>
              <dd className="num">{formatAmount(v, s.currency)}</dd>
            </div>
          ))}
          {s.proofOfFunds?.amount !== undefined && (
            // own currency: it can differ from the scenario's, and is never converted or added to costs
            <div className="ap-fact__kvrow">
              <dt>{FIGURE_LABEL.proof_of_funds_amount}</dt>
              <dd className="num">
                {s.proofOfFunds.currency ? formatAmount(s.proofOfFunds.amount, s.proofOfFunds.currency) : `${formatAmount(s.proofOfFunds.amount)} (currency not stated)`}
                {s.proofOfFunds.period && <span className="ap-muted-line"> · {s.proofOfFunds.period}</span>}
              </dd>
            </div>
          )}
        </dl>
      )}
      {s.completeness && <p className="ap-callout-line" data-tone="caution">{s.completeness}</p>}
      {s.missingInputs?.length ? (
        <p className="ap-muted-line">
          <strong>Missing inputs (unknown, not zero):</strong> {s.missingInputs.join("; ")}
        </p>
      ) : null}
      {s.notAdditive?.length ? (
        <p className="ap-muted-line">
          <strong>Not added together:</strong> {s.notAdditive.join("; ")}
        </p>
      ) : null}
      {s.assumptions?.length ? (
        <details className="ap-fact__original">
          <summary>Assumptions ({s.assumptions.length})</summary>
          <ul className="ap-fact__items">
            {s.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/** The DOT-06-10 research detail of one programme, loaded on demand. Everything is research evidence with its own
 * source and check date: it is not an eligibility assessment, a recommendation or an application status. */
export function ProgrammeResearch({ programme }: { programme: Programme }) {
  const state = useResearch<PR>(programme.research?.detail);
  if (!programme.research) return <Gap>No further research detail for this programme. This is a research gap, not a negative finding.</Gap>;
  if (state.status === "loading" || state.status === "idle") return <LoadingState />;
  if (state.status === "error") return <ErrorState title="The programme research detail could not be loaded" message={state.message} onRetry={state.retry} />;
  const d = state.data;
  const fin = d.finance ?? {};
  const scenarios = fin.scenarios ?? [];
  return (
    <div className="ap-research">
      {d.identityNotice && (
        <p className="ap-callout-line" data-tone="caution">
          <strong>{IDENTITY_NOTICE_LABEL[d.identityNotice.treatment ?? ""] ?? humanize(d.identityNotice.treatment ?? "identity notice")}.</strong>{" "}
          {d.identityNotice.note}
          {d.identityNotice.ids && d.identityNotice.ids.length > 1 && (
            <>
              {" "}
              Related records:{" "}
              {d.identityNotice.ids
                .filter((i) => i !== programme.id)
                .map((i, n) => (
                  <span key={i}>
                    {n > 0 && ", "}
                    <Link to={`/programmes/${i}`}>{i}</Link>
                  </span>
                ))}
            </>
          )}
        </p>
      )}
      <p className="ap-panel__note">
        Research evidence, each item with its own source and check date. It is not an eligibility decision, a recommendation or an application status.
        Missing information is unknown, never "not required".
      </p>

      {!!(d.requirements?.length || d.dot10Requirements?.length || d.dot10RequirementDetails?.length) && (
        <ResearchBlock title="Admission requirements" count={(d.requirements?.length ?? 0) + (d.dot10Requirements?.length ?? 0) + (d.dot10RequirementDetails?.length ?? 0)} open>
          {d.requirements?.map((r, i) => <Requirement key={r.record ?? i} r={r} />)}
          {d.dot10Requirements?.length ? <RecordList items={d.dot10Requirements as Record<string, unknown>[]} titleKey="name" fields={["text", "limitation"]} /> : null}
          {d.dot10RequirementDetails?.length ? <RecordList items={d.dot10RequirementDetails as Record<string, unknown>[]} titleKey="area" fields={["text", "limitation"]} /> : null}
          <p className="ap-panel__note">Credits stay in their own system and are never converted (for example, Egyptian credit hours are not ECTS).</p>
        </ResearchBlock>
      )}

      {!!(d.englishCompatibility?.length || d.englishTestPolicies?.length) && (
        <ResearchBlock
          title="English tests and medium of instruction"
          count={(d.englishCompatibility?.length ?? 0) + (d.englishTestPolicies?.length ?? 0)}
          note="Accepted is not the same as mandatory, and scores are never converted between tests. An English-medium degree is not an automatic exemption."
        >
          {d.englishCompatibility?.map((g, i) => (
            <div key={i} className="ap-fact">
              <dl className="ap-fact__kv">
                {g.tests?.length ? (
                  <div className="ap-fact__kvrow">
                    <dt>Tests named</dt>
                    <dd>{g.tests.map((t) => [t.test, t.overall].filter(Boolean).join(" ")).join("; ")}</dd>
                  </div>
                ) : null}
                {g.moi && (
                  <div className="ap-fact__kvrow">
                    <dt>Medium of instruction</dt>
                    <dd>
                      {MOI_LABEL[g.moi.key ?? ""] ?? g.moi.label ?? "Not stated"}
                      {g.moi.evidence?.[0] && <span className="ap-muted-line"> · {g.moi.evidence[0]}</span>}
                    </dd>
                  </div>
                )}
                {g.timing?.length ? (
                  <div className="ap-fact__kvrow">
                    <dt>Timing</dt>
                    <dd>{g.timing.join("; ")}</dd>
                  </div>
                ) : null}
                {g.restrictions?.length ? (
                  <div className="ap-fact__kvrow">
                    <dt>Restrictions</dt>
                    <dd>{g.restrictions.join("; ")}</dd>
                  </div>
                ) : null}
                {g.currentIntakeExclusion && (
                  <div className="ap-fact__kvrow">
                    <dt>Current intake</dt>
                    <dd>Excluded for the current intake (see source)</dd>
                  </div>
                )}
              </dl>
              <Provenance verifiedOn={g.verifiedOn} status={g.status} sources={g.sources} extra={g.intake ? <span>{g.intake}</span> : null} />
            </div>
          ))}
          {d.englishTestPolicies?.length ? (
            <RecordList
              items={d.englishTestPolicies as Record<string, unknown>[]}
              titleKey="test"
              fields={["overall", "componentMinimum", "componentScope", "conditions"]}
              labels={{ componentMinimum: "Component minimum", componentScope: "Applies to components" }}
            />
          ) : null}
        </ResearchBlock>
      )}

      {!!(d.curriculum?.components?.length || d.curriculum?.modules?.length) && (
        <ResearchBlock title="Curriculum" count={(d.curriculum?.components?.length ?? 0) + (d.curriculum?.modules?.length ?? 0)}>
          {d.curriculum?.components?.length ? <RecordList items={d.curriculum.components as Record<string, unknown>[]} titleKey="name" fields={["text", "limitation"]} /> : null}
          {d.curriculum?.modules?.length ? (
            <div className="ap-table-wrap">
              <table className="ap-table ap-table--compact">
                <caption className="ap-table__caption">Modules as published, with credits in the programme's own unit. Availability can change by year.</caption>
                <thead>
                  <tr>
                    <th scope="col">Module</th>
                    <th scope="col" className="num">
                      Credits
                    </th>
                    <th scope="col">Cycle</th>
                    <th scope="col">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {d.curriculum.modules.map((m, i) => (
                    <tr key={i}>
                      <th scope="row">
                        {m.name}
                        {m.code && <span className="ap-mono ap-muted-line"> {m.code}</span>}
                      </th>
                      <td className="num">{m.credits !== undefined ? `${m.credits} ${m.unit ?? ""}`.trim() : <span className="ap-muted-line">Not stated</span>}</td>
                      <td>{m.cycle ?? "—"}</td>
                      <td>
                        <SourceLinks urls={m.sources} max={1} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </ResearchBlock>
      )}

      {!!(fin.costs?.length || fin.benefits?.length || scenarios.length) && (
        <ResearchBlock
          title="Costs, award components and financial scenarios"
          count={(fin.costs?.length ?? 0) + (fin.benefits?.length ?? 0) + scenarios.length}
          note="Amounts stay in their own currency; no exchange rate is applied without a documented basis. Scenarios are illustrative research models, not your affordability."
        >
          {fin.costs?.length ? <CostTable costs={fin.costs} /> : null}
          {fin.benefits?.length ? <BenefitTable items={fin.benefits} /> : null}
          {scenarios.length > 0 && (
            <>
              <h3 className="ap-subtitle">Illustrative scenarios ({scenarios.length})</h3>
              {scenarios.slice(0, 6).map((s, i) => (
                <Scenario key={s.id ?? i} s={s} />
              ))}
              {scenarios.length > 6 && <p className="ap-muted-line">{scenarios.length - 6} further scenario variants are in the research record.</p>}
            </>
          )}
        </ResearchBlock>
      )}

      {d.fundingEvidence?.length ? (
        <ResearchBlock title="Funding evidence" count={d.fundingEvidence.length} note="A relationship to a scheme is not an award. Competitive schemes are never treated as secured.">
          <RecordList items={d.fundingEvidence as Record<string, unknown>[]} titleKey="scholarship" fields={["fundingClass", "awardCount", "evidence", "limitation"]} />
        </ResearchBlock>
      ) : null}

      {d.research?.length ? (
        <ResearchBlock
          title="Research and sports environment"
          count={d.research.length}
          note="Research groups, past theses and partnerships are context only. They do not guarantee supervision, a thesis topic, data access, a placement, a job or funding."
        >
          <RecordList items={d.research as Record<string, unknown>[]} titleKey="name" fields={["kindLabel", "text", "access", "limitation"]} labels={{ kindLabel: "Kind of evidence", access: "Access for students" }} />
        </ResearchBlock>
      ) : null}

      {d.deadlineEvidence?.length ? (
        <ResearchBlock title="Deadline observations" count={d.deadlineEvidence.length} note="Confirmed current dates are in the calendar. Uncertain, historical or derived observations stay here as evidence only.">
          <DeadlineEvidenceTable items={d.deadlineEvidence} />
        </ResearchBlock>
      ) : null}

      {d.corrections?.length ? (
        <ResearchBlock title="Corrections and conflicts" count={d.corrections.length} open note="Shown for transparency; each applies only to its stated scope and none is applied automatically.">
          <CorrectionList items={d.corrections} />
        </ResearchBlock>
      ) : null}

      {d.countryLinks?.length ? (
        <ResearchBlock title="Country links" count={d.countryLinks.length}>
          <ul role="list" className="ap-rowlist">
            {d.countryLinks.map((c, i) => (
              <li key={i} className="ap-rowlist__item">
                {c.country ? <Link to={`/countries/${encodeURIComponent(c.country)}?tab=research`}>{c.country}</Link> : c.iso}
                <span className="ap-muted-line">{c.relationship}</span>
                <SourceLinks urls={c.sources} max={1} />
              </li>
            ))}
          </ul>
        </ResearchBlock>
      ) : null}
    </div>
  );
}
