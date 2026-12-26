import type { StatusTone } from "../components/ui/StatusIndicator";

/** Evidence class of a catalogue deadline/claim -> human wording and tone. Never upgrades unknown evidence.
 * AP-05 (D-88): "confirmed" means an official source was checked on the recorded date - not that the date or
 * condition is definitively correct, so the wording says exactly that. */
export function evidenceStatus(cls: string): { tone: StatusTone; label: string; description: string } {
  switch (cls) {
    case "confirmed":
      return {
        tone: "ok",
        label: "Official source checked",
        description: "Stated on an official page that was checked on the date shown. Sources can change or contradict each other; check before acting.",
      };
    case "unconfirmed":
      return { tone: "caution", label: "Unconfirmed", description: "Reported, for example in a search snippet, but not verified on an official page for this cycle." };
    case "conservative-target":
      return { tone: "info", label: "Preparation target", description: "An earlier, conservative date used for planning. It is not the official deadline." };
    case "unresolved":
      return { tone: "problem", label: "Unresolved", description: "The date or condition could not be established from the sources." };
    case "conflict":
      return { tone: "problem", label: "Official sources conflict", description: "Two official sources state different values. Both are kept; neither is chosen for you." };
    case "qualified-zone":
      return { tone: "caution", label: "Time zone qualified", description: "The published time zone is uncertain or inconsistent with the date, so the exact time is not confirmed." };
    case "previous-cycle":
      return { tone: "neutral", label: "Previous cycle", description: "Historical information from an earlier application cycle; the current cycle may differ." };
    default:
      return { tone: "neutral", label: "Not classified", description: "No evidence class recorded." };
  }
}
