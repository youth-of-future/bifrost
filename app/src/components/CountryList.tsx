import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { MobilityStop } from "../types/explorer";
import { parseCountryLabel } from "../data/countries";
import { CountryFlag } from "./ui/CountryFlag";

interface CountryListProps {
  countries: string[];
  mobility?: MobilityStop[];
  /** AP-08: link each real country to its country page (not used inside cards, which are links already). */
  linked?: boolean;
}

function maybeLink(label: string, linked: boolean | undefined, child: ReactNode) {
  const parsed = parseCountryLabel(label);
  if (!linked || parsed.kind !== "country") return child;
  return (
    <Link to={`/countries/${encodeURIComponent(parsed.name)}`} className="ap-countries__link">
      {child}
    </Link>
  );
}

const ROLE_SUFFIX: Record<MobilityStop["role"], string | undefined> = {
  coordinating: "(lead)",
  mandatory: undefined,
  optional: "(option)",
  unresolved: "(to be confirmed)",
};

/** Every participating country, with a flag and a readable name. A joint programme's lead vs mandatory vs
 * optional vs unresolved destinations are distinguished in text - an optional specialisation is never implied
 * to be mandatory for every student. */
export function CountryList({ countries, mobility, linked }: CountryListProps) {
  if (!mobility || mobility.length === 0) {
    return (
      <ul role="list" className="ap-countries">
        {countries.map((c) => (
          <li key={c}>
            {maybeLink(c, linked, <CountryFlag label={c} />)}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul role="list" className="ap-countries" aria-label="Study locations">
      {mobility.map((stop, i) => (
        <li key={`${stop.country}-${i}`} data-role={stop.role} title={stop.notes ?? undefined}>
          {/* an unresolved destination already reads "Destination to be confirmed"; its role suffix would repeat it */}
          {maybeLink(stop.country, linked, <CountryFlag label={stop.country} suffix={stop.role === "unresolved" && parseCountryLabel(stop.country).kind !== "country" ? undefined : ROLE_SUFFIX[stop.role]} />)}
        </li>
      ))}
    </ul>
  );
}
