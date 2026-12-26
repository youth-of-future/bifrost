// AP-09.1D: WCAG 2.2 contrast for every text and control token pair, in both themes, read from tokens.css itself.
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Read from disk (Vitest runs from the frontend root): Vitest does not process CSS, so a "?raw" import
// would arrive empty, and under jsdom import.meta.url is not a file URL.
const css = readFileSync("src/styles/tokens.css", "utf8");

function block(selector: RegExp): Record<string, string> {
  const m = selector.exec(css);
  if (!m) throw new Error(`token block not found: ${selector}`);
  const body = css.slice(m.index + m[0].length, css.indexOf("\n}", m.index));
  const out: Record<string, string> = {};
  for (const t of body.matchAll(/(--ap-[\w-]+)\s*:\s*([^;]+);/g)) out[t[1]] = t[2].trim();
  return out;
}

const light = block(/^:root \{/m);
const dark = { ...light, ...block(/^:root\[data-theme="dark"\] \{/m) };

function hex(tokens: Record<string, string>, name: string): [number, number, number] {
  let v = tokens[name];
  for (let i = 0; i < 4 && v?.startsWith("var("); i++) v = tokens[v.slice(4, -1).trim()];
  const m = /^#([0-9a-f]{6})$/i.exec(v ?? "");
  if (!m) throw new Error(`${name} is not a solid hex colour: ${v}`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const ch = (x: number) => {
    const c = x / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function ratio(tokens: Record<string, string>, fg: string, bg: string): number {
  const [a, b] = [luminance(hex(tokens, fg)), luminance(hex(tokens, bg))].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

const SURFACES = ["--ap-bg", "--ap-surface", "--ap-surface-sunken", "--ap-surface-raised"];
const TEXT = ["--ap-text", "--ap-text-muted", "--ap-text-faint", "--ap-accent", "--ap-accent-hover", "--ap-ok", "--ap-caution", "--ap-problem", "--ap-info", "--ap-neutral"];

const PAIRS: [string, string, number][] = [
  ...TEXT.flatMap((t) => SURFACES.map((s): [string, string, number] => [t, s, 4.5])),
  ...TEXT.slice(0, 3).map((t): [string, string, number] => [t, "--ap-nav-bg", 4.5]),
  ["--ap-accent", "--ap-nav-bg", 4.5],
  ["--ap-on-accent", "--ap-accent", 4.5],
  ["--ap-on-accent", "--ap-accent-hover", 4.5],
  ["--ap-accent-ink", "--ap-accent-soft", 4.5],
  ["--ap-text", "--ap-accent-soft", 4.5],
  ["--ap-ok", "--ap-ok-soft", 4.5],
  ["--ap-caution", "--ap-caution-soft", 4.5],
  ["--ap-problem", "--ap-problem-soft", 4.5],
  ["--ap-info", "--ap-info-soft", 4.5],
  ["--ap-neutral", "--ap-neutral-soft", 4.5],
  ["--ap-marker-head-text", "--ap-marker-head", 4.5],
  ["--ap-hero-text", "--ap-surface", 4.5],
  ...SURFACES.map((s): [string, string, number] => ["--ap-border-strong", s, 3]),
  ...SURFACES.map((s): [string, string, number] => ["--ap-focus", s, 3]),
  ["--ap-data-1", "--ap-surface", 3],
  ["--ap-data-2", "--ap-surface", 3],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme tokens", (_name, tokens) => {
  it.each(PAIRS)("%s on %s meets %s:1", (fg, bg, min) => {
    expect(ratio(tokens, fg, bg)).toBeGreaterThanOrEqual(min);
  });
  it("keeps decorative gold out of text (under 4.5:1 on the page would fail as text)", () => {
    // documents the rule rather than the number: decorative gold is never listed as a text token above
    expect(TEXT).not.toContain("--ap-gold-deco");
  });
});
