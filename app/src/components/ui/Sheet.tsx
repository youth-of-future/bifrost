import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "../Button";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** "bottom" slides up from the bottom edge (mobile); "center" is a dialog; "side" is a right-hand drawer. */
  placement?: "bottom" | "center" | "side";
  /** Optional line under the title. */
  subtitle?: string;
}

/** Modal sheet/dialog on the native <dialog> element: focus trapping, Escape and the inert background come
 * from the platform. Clicking the backdrop closes it. */
export function Sheet({ open, onClose, title, subtitle, children, placement = "bottom" }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", "");
    } else if (!open && el.open) {
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`ap-sheet ap-sheet--${placement}`}
      aria-label={title}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ap-sheet__inner">
        <div className="ap-sheet__header">
          <div className="ap-sheet__heading">
            <h2 className="ap-sheet__title">{title}</h2>
            {subtitle && <p className="ap-sheet__subtitle">{subtitle}</p>}
          </div>
          <IconButton label="Close" icon={<X size={18} />} onClick={onClose} />
        </div>
        <div className="ap-sheet__body">{children}</div>
      </div>
    </dialog>
  );
}
