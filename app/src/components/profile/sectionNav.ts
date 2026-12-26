import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQueryState } from "../../hooks/useQueryState";
import { sectionForTab } from "../../data/profileView";
import type { ProfileKind } from "../../data/profileView";

const prefersReducedMotion = () => typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Move to a section of this page: scroll it into view below the sticky header (html scroll-padding) and, when asked,
 * put focus on its heading so keyboard and screen-reader users continue from there. */
export function goToSection(id: string, { focus = true, instant = false }: { focus?: boolean; instant?: boolean } = {}): () => void {
  const target = document.getElementById(id);
  if (!target) return () => {};
  if (focus) {
    const heading = /^H[1-6]$/.test(target.tagName) ? target : (target.querySelector<HTMLElement>("h2, h3") ?? target);
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
  target.scrollIntoView?.({ block: "start", behavior: instant || prefersReducedMotion() ? "auto" : "smooth" });
  return holdSection(id);
}

/** After a deep link, sections above the target can still grow (lazy research loads once it comes near the viewport).
 * For a short settling time, keep the target where it was put, unless the visitor scrolls or types first. */
function holdSection(id: string, ms = 2500): () => void {
  if (typeof ResizeObserver === "undefined") return () => {};
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    ro.disconnect();
    clearTimeout(timer);
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => window.removeEventListener(t, stop));
  };
  let initial = true; // a ResizeObserver reports once on observe; only later growth counts
  const ro = new ResizeObserver(() => {
    if (initial) {
      initial = false;
      return;
    }
    document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "auto" });
  });
  ro.observe(document.body);
  const timer = setTimeout(stop, ms);
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => window.addEventListener(t, stop, { passive: true }));
  return stop;
}

/** The section currently being read (the first one crossing the upper part of the viewport). */
export function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join("|");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = key.split("|").flatMap((id) => document.getElementById(id) ?? []);
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        const first = els.find((el) => seen.get(el.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-72px 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [key]);
  return active;
}

/** Deep links into a profile, once the page exists: a fragment in the route (#/countries/Germany#topic-visa) or an old
 * tab parameter (#/programmes/PRG-075?tab=funding), which now names a section. Returns the section asked for by the
 * tab parameter, so lazily loaded sections can load at once. */
export function useSectionDeepLink(kind: ProfileKind, ready: boolean): string | null {
  const { hash, pathname, state } = useLocation();
  // "On this page" and key-fact links scroll on click themselves (smoothly); only arrivals are handled here
  const inPage = !!(state as { inPage?: boolean } | null)?.inPage;
  const qs = useQueryState();
  const tabSection = sectionForTab(kind, qs.text("tab"));
  const target = hash ? decodeURIComponent(hash.slice(1)) : tabSection;
  useEffect(() => {
    if (!ready || !target || inPage) return;
    // two frames: the first lets lazy sections mount, the second scrolls with their final layout. The pathname is a
    // dependency so moving from one profile to another with the same ?tab= value scrolls again.
    // An arrival is a jump, not an animation, so later growth above the target can be corrected.
    let inner = 0;
    let release = () => {};
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        release = goToSection(target, { instant: true });
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      release();
    };
  }, [ready, target, pathname, inPage]);
  return tabSection;
}
