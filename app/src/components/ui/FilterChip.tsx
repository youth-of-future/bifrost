import { Check, X } from "lucide-react";
import type { ReactNode } from "react";

/** A toggle chip for a boolean filter. Pressed state is exposed with aria-pressed and a check icon, not
 * colour alone. */
export function ToggleChip({ pressed, onChange, children }: { pressed: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className="ap-chip ap-chip--toggle" aria-pressed={pressed} onClick={() => onChange(!pressed)}>
      <span className="ap-chip__icon" aria-hidden="true">
        {pressed ? <Check size={14} strokeWidth={2.5} /> : <span className="ap-chip__dot" />}
      </span>
      {children}
    </button>
  );
}

/** An applied-filter chip with a remove button; the remove action names what it removes. */
export function RemovableChip({ children, label, onRemove }: { children: ReactNode; label: string; onRemove: () => void }) {
  return (
    <span className="ap-chip ap-chip--applied">
      <span className="ap-chip__body">{children}</span>
      <button type="button" className="ap-chip__remove" aria-label={`Remove filter: ${label}`} onClick={onRemove}>
        <X size={14} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </span>
  );
}
