import { useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useQueryState } from "../hooks/useQueryState";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { ResearchDepth } from "../components/ResearchDepth";
import { Button } from "../components/Button";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { COVERAGE_LABEL, isoToday, nameSortKey } from "../data/catalogue";
import { CheckboxField } from "../components/ui/Form";
import type { CoverageKey } from "../data/catalogue";
import { formatIsoDate } from "../data/dates";
import { buildDeadlineIndex } from "../data/deadlineSort";
import { SPORTS_FOCUS_LABEL, SPORTS_RELEVANCE_LABEL } from "../data/sports";
import { DOMAIN_LABEL, GRE_LABEL, IDENTITY_NOTICE_LABEL, MOI_LABEL } from "../data/research";
import {
  ADVANCED_FACETS,
  DISCIPLINE_LABEL,
  ENGLISH_TIMING_LABEL,
  LIVING_SUPPORT_LABEL,
  completenessSummary,
  programmeCompleteness,
  programmeRoutes,
  tuitionFacts,
} from "../data/insights";
import type { Programme } from "../types/explorer";

const MAX_COMPARE = 4;
const R_KIND_LABEL = ADVANCED_FACETS.find((f) => f.key === "rkind")?.labels ?? {};

/** Unknown is shown differently from a negative finding: a dashed "Not captured" marker, never a blank or "no". */
const unknown = <span className="ap-cell-unknown">Not captured</span>;
/** Catalogue values that themselves say the answer is unknown ("Unknown", "Not stated") keep their wording but get the
 * same dashed marker, so they never read like "none" or 0. */
const STATED_UNKNOWN = /^(unknown|not stated)$/i;
const renderValue = (v: ReactNode | null): ReactNode =>
  v === null ? unknown : typeof v === "string" && STATED_UNKNOWN.test(v.trim()) ? <span className="ap-cell-unknown">{v}</span> : v;

interface Row {
  label: string;
  /** null = not captured (unknown). */
  cell: (p: Programme) => ReactNode | null;
  /** Comparison key for "show only differences" when the cell is not plain text. */
  key?: (p: Programme) => string;
}

/** Side-by-side view of 2 to 4 programmes. Values stay in their own currency and units; nothing is converted,
 * totalled across currencies, scored or ranked. Selection lives in the URL (?ids=PRG-...), which holds only
 * public catalogue ids. */
export function Compare() {
  const state = useExplorerData();
  const qs = useQueryState();
  const index = usePlannerIndex();
  const today = isoToday();
  const [adding, setAdding] = useState("");
  const diffOnly = qs.flag("diff");
  // AP-09.1: below the tablet breakpoint the comparison is stacked per attribute instead of a wide table
  const stacked = useMediaQuery("(max-width: 767px)");
  const uid = useId();

  const urlIds = qs.list("ids").flatMap((v) => v.split(",")).filter(Boolean);
  const flagged = index ? index.data.shortlist.filter((s) => s.compare && s.kind === "programme").map((s) => s.opportunityId) : [];
  const ids = [...new Set(urlIds.length ? urlIds : flagged)].slice(0, MAX_COMPARE);

  const programmes = useMemo(() => (state.status === "ready" ? state.data.programmes : []), [state]);
  const byId = useMemo(() => new Map(programmes.map((p) => [p.id, p])), [programmes]);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;

  const selected = ids.map((id) => byId.get(id)).filter((p): p is Programme => !!p);
  const missing = ids.filter((id) => !byId.has(id));
  const setIds = (next: string[]) => qs.update({ ids: next.length ? next.join(",") : null });
  const candidates = (index ? index.data.shortlist.filter((s) => s.kind === "programme").map((s) => byId.get(s.opportunityId)).filter((p): p is Programme => !!p) : [])
    .filter((p) => !ids.includes(p.id))
    .sort((a, b) => nameSortKey(a.name).localeCompare(nameSortKey(b.name)));

  const deadlineIndex = buildDeadlineIndex(state.data, today);
  const money = (currency: string | null, amount: number | string, unit?: string | null) =>
    `${currency ?? "currency not stated"} ${typeof amount === "number" ? amount.toLocaleString("en-GB") : amount}${unit ? ` ${unit}` : ""}`;

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: "Identity",
      rows: [
        { label: "Institution", cell: (p) => p.institution },
        { label: "Country", cell: (p) => (p.countries.length > 1 ? `Multi-country: ${p.countries.join(", ")}` : p.countries.join(", ")) || null },
        { label: "Degree", cell: (p) => p.degree },
        { label: "Duration", cell: (p) => p.duration?.text ?? null },
        { label: "Intake", cell: (p) => p.intake },
        { label: "Discipline track", cell: (p) => (p.discipline ? DISCIPLINE_LABEL[p.discipline] : null) },
      ],
    },
    {
      title: "Academic",
      rows: [
        { label: "Academic prerequisites", cell: (p) => p.academic.prerequisitesSummary ?? (p.facts?.academic?.length ? `${p.facts.academic.length} source statement(s); see the profile` : null) },
        { label: "GRE", cell: (p) => p.academic.greRequired },
      ],
    },
    {
      title: "English",
      rows: [
        {
          label: "English tests accepted",
          cell: (p) => (p.english?.tests.length ? p.english.tests.map((t) => `${t.exam}${t.overall ? ` ${t.overall}` : ""}`).join("; ") : null),
        },
        {
          label: "English alternatives and exemptions",
          cell: (p) => {
            const a = p.english?.alternatives ?? [];
            if (!p.english?.tests.length && !a.length) return null;
            if (!a.length) return "No alternative route captured";
            const kinds = [...new Set(a.map((x) => (x.type === "medium-of-instruction" ? "Medium of instruction (conditions)" : x.type === "interview" ? "Interview" : "Conditional exemption")))];
            return kinds.join("; ");
          },
        },
        { label: "English evidence timing", cell: (p) => (p.english?.timing ? ENGLISH_TIMING_LABEL[p.english.timing] : null) },
      ],
    },
    {
      title: "Fees and costs (each in its own currency)",
      rows: [
        {
          label: "Tuition",
          cell: (p) => {
            const f = tuitionFacts(p).filter((x) => !x.previousCycle && x.amount);
            if (f.length) return f.slice(0, 2).map((x) => `${money(x.currency, x.amount!, x.unit)}${x.appliesTo ? ` (${x.appliesTo})` : ""}`).join("; ");
            if (p.costs?.tuitionYear !== null && p.costs?.tuitionYear !== undefined) return `${money(p.costs.currency, p.costs.tuitionYear)} per year`;
            return null;
          },
        },
        {
          label: "Living costs",
          cell: (p) => (p.costs?.livingCostYear !== null && p.costs?.livingCostYear !== undefined ? `${money(p.costs.currency, p.costs.livingCostYear)} per year${p.costs.livingCostBasis ? ` (${p.costs.livingCostBasis})` : ""}` : null),
        },
        { label: "Application fee", cell: (p) => (p.applicationFee === 0 ? "No application fee (stated)" : p.applicationFee !== null ? money(p.applicationFeeCurrency, p.applicationFee) : null) },
      ],
    },
    {
      title: "Funding",
      rows: [
        {
          label: "Linked funding coverage",
          cell: (p) => {
            const { links } = programmeRoutes(state.data, p);
            if (!links.length) return "No linked route recorded";
            const kinds = [...new Set(links.map((l) => COVERAGE_LABEL[l.coverage as CoverageKey] ?? COVERAGE_LABEL.unknown))];
            return `${links.length} route${links.length === 1 ? "" : "s"}: ${kinds.join(", ")}`;
          },
        },
        {
          label: "Award living support and duration",
          cell: (p) => {
            const c = p.fundingComponents ?? [];
            return c.length ? c.map((x) => `${x.award}: ${x.livingAllowance ?? LIVING_SUPPORT_LABEL[x.livingSupport]}`).join("; ") : null;
          },
        },
        {
          label: "Remaining costs not covered",
          cell: (p) => {
            const c = (p.fundingComponents ?? []).filter((x) => x.notCovered);
            return c.length ? c.map((x) => `${x.award}: ${x.notCovered}`).join("; ") : null;
          },
        },
        {
          label: "Return or service obligations (linked schemes)",
          cell: (p) => {
            const { schemes } = programmeRoutes(state.data, p);
            if (!schemes.length) return null;
            const withObl = schemes.filter((x) => x.obligations.length);
            return withObl.length ? `${withObl.length} of ${schemes.length} linked scheme(s) state obligations: ${withObl.map((x) => x.name).join("; ")}` : `None captured for ${schemes.length} linked scheme(s) (not proof of none)`;
          },
        },
      ],
    },
    {
      title: "Deadlines and documents",
      rows: [
        {
          label: "Next application deadline",
          cell: (p) => {
            const d = deadlineIndex.programmeApplication.get(p.id);
            return d ? <><time dateTime={d.event.localDate}>{formatIsoDate(d.event.localDate)}</time> ({d.label})</> : null;
          },
          key: (p) => {
            const d = deadlineIndex.programmeApplication.get(p.id);
            return d ? `${d.event.localDate} ${d.label}` : "\u0000unknown";
          },
        },
        {
          label: "Next scholarship deadline",
          cell: (p) => {
            const d = deadlineIndex.programmeFunding.get(p.id);
            return d ? <><time dateTime={d.event.localDate}>{formatIsoDate(d.event.localDate)}</time> ({d.label})</> : null;
          },
          key: (p) => {
            const d = deadlineIndex.programmeFunding.get(p.id);
            return d ? `${d.event.localDate} ${d.label}` : "\u0000unknown";
          },
        },
        {
          label: "Required documents",
          cell: (p) => {
            const r = p.documentRequirements.filter((d) => d.status === "Required").map((d) => d.type);
            return r.length ? r.join(", ") : p.documentRequirements.length ? "None marked required" : null;
          },
        },
      ],
    },
    {
      title: "Research relevance and coverage",
      rows: [
        { label: "Sports relevance", cell: (p) => (p.sports ? SPORTS_RELEVANCE_LABEL[p.sports.relevance] : null) },
        { label: "Sports focus", cell: (p) => (p.sports?.subcategories.length ? p.sports.subcategories.map((c) => SPORTS_FOCUS_LABEL[c] ?? c).join(", ") : null) },
        { label: "Research depth", cell: (p) => <ResearchDepth status={p.verification.researchStatus} />, key: (p) => p.verification.researchStatus },
        {
          label: "Information captured",
          cell: (p) => {
            const c = completenessSummary(programmeCompleteness(p));
            return `${c.captured} of ${c.total} areas`;
          },
        },
      ],
    },
    {
      // AP-09: the small research summary only; the full evidence stays on each profile's Research detail tab
      title: "Research evidence",
      rows: [
        { label: "Research detail available", cell: (p) => (p.research?.domains?.length ? p.research.domains.map((d) => DOMAIN_LABEL[d] ?? d).join(", ") : null) },
        { label: "English tests named in research", cell: (p) => (p.research?.englishTests?.length ? p.research.englishTests.join(", ") : null) },
        { label: "Medium of instruction (Egyptian degree)", cell: (p) => (p.research?.moi ? MOI_LABEL[p.research.moi] ?? p.research.moi : null) },
        { label: "GRE (research evidence)", cell: (p) => (p.research?.gre ? GRE_LABEL[p.research.gre] ?? p.research.gre : null) },
        { label: "Research and sports evidence", cell: (p) => (p.research?.researchKinds?.length ? p.research.researchKinds.map((k) => R_KIND_LABEL[k] ?? k).join(", ") : null) },
        { label: "Record identity", cell: (p) => (p.research ? (p.research.identityNotice ? IDENTITY_NOTICE_LABEL[p.research.identityNotice] ?? p.research.identityNotice : "No identity issue recorded") : null) },
      ],
    },
  ];
  const keyOf = (r: Row, p: Programme) => {
    if (r.key) return r.key(p);
    const v = r.cell(p);
    return typeof v === "string" ? v : v === null ? "\u0000unknown" : JSON.stringify(v);
  };
  const differs = (r: Row) => new Set(selected.map((p) => keyOf(r, p))).size > 1;
  const visible = sections.map((sec) => ({ ...sec, rows: diffOnly ? sec.rows.filter(differs) : sec.rows })).filter((sec) => sec.rows.length);

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">Compare programmes</h1>
        <p className="ap-page__lede">Up to {MAX_COMPARE} programmes side by side, as captured. Nothing is scored, ranked or converted between currencies.</p>
      </div>

      <div className="ap-compare-picker">
        {candidates.length > 0 && ids.length < MAX_COMPARE && (
          <label className="ap-select-wrap">
            <span className="ap-select-wrap__label">Add from shortlist</span>
            <select className="ap-select" value={adding} onChange={(e) => setAdding(e.target.value)}>
              <option value="">Choose a programme</option>
              {candidates.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.institution})
                </option>
              ))}
            </select>
          </label>
        )}
        {adding && (
          <Button size="sm" icon={<Plus size={16} />} onClick={() => { setIds([...ids, adding]); setAdding(""); }}>
            Add
          </Button>
        )}
        <Link to="/programmes" className="ap-linkbtn">Find programmes to compare</Link>
      </div>

      {missing.length > 0 && (
        <p className="ap-callout-line" data-tone="caution">
          Not in the current catalogue: {missing.join(", ")}. These ids may have been removed in a catalogue update.
        </p>
      )}

      {selected.length < 2 ? (
        <EmptyState
          title={selected.length === 1 ? "Add at least one more programme" : "Nothing to compare yet"}
          message="Choose 2 to 4 programmes: tick “Compare” on your shortlist, add one above, or use Compare on a programme profile."
        />
      ) : (
        <>
          <div className="ap-compare-tools ap-cmp-tools">
            <CheckboxField label="Show only rows that differ" checked={diffOnly} onChange={(v) => qs.update({ diff: v })} />
            <p className="ap-muted-line">
              <span className="ap-cell-unknown">Not captured</span> means the catalogue has no value yet. It is not a “no”.
              {!stacked && " Bold row labels mark rows where the programmes differ."}
            </p>
          </div>
          {stacked ? (
            /* Narrow screens: one block per attribute with every programme's value underneath, so values that are
               compared sit together vertically and nothing hides behind a sideways scroll. */
            <section className="ap-cmp-stack" aria-label="Programme comparison">
              <ol className="ap-cmp-stack__programmes" aria-label="Programmes being compared">
                {selected.map((p, i) => (
                  <li key={p.id} className="ap-cmp-stack__programme">
                    <span className="ap-cmp-key ap-tabular" aria-hidden="true">{i + 1}</span>
                    <span className="ap-cmp-stack__programme-text">
                      <Link to={`/programmes/${p.id}`} className="ap-cmp__name" title={p.name}>{p.name}</Link>
                      <span className="ap-cmp__inst" title={p.institution}>{p.institution}</span>
                    </span>
                    <button type="button" className="ap-iconlink" aria-label={`Remove ${p.name} from comparison`} onClick={() => setIds(ids.filter((x) => x !== p.id))}>
                      <X size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
              {visible.length === 0 ? (
                <p className="ap-cmp-stack__empty">All compared rows are identical.</p>
              ) : (
                visible.map((sec, si) => (
                  <section key={sec.title} className="ap-cmp-stack__section" aria-labelledby={`${uid}-s${si}`}>
                    <h2 id={`${uid}-s${si}`} className="ap-cmp-stack__title">{sec.title}</h2>
                    <dl className="ap-cmp-stack__rows">
                      {sec.rows.map((r) => {
                        const same = !differs(r);
                        return (
                          <div key={r.label} className="ap-cmp-stack__row" data-differs={same ? undefined : "true"}>
                            <dt className="ap-cmp-stack__label">{r.label}</dt>
                            {same ? (
                              <dd className="ap-cmp-stack__value">
                                <span className="ap-cmp-key" data-all="true" aria-hidden="true">All</span>
                                <span className="ap-cmp-stack__who">Same for all {selected.length} programmes<span className="visually-hidden">: </span></span>
                                <span className="ap-cmp-stack__val">{renderValue(r.cell(selected[0]))}</span>
                              </dd>
                            ) : (
                              selected.map((p, i) => (
                                <dd key={p.id} className="ap-cmp-stack__value">
                                  <span className="ap-cmp-key ap-tabular" aria-hidden="true">{i + 1}</span>
                                  <span className="ap-cmp-stack__who">{p.name}<span className="visually-hidden">: </span></span>
                                  <span className="ap-cmp-stack__val">{renderValue(r.cell(p))}</span>
                                </dd>
                              ))
                            )}
                          </div>
                        );
                      })}
                    </dl>
                  </section>
                ))
              )}
            </section>
          ) : (
            <div className="ap-table-wrap ap-cmp" data-count={selected.length} tabIndex={0} role="region" aria-label="Programme comparison, scrollable">
              <table className="ap-table ap-cmp__table">
                <caption className="visually-hidden">Programme comparison</caption>
                <colgroup>
                  <col className="ap-cmp__labelcol" />
                  {selected.map((p) => <col key={p.id} />)}
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="ap-cmp__corner">
                      Attribute
                    </th>
                    {selected.map((p) => (
                      <th key={p.id} scope="col" className="ap-cmp__colhead">
                        <span className="ap-cmp__head">
                          {/* long names are clamped to three lines; the full name stays in the DOM and in the tooltip */}
                          <Link to={`/programmes/${p.id}`} className="ap-cmp__name" title={p.name}>{p.name}</Link>
                          <button type="button" className="ap-iconlink" aria-label={`Remove ${p.name} from comparison`} onClick={() => setIds(ids.filter((x) => x !== p.id))}>
                            <X size={16} aria-hidden="true" />
                          </button>
                          <span className="ap-table__sub ap-cmp__inst" title={p.institution}>{p.institution}</span>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                {visible.length === 0 ? (
                  <tbody>
                    <tr>
                      <td colSpan={selected.length + 1}>All compared rows are identical.</td>
                    </tr>
                  </tbody>
                ) : (
                  visible.map((sec) => (
                    <tbody key={sec.title} className="ap-cmp__group">
                      <tr className="ap-cmp__section">
                        <th scope="rowgroup" colSpan={selected.length + 1}>
                          <span className="ap-cmp__section-label">{sec.title}</span>
                        </th>
                      </tr>
                      {sec.rows.map((r) => (
                        <tr key={r.label} data-differs={differs(r) ? "true" : undefined}>
                          <th scope="row">{r.label}</th>
                          {selected.map((p) => (
                            <td key={p.id}>{renderValue(r.cell(p))}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  ))
                )}
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
