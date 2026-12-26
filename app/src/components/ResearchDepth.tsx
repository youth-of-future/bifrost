import { BookOpenCheck, BookOpen } from "lucide-react";
import { StatusIndicator } from "./ui/StatusIndicator";

/** Research coverage is one status dimension among several (D-72) - it says how deeply the catalogue has
 * researched a programme, not whether anyone is eligible or likely to be admitted. "inline" is the quiet form used in
 * result rows (icon and words, no badge box); the default badge is unchanged for profiles and Compare. */
export function ResearchDepth({ status, variant = "badge" }: { status: string; variant?: "badge" | "inline" }) {
  return status === "assessed" ? (
    <StatusIndicator tone="info" variant={variant} icon={<BookOpenCheck size={14} strokeWidth={2.25} />} title="Requirements and funding fully reviewed">
      Researched in depth
    </StatusIndicator>
  ) : (
    <StatusIndicator tone="neutral" variant={variant} icon={<BookOpen size={14} strokeWidth={2.25} />} title="Basic facts only">
      Catalogue entry
    </StatusIndicator>
  );
}
