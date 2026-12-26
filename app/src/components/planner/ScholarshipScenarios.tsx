import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Plus, Trash } from "lucide-react";
import type { ExplorerDataset, FundingComponent, Programme } from "../../types/explorer";
import { AWARD_STATUS_LABEL, BASIS_LABEL, computeScenario, emptyScenario } from "../../planner/affordability";
import type { Amount, AwardStatus, Basis, ScenarioInput, ScenarioLine } from "../../planner/affordability";
import { formatMoney, isDecimal, parseDecimalInput, scaleDecimal } from "../../planner/money";
import { Button, IconButton } from "../Button";
import { FormGrid, SelectField, TextField } from "../ui/Form";
import { StatusIndicator } from "../ui/StatusIndicator";

const MAX = 4;
const BASES = (Object.keys(BASIS_LABEL) as Basis[]).map((b) => ({ value: b, label: BASIS_LABEL[b] }));
const STATUSES = (Object.keys(AWARD_STATUS_LABEL) as AwardStatus[]).map((s) => ({ value: s, label: AWARD_STATUS_LABEL[s] }));

const money = (amount: string | null, currency: string) => (amount === null ? null : isDecimal(amount) ? formatMoney({ amount, currency }) : amount);

function AmountField({ label, value, onChange, hint, unit }: { label: string; value: Amount; onChange: (a: Amount) => void; hint?: string; unit?: string }) {
  return (
    <div className="ap-amount">
      <TextField
        label={unit ? `${label} (${unit})` : label}
        value={value.value}
        inputMode="decimal"
        hint={hint}
        onChange={(v) => {
          const parsed = v === null ? null : (parseDecimalInput(v) ?? v);
          onChange({ value: parsed, basis: parsed === null ? "unknown" : value.basis === "unknown" ? "assumption" : value.basis });
        }}
      />
      <SelectField label={`${label}: basis`} value={value.basis} options={BASES} onChange={(b) => onChange({ value: b === "unknown" ? null : value.value, basis: b as Basis })} />
    </div>
  );
}

function prefill(base: ScenarioInput, p: Programme): ScenarioInput {
  const c = p.costs;
  const s: ScenarioInput = { ...emptyScenario(p.name, c?.currency ?? base.currency), awardStatus: base.awardStatus, sources: [] };
  if (c?.tuitionYear !== null && c?.tuitionYear !== undefined) {
    s.tuition = { value: c.tuitionYear.toFixed(2), basis: "verified" };
    s.tuitionPer = "year";
    if (c.tuitionClaim) s.sources.push(c.tuitionClaim);
  }
  if (c?.livingCostYear !== null && c?.livingCostYear !== undefined) {
    s.livingMonthly = { value: scaleDecimal(c.livingCostYear.toFixed(2), 1, 12), basis: "estimate" };
    if (c.livingCostClaim) s.sources.push(c.livingCostClaim);
  }
  if (c?.applicationFee !== null && c?.applicationFee !== undefined) {
    s.applicationFees = { value: c.applicationFee.toFixed(2), basis: "verified" };
    if (c.applicationFeeClaim) s.sources.push(c.applicationFeeClaim);
  }
  if (p.duration?.months && Number.isInteger(p.duration.months)) s.studyMonths = { value: String(p.duration.months), basis: p.duration.verified ? "verified" : "estimate" };
  return s;
}

/** Award wording as the catalogue states it, to transcribe by hand - amounts are never parsed out of text. */
function StatedAwards({ items }: { items: FundingComponent[] }) {
  if (!items.length) return <p className="ap-muted-line">No structured award breakdown is captured for this programme or its linked schemes.</p>;
  return (
    <ul role="list" className="ap-bullets ap-stated">
      {items.map((c) => (
        <li key={c.id}>
          <strong>{c.award}</strong>: tuition {c.tuition ?? "not captured"}; living support {c.livingAllowance ?? "not captured"}
          {c.travel ? `; travel ${c.travel}` : ""}
          {c.notCovered ? `; not covered: ${c.notCovered}` : ""} <span className="ap-mono ap-muted-line">({c.claimIds.join(", ") || "no claim id"})</span>
        </li>
      ))}
    </ul>
  );
}

function Lines({ lines, currency }: { lines: ScenarioLine[]; currency: string }) {
  return (
    <>
      {lines.map((l) => (
        <tr key={l.label}>
          <th scope="row">
            {l.label}
            {l.note && <span className="ap-table__sub">{l.note}</span>}
          </th>
          <td className="num">{money(l.amount, currency) ?? <span className="ap-unknown">Unknown</span>}</td>
          <td>
            <span className="ap-basis" data-basis={l.basis}>
              {BASIS_LABEL[l.basis]}
            </span>
          </td>
        </tr>
      ))}
    </>
  );
}

function ScenarioCard({
  s,
  onChange,
  onRemove,
  onDuplicate,
  programmes,
  data,
}: {
  s: ScenarioInput;
  onChange: (s: ScenarioInput) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  programmes: Programme[];
  data: ExplorerDataset;
}) {
  const [source, setSource] = useState<string | null>(null);
  const r = computeScenario(s);
  const set = <K extends keyof ScenarioInput>(k: K, v: ScenarioInput[K]) => onChange({ ...s, [k]: v });
  const prog = programmes.find((p) => p.id === source) ?? null;
  const stated = useMemo(() => {
    if (!prog) return [];
    const schemeIds = new Set((data.fundingLinks ?? []).filter((l) => l.programmeId === prog.id).map((l) => l.scholarshipId));
    return [...(prog.fundingComponents ?? []), ...(data.scholarships ?? []).filter((x) => schemeIds.has(x.id)).flatMap((x) => x.benefits ?? [])];
  }, [prog, data]);
  const potential = s.awardStatus === "potential";

  return (
    <article className="ap-panel ap-scenario" aria-label={`Scenario: ${s.label || "untitled"}`}>
      <div className="ap-scenario__head">
        <h3 className="ap-panel__title">{s.label || "Untitled scenario"}</h3>
        <div className="ap-inline-actions">
          <IconButton label={`Duplicate scenario ${s.label}`} size="sm" icon={<Copy size={16} />} onClick={onDuplicate} />
          <IconButton label={`Remove scenario ${s.label}`} size="sm" icon={<Trash size={16} />} onClick={onRemove} />
        </div>
      </div>
      <FormGrid>
        <TextField label="Scenario name" value={s.label} onChange={(v) => set("label", v ?? "")} />
        <TextField label="Currency" value={s.currency} onChange={(v) => set("currency", (v ?? "").toUpperCase())} hint="One currency per scenario; nothing is converted." />
        <SelectField label="Funding status" value={s.awardStatus} options={STATUSES} onChange={(v) => set("awardStatus", v as AwardStatus)} />
        <SelectField
          label="Prefill from a shortlisted programme"
          value={source}
          allowEmpty="Choose a programme"
          options={programmes.map((p) => ({ value: p.id, label: p.name }))}
          onChange={(id) => {
            setSource(id || null);
            const p = programmes.find((x) => x.id === id);
            if (p) onChange(prefill(s, p));
          }}
          hint="Copies verified catalogue figures where captured; everything else stays unknown."
        />
      </FormGrid>
      {prog && (
        <div className="ap-subpanel">
          <p className="ap-subpanel__title">Award terms as the catalogue states them (enter amounts yourself)</p>
          <StatedAwards items={stated} />
        </div>
      )}

      <fieldset className="ap-fieldset">
        <legend>Costs</legend>
        <div className="ap-amount-grid">
          <AmountField label="Tuition" value={s.tuition} onChange={(a) => set("tuition", a)} unit={s.currency} />
          <SelectField
            label="Tuition is per"
            value={s.tuitionPer}
            options={[
              { value: "year", label: "Year" },
              { value: "semester", label: "Semester" },
              { value: "total", label: "Whole programme" },
            ]}
            onChange={(v) => set("tuitionPer", v as ScenarioInput["tuitionPer"])}
          />
          <AmountField label="Study duration" value={s.studyMonths} onChange={(a) => set("studyMonths", a)} unit="months" />
          <AmountField label="Living costs per month" value={s.livingMonthly} onChange={(a) => set("livingMonthly", a)} unit={s.currency} />
          <AmountField label="Application fees" value={s.applicationFees} onChange={(a) => set("applicationFees", a)} unit={s.currency} />
          <AmountField label="Other one-time costs" value={s.extras} onChange={(a) => set("extras", a)} unit={s.currency} hint="Visa, insurance, travel, deposits." />
        </div>
      </fieldset>

      {s.awardStatus !== "self-funded" && (
        <fieldset className="ap-fieldset">
          <legend>Scholarship</legend>
          <div className="ap-amount-grid">
            <SelectField
              label="Tuition waiver"
              value={s.waiverKind}
              options={[
                { value: "none", label: "No waiver" },
                { value: "percent", label: "Percentage of tuition" },
                { value: "amount", label: "Fixed amount" },
              ]}
              onChange={(v) => set("waiverKind", v as ScenarioInput["waiverKind"])}
            />
            {s.waiverKind !== "none" && <AmountField label="Waiver" value={s.waiver} onChange={(a) => set("waiver", a)} unit={s.waiverKind === "percent" ? "%" : s.currency} />}
            <AmountField label="Stipend per month" value={s.stipendMonthly} onChange={(a) => set("stipendMonthly", a)} unit={s.currency} />
            <AmountField label="Stipend duration" value={s.stipendMonths} onChange={(a) => set("stipendMonths", a)} unit="months" hint="Can differ from the study duration." />
            <AmountField label="One-time award components" value={s.oneTimeAward} onChange={(a) => set("oneTimeAward", a)} unit={s.currency} hint="Travel or installation grants." />
          </div>
        </fieldset>
      )}

      {r.errors.length > 0 ? (
        <ul role="list" className="ap-errors" aria-live="polite">
          {r.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : (
        <div className="ap-scenario__result" aria-live="polite">
          <div className="ap-table-wrap">
            <table className="ap-table ap-table--compact">
              <caption className="ap-table__caption">Scenario breakdown in {s.currency}</caption>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                  <th scope="col">Basis</th>
                </tr>
              </thead>
              <tbody>
                <Lines lines={r.costs} currency={s.currency} />
                <tr className="ap-table__total">
                  <th scope="row">Total costs</th>
                  <td className="num">{money(r.costTotal, s.currency) ?? <span className="ap-unknown">Incomplete</span>}</td>
                  <td />
                </tr>
                {r.funding.length > 0 && <Lines lines={r.funding} currency={s.currency} />}
                {r.funding.length > 0 && (
                  <tr className="ap-table__total">
                    <th scope="row">{potential ? "Potential funding (not awarded)" : "Funding"}</th>
                    <td className="num">{money(r.fundingTotal, s.currency) ?? <span className="ap-unknown">Incomplete</span>}</td>
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="ap-gapline" data-state={r.gap === null ? "incomplete" : "complete"}>
            {r.gap !== null ? (
              <p>
                <strong>{r.gap.startsWith("-") ? "Listed funding exceeds listed costs by " : "Remaining gap: "}</strong>
                <span className="num">{money(r.gap.replace(/^-/, ""), s.currency)}</span>
                {potential && <span> if the potential award is made</span>}
              </p>
            ) : (
              <p>
                <strong>Remaining gap cannot be calculated:</strong> {r.unknowns.join(", ")} {r.unknowns.length === 1 ? "is" : "are"} unknown. Over the known
                items only, the difference is <span className="num">{money(r.knownGap, s.currency)}</span> (incomplete, not a gap).
              </p>
            )}
            {potential && r.withoutAward && (
              <p>
                Without the award (self-funded): <span className="num">{money(r.withoutAward, s.currency)}</span>.
              </p>
            )}
            {potential && (
              <StatusIndicator tone="caution" variant="inline">
                Potential scholarship: not awarded
              </StatusIndicator>
            )}
            {r.assumptions.length > 0 && <p className="ap-muted-line">Includes your assumptions or estimates: {r.assumptions.join(", ")}.</p>}
            {s.sources.length > 0 && <p className="ap-muted-line ap-mono">Catalogue sources: {s.sources.join(", ")}</p>}
          </div>
        </div>
      )}
    </article>
  );
}

/** Scholarship affordability scenarios: what-if comparisons in the visitor's own browser. They are not saved, never
 * change the catalogue, and keep each scenario in one currency. */
export function ScholarshipScenarios({ data, shortlistIds }: { data: ExplorerDataset; shortlistIds: string[] }) {
  const programmes = useMemo(() => data.programmes.filter((p) => shortlistIds.includes(p.id)), [data, shortlistIds]);
  const [scenarios, setScenarios] = useState<ScenarioInput[]>(() => [emptyScenario("Scenario 1")]);
  const results = scenarios.map(computeScenario);

  return (
    <div className="ap-profile__stack">
      <section className="ap-panel">
        <h2 className="ap-panel__title">Scholarship affordability scenarios</h2>
        <p className="ap-panel__subtitle">
          Work out the remaining gap under different funding assumptions. Scenarios stay on this page only (they are not saved and never change the
          catalogue). Each value is labelled as verified, your assumption, an estimate or unknown, and unknown is never counted as zero.
        </p>
        {programmes.length === 0 && (
          <p className="ap-muted-line">
            Shortlist programmes to prefill their verified cost figures. <Link to="/programmes">Explore programmes</Link>
          </p>
        )}
        <Button size="sm" icon={<Plus size={16} />} disabled={scenarios.length >= MAX} onClick={() => setScenarios((xs) => [...xs, emptyScenario(`Scenario ${xs.length + 1}`)])}>
          Add scenario{scenarios.length >= MAX ? ` (up to ${MAX})` : ""}
        </Button>
      </section>
      <div className="ap-scenarios">
        {scenarios.map((s, i) => (
          <ScenarioCard
            key={i}
            s={s}
            programmes={programmes}
            data={data}
            onChange={(n) => setScenarios((xs) => xs.map((x, j) => (j === i ? n : x)))}
            onRemove={() => setScenarios((xs) => (xs.length === 1 ? [emptyScenario("Scenario 1")] : xs.filter((_, j) => j !== i)))}
            onDuplicate={() => setScenarios((xs) => (xs.length >= MAX ? xs : [...xs.slice(0, i + 1), { ...s, label: `${s.label} (copy)` }, ...xs.slice(i + 1)]))}
          />
        ))}
      </div>
      {scenarios.length > 1 && (
        <section className="ap-panel">
          <h2 className="ap-panel__title">Scenarios side by side</h2>
          <div className="ap-table-wrap">
            <table className="ap-table ap-table--compact">
              <caption className="ap-table__caption">Each scenario in its own currency. Scenarios in different currencies are not compared or converted.</caption>
              <thead>
                <tr>
                  <th scope="col">Scenario</th>
                  <th scope="col">Funding status</th>
                  <th scope="col" className="num">
                    Total costs
                  </th>
                  <th scope="col" className="num">
                    Funding
                  </th>
                  <th scope="col" className="num">
                    Remaining gap
                  </th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s, i) => {
                  const r = results[i];
                  return (
                    <tr key={i}>
                      <th scope="row">{s.label || "Untitled"}</th>
                      <td>{AWARD_STATUS_LABEL[s.awardStatus]}</td>
                      <td className="num">{r.errors.length ? "Check inputs" : (money(r.costTotal, s.currency) ?? <span className="ap-unknown">Incomplete</span>)}</td>
                      <td className="num">{r.errors.length ? <span className="ap-unknown">Not calculated</span> : r.funding.length ? (money(r.fundingTotal, s.currency) ?? <span className="ap-unknown">Incomplete</span>) : "None"}</td>
                      <td className="num">{r.errors.length ? <span className="ap-unknown">Not calculated</span> : (money(r.gap, s.currency) ?? <span className="ap-unknown">Cannot calculate</span>)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
