import { useCallback, useEffect, useRef, useState } from "react";

/** The rendered width of an element, kept current with a ResizeObserver. Null until measured, and always null where
 * ResizeObserver does not exist (tests), so callers pick their roomiest layout there. The explorer measures its own
 * content box rather than the viewport because the sidebar can be expanded, collapsed or hidden. */
export function useElementWidth<T extends HTMLElement>(): [(el: T | null) => void, number | null] {
  const [width, setWidth] = useState<number | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    setWidth(Math.round(el.getBoundingClientRect().width));
    observer.current = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (typeof w === "number") setWidth(Math.round(w));
    });
    observer.current.observe(el);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);
  return [ref, width];
}
