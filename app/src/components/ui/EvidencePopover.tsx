import { useEffect, useId, useRef, useState } from "react";
import { ExternalLink, FileSearch } from "lucide-react";
import { StatusIndicator } from "./StatusIndicator";
import { evidenceStatus } from "../../data/evidence";
import { formatIsoDate } from "../../data/dates";
import { safeHref } from "../../data/safeUrl";

interface EvidencePopoverProps {
  evidenceClass: string;
  sourceUrls: string[];
  verifiedOn?: string | null;
  claimIds?: string[];
  /** Short context for the trigger's accessible name, e.g. the opportunity name. */
  context: string;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** "Where did this come from?" - a small non-modal popover listing the evidence class and the official pages
 * behind a statement. Opens on click, closes on Escape or an outside click, returning focus to the trigger. */
export function EvidencePopover({ evidenceClass, sourceUrls, verifiedOn, claimIds = [], context }: EvidencePopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const status = evidenceStatus(evidenceClass);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className="ap-evidence" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="ap-linkbtn ap-evidence__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <FileSearch size={14} aria-hidden="true" />
        Evidence{" "}<span className="visually-hidden">for {context}</span>
      </button>
      {open && (
        <span id={panelId} role="group" aria-label={`Evidence for ${context}`} className="ap-popover ap-evidence__panel">
          <StatusIndicator tone={status.tone}>{status.label}</StatusIndicator>
          <span className="ap-evidence__desc">{status.description}</span>
          {verifiedOn && <span className="ap-evidence__meta">Checked {formatIsoDate(verifiedOn)}</span>}
          {sourceUrls.length > 0 ? (
            <span className="ap-evidence__sources">
              <span className="ap-evidence__meta">Official source{sourceUrls.length === 1 ? "" : "s"}</span>
              {sourceUrls.slice(0, 4).map((url) => (
                <a key={url} href={safeHref(url)} target="_blank" rel="noreferrer noopener" className="ap-evidence__link">
                  <span>{hostOf(url)}</span>
                  <ExternalLink size={12} aria-hidden="true" />
                  {" "}<span className="visually-hidden">(opens in a new tab)</span>
                </a>
              ))}
              {sourceUrls.length > 4 && <span className="ap-evidence__meta">and {sourceUrls.length - 4} more</span>}
            </span>
          ) : (
            <span className="ap-evidence__meta">No source page recorded.</span>
          )}
          {claimIds.length > 0 && <span className="ap-evidence__ids num">Catalogue ref: {claimIds.slice(0, 3).join(", ")}</span>}
        </span>
      )}
    </span>
  );
}
