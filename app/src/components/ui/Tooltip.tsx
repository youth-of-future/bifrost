import { cloneElement, isValidElement, useState } from "react";
import type { CSSProperties, ReactElement, SyntheticEvent } from "react";

interface TooltipProps {
  content: string;
  children: ReactElement<Record<string, unknown>>;
  side?: "right" | "bottom";
  /** When false the tooltip is not rendered (e.g. labels already visible). */
  enabled?: boolean;
}

/** A short text hint shown on hover and keyboard focus, dismissible with Escape. It is a visual echo of the
 * control's accessible name (e.g. collapsed-rail nav labels), so it is deliberately not linked with
 * aria-describedby - that would make screen readers announce the same words twice. Positioned `fixed` from
 * the anchor's rectangle so a scrolling sidebar cannot clip it. */
export function Tooltip({ content, children, side = "right", enabled = true }: TooltipProps) {
  const [style, setStyle] = useState<CSSProperties | null>(null);
  if (!enabled || !isValidElement(children)) return children;

  function show(e: SyntheticEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setStyle(side === "right" ? { left: r.right + 8, top: r.top + r.height / 2 } : { left: r.left + r.width / 2, top: r.bottom + 8 });
  }
  const hide = () => setStyle(null);

  const child = cloneElement(children, {
    onMouseEnter: show,
    onMouseLeave: hide,
    onFocus: show,
    onBlur: hide,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    },
  });

  return (
    <>
      {child}
      {style && (
        <span role="tooltip" className={`ap-tooltip ap-tooltip--${side}`} style={style}>
          {content}
        </span>
      )}
    </>
  );
}
