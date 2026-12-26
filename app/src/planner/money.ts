// Decimal-safe money arithmetic. Amounts are decimal strings held as scaled BigInts, so 0.1 + 0.2 is exactly
// 0.3 and no amount is ever rounded through binary floating point. Different currencies are never added
// together: totals are always per currency, and conversion needs an explicit user-provided rate.
import type { Money } from "./types";

const SCALE = 6; // internal fractional digits
const FACTOR = 10n ** BigInt(SCALE);
const DECIMAL_RE = /^-?\d{1,15}(\.\d{1,6})?$/;

export function isDecimal(value: string): boolean {
  return DECIMAL_RE.test(value.trim());
}

/** Normalises user input ("1,234.5", " 85 ") to a decimal string, or null when it is not a number. */
export function parseDecimalInput(input: string): string | null {
  const cleaned = input.replace(/[\s,]/g, "");
  return cleaned !== "" && isDecimal(cleaned) ? cleaned : null;
}

function toUnits(value: string): bigint {
  if (!isDecimal(value)) throw new Error(`Not a decimal amount: ${value}`);
  const v = value.trim();
  const neg = v.startsWith("-");
  const [int, frac = ""] = (neg ? v.slice(1) : v).split(".");
  const units = BigInt(int) * FACTOR + BigInt((frac + "0".repeat(SCALE)).slice(0, SCALE));
  return neg ? -units : units;
}

function fromUnits(units: bigint, digits = 2): string {
  // round half away from zero to `digits`
  const step = 10n ** BigInt(SCALE - digits);
  const neg = units < 0n;
  let abs = neg ? -units : units;
  abs = ((abs + step / 2n) / step) * step;
  const int = abs / FACTOR;
  const frac = (abs % FACTOR).toString().padStart(SCALE, "0").slice(0, digits);
  const body = digits > 0 ? `${int}.${frac}` : `${int}`;
  return neg && abs !== 0n ? `-${body}` : body;
}

export function addDecimals(values: string[]): string {
  return fromUnits(values.reduce((sum, v) => sum + toUnits(v), 0n));
}

export function subtractDecimal(a: string, b: string): string {
  return fromUnits(toUnits(a) - toUnits(b));
}

/** amount x rate, rounded to 2 decimals (rate may carry up to 6 decimals). */
export function multiplyDecimal(amount: string, rate: string): string {
  return fromUnits((toUnits(amount) * toUnits(rate)) / FACTOR);
}

/** amount x numerator / denominator with integer factors (e.g. a yearly fee for 18 months: 18 / 12), rounded once
 * to 2 decimals - no intermediate binary rounding. */
export function scaleDecimal(amount: string, numerator: number, denominator: number): string {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || denominator <= 0) throw new Error("scaleDecimal needs integer factors");
  const units = toUnits(amount) * BigInt(numerator);
  const d = BigInt(denominator);
  const q = units / d;
  const r = units % d;
  return fromUnits(2n * (r < 0n ? -r : r) >= d ? q + (units < 0n ? -1n : 1n) : q);
}

export function compareDecimal(a: string, b: string): number {
  const d = toUnits(a) - toUnits(b);
  return d === 0n ? 0 : d > 0n ? 1 : -1;
}

/** Totals per currency (sorted by currency code). Never combines currencies. */
export function totalsByCurrency(items: Money[]): { currency: string; amount: string; count: number }[] {
  const by = new Map<string, string[]>();
  for (const m of items) by.set(m.currency, [...(by.get(m.currency) ?? []), m.amount]);
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, amounts]) => ({ currency, amount: addDecimals(amounts), count: amounts.length }));
}

export function formatMoney(m: Money): string {
  const [int, frac] = fromUnits(toUnits(m.amount)).split(".");
  const neg = int.startsWith("-");
  const grouped = (neg ? int.slice(1) : int).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${m.currency} ${neg ? "-" : ""}${grouped}.${frac}`;
}
