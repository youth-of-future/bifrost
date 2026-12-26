import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Trash } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { usePlannerActions } from "../planner/usePlannerActions";
import { PlannerGate } from "../components/planner/PlannerGate";
import { ActionNotice } from "../components/planner/ActionNotice";
import { ExpenseList } from "../components/planner/ExpenseList";
import { Button, IconButton } from "../components/Button";
import { FormGrid, TextField } from "../components/ui/Form";
import { newExchangeRate } from "../planner/records";
import { addDecimals, formatMoney, multiplyDecimal, parseDecimalInput, totalsByCurrency } from "../planner/money";
import { formatIsoDate } from "../data/dates";
import { useQueryState } from "../hooks/useQueryState";
import { Tabs } from "../components/ui/Tabs";
import type { TabSpec } from "../components/ui/Tabs";
import { ScholarshipScenarios } from "../components/planner/ScholarshipScenarios";

type FinTab = "expenses" | "scenarios";
const FIN_TABS: TabSpec<FinTab>[] = [
  { value: "expenses", label: "Expenses and rates" },
  { value: "scenarios", label: "Scholarship scenarios" },
];

const CURRENCY_RE = /^[A-Z]{3}$/;

/** Personal costs per currency. Currencies are only combined when you enter a rate yourself, and every converted
 * figure names the rate and date used. Catalogue cost scenarios stay in their own currency. */
export function Finances() {
  const state = useExplorerData();
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();
  const [rate, setRate] = useState({ from: null as string | null, to: null as string | null, rate: null as string | null, date: null as string | null });
  const [target, setTarget] = useState<string | null>(null);
  const qs = useQueryState();
  const tab: FinTab = qs.text("tab") === "scenarios" ? "scenarios" : "expenses";

  const scenarios = useMemo(() => {
    if (!index || state.status !== "ready") return [];
    const ids = new Set(index.data.shortlist.filter((s) => s.kind === "programme").map((s) => s.opportunityId));
    return state.data.programmes
      .filter((p) => ids.has(p.id) && p.costs)
      .map((p) => {
        const c = p.costs!;
        const parts = [c.tuitionYear, c.mandatoryFeesYear, c.livingCostYear];
        const missing = [c.tuitionYear === null && "tuition", c.mandatoryFeesYear === null && "mandatory fees", c.livingCostYear === null && "living costs"].filter(Boolean) as string[];
        // a one-year total only when every part is captured; a partial sum would read as the full cost
        const complete = parts.every((x) => x !== null) && !!c.currency;
        return { p, c, yearTotal: complete ? addDecimals(parts.map((n) => n!.toFixed(2))) : null, missing };
      });
  }, [index, state]);

  if (!index) return <PlannerGate>{null}</PlannerGate>;
  const totals = (st: string) => totalsByCurrency(index.data.expenses.filter((e) => e.status === st).map((e) => e.money));
  const currencies = [...new Set(index.data.expenses.map((e) => e.money.currency))].sort();
  const t = target?.toUpperCase() ?? null;
  const rateFor = (from: string) => index.data.exchangeRates.filter((r) => r.from === from && r.to === t).sort((a, b) => (b.rateDate ?? "").localeCompare(a.rateDate ?? ""))[0] ?? null;
  const rateValue = rate.rate ? parseDecimalInput(rate.rate) : null;
  const rateValid = !!rate.from && CURRENCY_RE.test(rate.from.toUpperCase()) && !!rate.to && CURRENCY_RE.test(rate.to.toUpperCase()) && !!rateValue;

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">Finances</h1>
        <p className="ap-page__lede">Costs in their own currencies. Totals are per currency unless you add an exchange rate yourself.</p>
      </div>
      <details className="ap-terms">
        <summary>What the money terms mean</summary>
        <dl className="ap-terms__grid">
          <div>
            <dt>Expenses</dt>
            <dd>Money you pay out: tuition, fees, living costs, travel, insurance.</dd>
          </div>
          <div>
            <dt>Proof of funds</dt>
            <dd>Money a visa or university may ask you to show you hold. It is evidence of means, not a cost, and the amount is set by each authority.</dd>
          </div>
          <div>
            <dt>Tuition waiver</dt>
            <dd>A reduction of the tuition you are charged. It is not cash, and it does not pay living costs.</dd>
          </div>
          <div>
            <dt>Stipend or benefits</dt>
            <dd>Money or support paid to you, such as a monthly allowance or a travel grant, only as the scheme states it.</dd>
          </div>
        </dl>
        <p className="ap-terms__note">A scheme’s coverage says what it can pay for; it does not mean you will receive it.</p>
      </details>
      <PlannerGate>
        <Tabs label="Finances" tabs={FIN_TABS} value={tab} onChange={(v) => qs.update({ tab: v === "expenses" ? null : v })}>
        {tab === "scenarios" && state.status === "ready" && (
          <ScholarshipScenarios data={state.data} shortlistIds={index.data.shortlist.filter((x) => x.kind === "programme").map((x) => x.opportunityId)} />
        )}
        {tab === "expenses" && (
        <div className="ap-profile__stack">
        <ActionNotice status={status} />
        <section className="ap-panel ap-band">
          <dl className="ap-band__stats">
            {(["paid", "planned"] as const).map((st) => (
              <div key={st} className="ap-stat">
                <dt className="ap-stat__label">{st === "paid" ? "Paid so far" : "Planned"}</dt>
                <dd className="ap-stat__value ap-stat__value--list">
                  {totals(st).length ? totals(st).map((x) => <span key={x.currency} className="num">{formatMoney({ amount: x.amount, currency: x.currency })}</span>) : <span className="ap-ws-unknown">None recorded</span>}
                </dd>
                <dd className="ap-stat__context">{st === "paid" ? "actual payments recorded" : "estimates and planned payments"}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="ap-panel">
          <h2 className="ap-panel__title">All expenses</h2>
          <ExpenseList filter={() => true} emptyText="No expenses recorded. Add application fees, test fees, translations and other costs." />
        </section>

        <section className="ap-panel">
          <h2 className="ap-panel__title">Your exchange rates</h2>
          <p className="ap-panel__subtitle">Optional. The planner never fetches rates. Each rate you enter is kept with its date.</p>
          {index.data.exchangeRates.length > 0 && (
            <ul role="list" className="ap-rowlist">
              {index.data.exchangeRates.map((r) => (
                <li key={r.id} className="ap-rowlist__item">
                  <span className="num">
                    1 {r.from} = {r.rate} {r.to}
                  </span>
                  <span className="ap-muted-line">{r.rateDate ? formatIsoDate(r.rateDate) : "date not recorded"}</span>
                  <IconButton label={`Delete rate ${r.from} to ${r.to}`} size="sm" icon={<Trash size={16} />} onClick={() => void remove("exchangeRates", r.id, "Rate deleted.")} />
                </li>
              ))}
            </ul>
          )}
          <form
            className="ap-subpanel ap-addform"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!rateValid) return;
              if (await save("exchangeRates", newExchangeRate({ from: rate.from!.toUpperCase(), to: rate.to!.toUpperCase(), rate: rateValue!, rateDate: rate.date }), "Rate saved."))
                setRate({ from: null, to: null, rate: null, date: null });
            }}
          >
            <FormGrid>
              <TextField label="From currency" value={rate.from} onChange={(v) => setRate((x) => ({ ...x, from: v }))} placeholder="GBP" />
              <TextField label="To currency" value={rate.to} onChange={(v) => setRate((x) => ({ ...x, to: v }))} placeholder="EGP" />
              <TextField label="Rate (1 from = ? to)" value={rate.rate} inputMode="decimal" onChange={(v) => setRate((x) => ({ ...x, rate: v }))} />
              <TextField label="Rate date" type="date" value={rate.date} onChange={(v) => setRate((x) => ({ ...x, date: v }))} />
            </FormGrid>
            <Button type="submit" size="sm" variant="primary" disabled={!rateValid}>
              Save rate
            </Button>
          </form>
          {currencies.length > 0 && (
            <div className="ap-convert">
              <TextField label="Show planned and paid costs in" value={target} onChange={setTarget} placeholder="currency code" />
              {t && CURRENCY_RE.test(t) && (
                <ul role="list" className="ap-bullets">
                  {currencies.map((c) => {
                    const sum = addDecimals(index.data.expenses.filter((e) => e.money.currency === c && e.status !== "refunded" && e.status !== "waived").map((e) => e.money.amount));
                    if (c === t) return <li key={c} className="num">{formatMoney({ amount: sum, currency: c })} (already in {t})</li>;
                    const r = rateFor(c);
                    return (
                      <li key={c} className="num">
                        {formatMoney({ amount: sum, currency: c })}
                        {r ? ` ≈ ${formatMoney({ amount: multiplyDecimal(sum, r.rate), currency: t })} using your rate ${r.rate}${r.rateDate ? ` of ${formatIsoDate(r.rateDate)}` : ""}` : ` (no ${c} to ${t} rate entered, not converted)`}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className="ap-panel">
          <h2 className="ap-panel__title">Self-funded cost scenarios for your shortlist</h2>
          <p className="ap-panel__subtitle">From the catalogue’s source-backed cost inputs, per programme and in its own currency. A part the catalogue does not have is shown as not captured, never as zero, and no total is given until every part is known.</p>
          {scenarios.length === 0 ? (
            <p className="ap-muted-line">
              None of your shortlisted programmes has a captured cost scenario. <Link to="/programmes">Explore programmes</Link>
            </p>
          ) : (
            <div className="ap-table-wrap">
              <table className="ap-table ap-table--compact ap-fin-scenarios">
                <caption className="visually-hidden">Cost scenarios</caption>
                <thead>
                  <tr>
                    <th scope="col">Programme</th>
                    <th scope="col" className="num">Tuition, one year</th>
                    <th scope="col" className="num">Mandatory fees, one year</th>
                    <th scope="col" className="num">Living costs, one year</th>
                    <th scope="col" className="num">One-year total</th>
                  </tr>
                </thead>
                <tbody>
                  {scenarios.map(({ p, c, yearTotal, missing }) => {
                    const cell = (v: number | null) =>
                      v === null ? <span className="ap-cell-unknown">Not captured</span> : c.currency ? formatMoney({ amount: v.toFixed(2), currency: c.currency }) : `${v.toLocaleString("en-GB")} (currency not stated)`;
                    return (
                      <tr key={p.id}>
                        <th scope="row">
                          <Link to={`/programmes/${p.id}?tab=fees`}>{p.name}</Link>
                        </th>
                        <td className="num">{cell(c.tuitionYear)}</td>
                        <td className="num">{cell(c.mandatoryFeesYear)}</td>
                        <td className="num">{cell(c.livingCostYear)}</td>
                        <td className="num">
                          {yearTotal && c.currency ? (
                            <strong>{formatMoney({ amount: yearTotal, currency: c.currency })}</strong>
                          ) : (
                            <span className="ap-ws-unknown">{missing.length ? `No total: ${missing.join(", ")} not captured` : "No total: currency not stated"}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        </div>
        )}
        </Tabs>
      </PlannerGate>
    </div>
  );
}
