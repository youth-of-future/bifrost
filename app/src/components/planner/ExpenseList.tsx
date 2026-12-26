import { useState } from "react";
import { Trash } from "lucide-react";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { newExpense } from "../../planner/records";
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES } from "../../planner/types";
import type { Expense } from "../../planner/types";
import { formatMoney, parseDecimalInput, totalsByCurrency } from "../../planner/money";
import { formatIsoDate } from "../../data/dates";
import { choices } from "../ui/choices";
import { FormGrid, SelectField, TextField } from "../ui/Form";
import { StatusIndicator } from "../ui/StatusIndicator";
import { Button, IconButton } from "../Button";
import { ActionNotice } from "./ActionNotice";

const BASIS = [
  { value: "estimate", label: "Estimate" },
  { value: "actual", label: "Actual" },
];
const CURRENCY_RE = /^[A-Z]{3}$/;
const EXPENSE_STATUS_LABEL: Record<Expense["status"], string> = { planned: "Planned", paid: "Paid", waived: "Waived", refunded: "Refunded" };

/** Expenses matching `filter`, with totals per currency (never combined across currencies). */
export function ExpenseList({ filter, defaults = {}, emptyText }: { filter: (e: Expense) => boolean; defaults?: Partial<Expense>; emptyText: string }) {
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();
  const [d, setD] = useState({ label: null as string | null, amount: null as string | null, currency: null as string | null, category: "other", status: "planned", basis: "estimate", date: null as string | null });
  if (!index) return null;
  const items = index.data.expenses.filter(filter).sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const amount = d.amount ? parseDecimalInput(d.amount) : null;
  const currency = d.currency?.trim().toUpperCase() ?? null;
  const amountError = d.amount && !amount ? "Enter a number such as 85 or 85.00" : null;
  const currencyError = currency && !CURRENCY_RE.test(currency) ? "Use a three-letter code such as GBP" : null;
  const valid = !!d.label && !!amount && !!currency && !currencyError;
  const byStatus = (st: string) => totalsByCurrency(items.filter((e) => e.status === st).map((e) => e.money));

  async function add() {
    if (!valid) return;
    const e = newExpense({
      ...defaults,
      label: d.label!,
      money: { amount: amount!, currency: currency! },
      category: d.category as Expense["category"],
      status: d.status as Expense["status"],
      basis: d.basis as Expense["basis"],
      date: d.date,
    });
    if (await save("expenses", e, "Expense added.")) setD((x) => ({ ...x, label: null, amount: null, date: null }));
  }

  return (
    <div className="ap-expenses">
      {items.length === 0 ? (
        <p className="ap-muted-line">{emptyText}</p>
      ) : (
        <>
          <div className="ap-table-wrap">
            <table className="ap-table ap-table--compact">
              <caption className="visually-hidden">Expenses</caption>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="num">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col">Date</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id}>
                    <th scope="row">
                      {e.label}
                      <span className="ap-table__sub">{e.category.replace(/-/g, " ")}</span>
                    </th>
                    <td className="num">{formatMoney(e.money)}</td>
                    <td>
                      <StatusIndicator tone={e.status === "paid" ? "ok" : "neutral"} variant="inline">
                        {EXPENSE_STATUS_LABEL[e.status]} · {e.basis}
                      </StatusIndicator>
                    </td>
                    <td className="num">{e.date ? formatIsoDate(e.date) : <span className="ap-ws-unknown">No date</span>}</td>
                    <td>
                      <IconButton label={`Delete expense ${e.label}`} size="sm" icon={<Trash size={16} />} onClick={() => window.confirm(`Delete “${e.label}”?`) && void remove("expenses", e.id, "Expense deleted.")} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="ap-totals">
            {(["paid", "planned"] as const).map((st) =>
              byStatus(st).length ? (
                <div key={st} className="ap-totals__row">
                  <dt>{st === "paid" ? "Paid" : "Planned"}</dt>
                  <dd className="num">{byStatus(st).map((t) => formatMoney({ amount: t.amount, currency: t.currency })).join(" · ")}</dd>
                </div>
              ) : null,
            )}
          </dl>
        </>
      )}
      <form
        className="ap-subpanel ap-addform"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <FormGrid>
          <TextField label="Expense" value={d.label} onChange={(v) => setD((x) => ({ ...x, label: v }))} required />
          <TextField label="Amount" value={d.amount} inputMode="decimal" onChange={(v) => setD((x) => ({ ...x, amount: v }))} error={amountError} required />
          <TextField label="Currency" value={d.currency} onChange={(v) => setD((x) => ({ ...x, currency: v }))} placeholder="GBP" error={currencyError} required />
          <SelectField label="Category" value={d.category} options={choices(EXPENSE_CATEGORIES)} onChange={(v) => setD((x) => ({ ...x, category: v }))} />
          <SelectField label="Status" value={d.status} options={choices(EXPENSE_STATUSES)} onChange={(v) => setD((x) => ({ ...x, status: v }))} />
          <SelectField label="Basis" value={d.basis} options={BASIS} onChange={(v) => setD((x) => ({ ...x, basis: v }))} />
          <TextField label="Date" type="date" value={d.date} onChange={(v) => setD((x) => ({ ...x, date: v }))} />
        </FormGrid>
        <div className="ap-inline-actions">
          <Button type="submit" size="sm" variant="primary" disabled={!valid}>
            Add expense
          </Button>
          <ActionNotice status={status} />
        </div>
      </form>
    </div>
  );
}
