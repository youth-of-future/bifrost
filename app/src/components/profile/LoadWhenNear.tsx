import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "../Button";

/** Research detail lives in separate files that are only fetched when needed: when the section is about to scroll into
 * view, when a deep link asks for it, or when the visitor presses the button (also the fallback where the browser
 * cannot observe scrolling). Nothing is fetched for a visitor who never comes near the section. */
export function LoadWhenNear({ eager = false, label, children }: { eager?: boolean; label: string; children: () => ReactNode }) {
  const [near, setNear] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const on = near || eager;
  useEffect(() => {
    if (on || typeof IntersectionObserver === "undefined" || !ref.current) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "600px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [on]);
  return (
    <div ref={ref} className="ap-lazy">
      {on ? (
        children()
      ) : (
        <Button size="sm" variant="secondary" onClick={() => setNear(true)}>
          {label}
        </Button>
      )}
    </div>
  );
}
