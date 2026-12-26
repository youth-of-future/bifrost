import type { ReactNode } from "react";
import { Sheet } from "../ui/Sheet";
import { Button } from "../Button";

interface FilterSheetProps {
  open: boolean;
  onClose: () => void;
  /** Phones get a sheet from the bottom edge; tablets and the preview state a right-hand drawer. */
  placement: "bottom" | "side";
  /** "Show 37 programmes": the live result count on the closing button. */
  resultLabel: string;
  activeCount: number;
  onClearAll: () => void;
  children: ReactNode;
}

/** The facets in a modal sheet: changes apply live (counts update as you choose), and a sticky button shows how many
 * results the current choice gives and closes the sheet. */
export function FilterSheet({ open, onClose, placement, resultLabel, activeCount, onClearAll, children }: FilterSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Filters" subtitle="Options within a filter match any of them; different filters must all match." placement={placement}>
      <div className="ap-dx-sheet">
        <div className="ap-dx-sheet__facets">{children}</div>
        <div className="ap-dx-sheet__footer">
          {activeCount > 0 && <Button onClick={onClearAll}>Clear all</Button>}
          <Button variant="primary" className="ap-dx-sheet__show" onClick={onClose}>
            {resultLabel}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
