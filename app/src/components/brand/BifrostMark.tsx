import { starPath } from "./geometry";
/** Bifrost symbol (AP-09.1D, original artwork; docs/design/brand-guidelines.md): the starlit vault. A low raised arch
 * and an inner rib stand on a horizon line, with an eight-point star at the crown - a hall's vault and a bridge
 * spanning two grounds. Colours come from the theme (--ap-mark-*), antique gold on ivory and celestial gold on
 * obsidian. Geometry matches scripts/build_brand_assets.py. Decorative wherever the product name is shown next to it. */
const OUTER = "M9 47 V40 A23 23 0 0 1 55 40 V47";
const INNER = "M20 47 V42 A12 12 0 0 1 44 42 V47";
const HORIZON = "M4 47 H60";


const STAR = starPath(32, 24, 3.5);

export function BifrostMark({ size = 28, mono = false, className }: { size?: number; mono?: boolean; className?: string }) {
  const outer = mono ? "currentColor" : "var(--ap-mark-outer)";
  const inner = mono ? "currentColor" : "var(--ap-mark-inner)";
  const star = mono ? "currentColor" : "var(--ap-mark-star)";
  return (
    <svg className={`ap-mark${className ? ` ${className}` : ""}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d={OUTER} fill="none" stroke={outer} strokeWidth={4.4} />
      <path d={INNER} fill="none" stroke={inner} strokeWidth={2.6} />
      <path d={HORIZON} fill="none" stroke={outer} strokeWidth={3.4} strokeLinecap="round" />
      <path d={STAR} fill={star} />
    </svg>
  );
}

/** The horizontal lockup used in the shell: symbol plus the live-text wordmark (Cormorant Garamond 600). */
export function BifrostLogo({ size = 28 }: { size?: number }) {
  return (
    <span className="ap-logo">
      <BifrostMark size={size} />
      <span className="ap-logo__word">Bifrost</span>
    </span>
  );
}

