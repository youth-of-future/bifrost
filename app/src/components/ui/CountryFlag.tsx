import {
  AT, BE, CH, CY, CZ, DE, DK, EE, EG, ES, FI, FR, GB, GR, HU, IE, IT, LU, NL, NO, PL, PT, SE, SI, US,
} from "country-flag-icons/react/3x2";
import type { FlagComponent } from "country-flag-icons/react/3x2";
import { Globe } from "lucide-react";
import { parseCountryLabel } from "../../data/countries";

// Flags are bundled locally from country-flag-icons (MIT) - only these components are imported, so the build
// carries ~25 small SVGs, not the whole set. No network request, no emoji flags (emoji flags do not render on
// Windows and are not readable to screen readers).
const FLAGS: Record<string, FlagComponent> = {
  AT, BE, CH, CY, CZ, DE, DK, EE, EG, ES, FI, FR, GB, GR, HU, IE, IT, LU, NL, NO, PL, PT, SE, SI, US,
};

/** The flag graphic alone (decorative). Falls back to an ISO-code tile, then to a globe, never a guess. */
export function FlagGlyph({ iso, joint = false }: { iso: string | null; joint?: boolean }) {
  if (joint) {
    return (
      <span className="ap-flag ap-flag--joint" aria-hidden="true">
        <Globe size={12} strokeWidth={2.25} />
      </span>
    );
  }
  const Flag = iso ? FLAGS[iso] : undefined;
  if (Flag) {
    return (
      <span className="ap-flag" aria-hidden="true">
        <Flag />
      </span>
    );
  }
  return (
    <span className="ap-flag ap-flag--code" aria-hidden="true">
      {iso ?? "?"}
    </span>
  );
}

interface CountryFlagProps {
  /** A raw catalogue country label, e.g. "Germany", "Joint (coordinator Spain)". */
  label: string;
  /** Show the readable name next to the flag (default). Compact mode shows the ISO code and keeps the full
   * name as the accessible name and tooltip. */
  display?: "name" | "compact";
  suffix?: string;
}

export function CountryFlag({ label, display = "name", suffix }: CountryFlagProps) {
  const parsed = parseCountryLabel(label);
  const fullName =
    parsed.kind === "country"
      ? `${parsed.name}${parsed.qualifier ? ` (${parsed.qualifier})` : ""}`
      : parsed.kind === "joint"
        ? `${parsed.name}${parsed.detail ? ` (${parsed.detail})` : ""}`
        : parsed.name;
  const iso = parsed.kind === "country" ? parsed.iso : null;
  const shortText =
    parsed.kind === "country" ? (iso ?? parsed.name) : parsed.kind === "joint" ? "Joint" : "N/A";

  return (
    <span
      className="ap-country"
      data-kind={parsed.kind}
      title={display === "compact" ? fullName : undefined}
      aria-label={display === "compact" ? `${fullName}${suffix ? ` ${suffix}` : ""}` : undefined}
      role={display === "compact" ? "img" : undefined}
    >
      <FlagGlyph iso={iso} joint={parsed.kind === "joint"} />
      {display === "name" ? (
        <span className="ap-country__name">
          {parsed.name}
          {parsed.kind === "country" && parsed.qualifier && <span className="ap-country__qualifier"> ({parsed.qualifier})</span>}
          {parsed.kind === "joint" && parsed.detail && <span className="ap-country__qualifier"> ({parsed.detail})</span>}
          {suffix && <span className="ap-country__qualifier"> {suffix}</span>}
        </span>
      ) : (
        <span className="ap-country__code" aria-hidden="true">
          {shortText}
        </span>
      )}
    </span>
  );
}
