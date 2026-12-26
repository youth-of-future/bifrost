import { Link } from "react-router-dom";
import { formatIsoDate } from "../../data/dates";
import type { ResearchItem } from "../../types/research";
import { SourceLinks } from "./ResearchParts";

/** One research or sports evidence item in the explorer (AP-09.1; AP-09.1D lays it out as a hairline row, statement on the
 * left and programmes, sources and access on the right): what it is called, what kind of evidence it is and
 * when it was checked, then the recorded evidence statement set apart like a quotation, the programmes it concerns,
 * its public sources and the access caveat. The statement's wording is shown exactly as published. */
export function ResearchEvidenceItem({ item, kindLabel, programmeNames }: { item: ResearchItem; kindLabel?: string; programmeNames: Map<string, string> }) {
  const programmes = item.programmeIds ?? [];
  const sources = item.sources ?? [];
  return (
    <li className="ap-revidence ap-dx-list__item">
      <div className="ap-revidence__body">
        <div className="ap-revidence__head">
          <h3 className="ap-revidence__title">{item.name ?? "Unnamed"}</h3>
          <p className="ap-revidence__meta">
            {kindLabel && <span className="ap-revidence__kind">{kindLabel}</span>}
            {item.verifiedOn && (
              <span className="ap-revidence__date">
                Checked <time dateTime={item.verifiedOn}>{formatIsoDate(item.verifiedOn)}</time>
              </span>
            )}
          </p>
        </div>
        {item.text && <p className="ap-revidence__quote">{item.text}</p>}
      </div>
      <div className="ap-revidence__side">
        <dl className="ap-revidence__facts">
          {programmes.length > 0 && (
            <div className="ap-revidence__fact">
              <dt>{programmes.length === 1 ? "Programme" : "Programmes"}</dt>
              <dd className="ap-rindex__item-programmes">
                {programmes.map((pid) => (
                  <Link key={pid} to={`/programmes/${pid}?tab=research`}>
                    {programmeNames.get(pid) ?? pid}
                  </Link>
                ))}
              </dd>
            </div>
          )}
          <div className="ap-revidence__fact">
            <dt>{sources.length === 1 ? "Source" : "Sources"}</dt>
            <dd>
              <SourceLinks urls={sources} />
            </dd>
          </div>
        </dl>
        <p className="ap-revidence__access">{item.access && item.access !== "not-confirmed" ? `Access: ${item.access}` : "Student access not confirmed"}</p>
      </div>
    </li>
  );
}
