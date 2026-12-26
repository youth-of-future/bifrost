import { useState } from "react";
import type { ReactNode } from "react";
import { useResearch, LEGAL_STATUS_LABEL, formatAmount, humanize } from "../../data/research";
import { ErrorState } from "../ErrorState";
import type { CountryResearch as CR } from "../../types/research";
import type { ResearchCountrySummary } from "../../types/explorer";
import { LoadingState } from "../LoadingState";
import { Gap } from "../FactList";
import { CorrectionList, Provenance, RecordList } from "./ResearchParts";

type Rec = Record<string, unknown>;

/** Sections of a DOT-09 country profile: (key, title, title field, field order, caution note). Route types, legal
 * status and observation kinds stay separate; a vacancy is one advertisement, never a national count. */
const SECTIONS: { key: string; title: string; titleKey?: string; fields?: string[]; note?: string; labels?: Record<string, string> }[] = [
  {
    key: "routes",
    title: "Immigration routes",
    titleKey: "name",
    fields: ["category", "applicantCategory", "eligibility", "requirements", "financial", "duration", "workRights", "renewal", "transition", "sponsorship", "effective"],
    note: "A route existing in law is not a guarantee. Study, graduate, work, settlement and citizenship routes are separate; eligibility depends on the individual case and the rules in force when you apply.",
    labels: { applicantCategory: "Applies to", financial: "Financial requirement", workRights: "Work rights", transition: "Next step" },
  },
  { key: "transitions", title: "Moving between routes", titleKey: "from", fields: ["to", "conditions", "timing", "counting"], labels: { counting: "Counts towards residence" } },
  {
    key: "residenceCounting",
    title: "Residence counting",
    titleKey: "residence",
    fields: ["target", "treatment", "conditions", "effective"],
    note: "Whether time on one permit counts towards settlement is shown as the source states it; nothing is assumed where it is not established.",
  },
  { key: "policyChanges", title: "Policy changes", titleKey: "area", fields: ["old", "new", "effective", "transitional", "limitations"], labels: { old: "Before", new: "After", transitional: "Transitional rules" } },
  { key: "supplemental", title: "Further country evidence", titleKey: "dimension", fields: ["value", "limitations"] },
  { key: "dimensions", title: "Comparison dimensions", titleKey: "dimension", fields: ["value", "limitations"], note: "Descriptive dimensions for side-by-side reading; countries are never scored or ranked." },
  {
    key: "employers",
    title: "Employer and sports-technology ecosystem",
    titleKey: "name",
    fields: ["category", "activity", "city", "recruitment", "language", "sponsorship", "observations"],
    note: "Organisations active in the field. Being listed says nothing about vacancies, sponsorship or hiring of international graduates.",
  },
  { key: "market", title: "Employment market observations", titleKey: "role", fields: ["observation", "city", "sector", "seniority", "language", "sponsorship", "date", "limitations"] },
  {
    key: "vacancies",
    title: "Representative vacancies",
    titleKey: "role",
    fields: ["organisation", "city", "sector", "seniority", "observation", "language", "sponsorship", "date", "scope", "limitations"],
    note: "Single advertisements seen on the check date. A vacancy is not a national count and may already be closed; sponsorship is never implied.",
  },
  {
    key: "compensation",
    title: "Pay observations",
    titleKey: "role",
    fields: ["city", "seniority", "low", "median", "high", "currency", "unit", "basis", "date", "limitations"],
    note: "Published pay figures with their basis and date, in their own currency. Not an offer and not your expected salary.",
  },
  {
    key: "employmentScenarios",
    title: "Illustrative employment finances",
    titleKey: "role",
    fields: ["city", "grossAnnual", "netAnnual", "currency", "taxAssumptions", "livingMonthly", "disposableMonthly", "thresholdComparison", "calculationCheck", "assumptionStatus", "limitations"],
    note: "Illustrative public models, not your income. Gross is not net, and tax depends on the individual case.",
    labels: { grossAnnual: "Gross per year", netAnnual: "Net per year (illustrative)", livingMonthly: "Living costs per month", disposableMonthly: "Left per month (illustrative)" },
  },
  {
    key: "residenceScenarios",
    title: "Illustrative residence pathways",
    titleKey: "type",
    fields: ["stages", "conditions", "timeline", "timelineStatus", "allStagesMapped", "limitations"],
    note: "A sequence of routes for orientation, not an entitlement. Each step has its own conditions and the law can change.",
  },
];

const RECORDS_VISIBLE = 5;
/** A long section shows its first records and folds the rest behind a count; one or two extra records are just shown. */
const recordsVisible = (n: number) => (n > RECORDS_VISIBLE + 2 ? RECORDS_VISIBLE : n);

/** D-132: the same collapsible section as ResearchBlock (closed by default, with its count), but the records are only
 * rendered once it is first opened. A country profile holds hundreds of research records, and rendering them all
 * inside closed sections made the page about 3,000 elements heavier. The caution note shows with the records. */
function LazyBlock({ title, count, note, children, defaultOpen = false }: { title: string; count: number; note?: ReactNode; children: () => ReactNode; defaultOpen?: boolean }) {
  const [opened, setOpened] = useState(defaultOpen);
  return (
    <details className="ap-rblock" open={defaultOpen || undefined} onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary className="ap-rblock__summary">
        <span className="ap-rblock__title">{title}</span>
        <span className="ap-rblock__count ap-tabular">{count}</span>
      </summary>
      {opened && (
        <div className="ap-rblock__body">
          {note && <p className="ap-panel__note">{note}</p>}
          {children()}
        </div>
      )}
    </details>
  );
}

export function CountryResearch({ summary }: { summary: ResearchCountrySummary }) {
  const state = useResearch<CR>(summary.detail);
  if (state.status === "loading" || state.status === "idle") return <LoadingState />;
  if (state.status === "error") return <ErrorState title="The country research could not be loaded" message={state.message} onRetry={state.retry} />;
  const c = state.data;
  const legal = Object.entries(c.legalStatusCounts ?? {});
  const list = (k: string) => (Array.isArray(c[k]) ? (c[k] as Rec[]) : []);
  return (
    <div className="ap-research">
      <dl className="ap-kv">
        {c.summary && (
          <div className="ap-kv__row">
            <dt>Research summary</dt>
            <dd>{c.summary}</dd>
          </div>
        )}
        {c.jurisdiction && (
          <div className="ap-kv__row">
            <dt>Jurisdiction</dt>
            <dd>{c.jurisdiction}</dd>
          </div>
        )}
        {c.identityNotes && (
          <div className="ap-kv__row">
            <dt>Notes on recognition and rules</dt>
            <dd>{c.identityNotes}</dd>
          </div>
        )}
        {c.currency && (
          <div className="ap-kv__row">
            <dt>Currency</dt>
            <dd>{c.currency}</dd>
          </div>
        )}
        {legal.length > 0 && (
          <div className="ap-kv__row">
            <dt>Legal status of rules recorded</dt>
            <dd>
              <ul role="list" className="ap-rlegal">
                {legal.map(([k, n]) => (
                  <li key={k}>
                    {LEGAL_STATUS_LABEL[k] ?? humanize(k)}: <span className="ap-tabular">{n}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>
      {c.limitations?.length ? <p className="ap-panel__note">Limitations: {c.limitations.join("; ")}</p> : null}
      <Provenance verifiedOn={c.verifiedOn} />
      {SECTIONS.map((s) => {
        const items = list(s.key);
        if (!items.length) return null;
        const shown = s.key === "compensation" ? items.map((x) => ({ ...x, low: fmt(x.low, x.currency), median: fmt(x.median, x.currency), high: fmt(x.high, x.currency), currency: undefined })) : items;
        return (
          <LazyBlock key={s.key} title={s.title} count={items.length} note={s.note}>
            {() => (
              <>
                <RecordList items={shown.slice(0, recordsVisible(shown.length))} titleKey={s.titleKey} fields={s.fields} labels={s.labels} />
                {shown.length > recordsVisible(shown.length) && (
                  <details className="ap-expand ap-rblock__more">
                    <summary>
                      Show {shown.length - RECORDS_VISIBLE} more records (all {shown.length})
                    </summary>
                    <RecordList items={shown.slice(RECORDS_VISIBLE)} titleKey={s.titleKey} fields={s.fields} labels={s.labels} />
                  </details>
                )}
              </>
            )}
          </LazyBlock>
        );
      })}
      {list("corrections").length > 0 && (
        <LazyBlock title="Corrections" count={list("corrections").length} defaultOpen note="Earlier and newer evidence side by side; history is kept and nothing is applied automatically.">
          {() => <CorrectionList items={list("corrections")} />}
        </LazyBlock>
      )}
    </div>
  );
}

function fmt(v: unknown, currency: unknown) {
  return typeof v === "number" ? formatAmount(v, typeof currency === "string" ? currency : undefined) : v;
}

export function NoCountryResearch({ name }: { name: string }) {
  return <Gap>No immigration or work research for {name}. This is a research gap; nothing is assumed in its place.</Gap>;
}
