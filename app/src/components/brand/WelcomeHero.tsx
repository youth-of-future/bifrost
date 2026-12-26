import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { starPath } from "./geometry";

/** Whether the vault has already drawn itself in this page load. Overview is visited many times a day, so the
 *  motion moment plays once per load, not on every return to the page. */
let introPlayed = false;

/** The Overview's welcome band (AP-09.1D). A pale gilt vault by day; obsidian with a midnight undertone and one
 * faint aurora curtain by night. The vault ribs draw once per page load (about 1.2 s, the product's single
 * orchestrated motion moment); under prefers-reduced-motion they are simply there. The text is never animated, so it
 * paints at once. Nothing loops, so no pause control is needed (WCAG 2.2.2). The illustration is decorative. */
export function WelcomeHero({ title, kicker, children, actions, aside, compact = false }: { title: ReactNode; kicker: ReactNode; children?: ReactNode; actions?: ReactNode; aside?: ReactNode; compact?: boolean }) {
  const [intro] = useState(() => !introPlayed);
  useEffect(() => {
    introPlayed = true;
  }, []);
  return (
    <section className={`ap-hero${compact ? " ap-hero--compact" : ""}${intro ? " ap-hero--intro" : ""}${aside ? " ap-hero--with-aside" : ""}`} aria-labelledby="hero-title">
      <CelestialVault />
      <div className="ap-hero__content">
        <h1 id="hero-title" className="ap-hero__kicker">
          {kicker}
        </h1>
        <p className="ap-hero__title">{title}</p>
        {children && <div className="ap-hero__lede">{children}</div>}
        {actions && <div className="ap-hero__actions">{actions}</div>}
      </div>
      {aside && <div className="ap-hero__aside">{aside}</div>}
    </section>
  );
}

// a scatter of small stars, fixed (not random per render) so the band is identical on every load and in screenshots
const STARS: [number, number, number][] = [
  [612, 62, 3.2], [700, 118, 2.4], [548, 140, 2], [770, 52, 2.2], [842, 128, 2.8], [668, 196, 1.8], [905, 74, 1.6], [480, 70, 1.6],
];

function CelestialVault() {
  // concentric ribs of a vault seen from below, centred off the right edge: architecture and sky in one figure
  const ribs = [130, 182, 234, 286, 338, 390];
  return (
    <svg className="ap-hero__art" viewBox="0 0 960 420" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ap-hero-curtain" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--ap-aurora-1)" stopOpacity="0" />
          <stop offset="0.45" stopColor="var(--ap-aurora-1)" stopOpacity="0.5" />
          <stop offset="0.75" stopColor="var(--ap-aurora-2)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--ap-aurora-3)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="ap-hero__curtain" d="M430 20 C 560 80, 700 10, 960 60 L 960 120 C 720 80, 600 150, 430 90 Z" fill="url(#ap-hero-curtain)" />
      <g className="ap-hero__ribs" fill="none">
        {ribs.map((r, i) => (
          <path
            key={r}
            d={`M ${780 - r} 420 A ${r} ${r} 0 0 1 ${780 + r} 420`}
            pathLength={1}
            stroke="var(--ap-hero-rib)"
            strokeOpacity={i % 2 === 0 ? 0.9 : 0.45}
            strokeWidth={i % 2 === 0 ? 1.4 : 1}
            style={{ animationDelay: `${i * 90}ms` }}
          />
        ))}
        <path d="M 330 420 H 960" stroke="var(--ap-hero-rib)" strokeOpacity={0.6} strokeWidth={1.2} />
      </g>
      <g className="ap-hero__stars" fill="var(--ap-hero-star)">
        {STARS.map(([x, y, r]) => (
          <path key={`${x}-${y}`} d={starPath(x, y, r * 2.2, 0.38)} />
        ))}
      </g>
    </svg>
  );
}
