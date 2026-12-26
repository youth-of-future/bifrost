import { Link } from "react-router-dom";
import type { CatalogueScholarship, FundingLink, Scholarship } from "../../types/explorer";
import { COVERAGE_LABEL, COVERAGE_ORDER } from "../../data/catalogue";
import type { CoverageKey } from "../../data/catalogue";
import { ROUTE_LABEL } from "../../data/insights";
import { routeAmounts } from "../../data/profileView";
import { NotCaptured } from "./ProfileShell";

const coverage = (c: string) => COVERAGE_LABEL[(COVERAGE_ORDER as readonly string[]).includes(c) ? (c as CoverageKey) : "unknown"];

/** Linked funding routes in one table: coverage words, how to apply (a separate application is called out), the
 * route's own status, restrictions and open questions, and amounts as the route states them. A route is not an award;
 * nothing here says whether it is open to you. Conditions are never folded away. */
export function FundingRoutesTable({ links, schemes, nested }: { links: FundingLink[]; schemes: CatalogueScholarship[]; nested: Scholarship[] }) {
  const byId = new Map(schemes.map((s) => [s.id, s]));
  const nestedById = new Map(nested.filter((s) => s.id).map((s) => [s.id!, s]));
  const linkedIds = new Set(links.map((l) => l.scholarshipId));
  const unlinked = nested.filter((s) => !s.id || !linkedIds.has(s.id));
  return (
    <div className="ap-table-wrap" tabIndex={0} role="region" aria-label="Linked funding routes, scrollable">
      <table className="ap-table ap-table--compact ap-routes-table">
        <caption className="ap-table__caption">Linked funding routes as recorded. Coverage words describe what a route can pay for; none is an award.</caption>
        <thead>
          <tr>
            <th scope="col">Scheme</th>
            <th scope="col">Coverage</th>
            <th scope="col">How to apply</th>
            <th scope="col">Conditions and open questions</th>
            <th scope="col">Amounts as stated</th>
          </tr>
        </thead>
        <tbody>
          {links.map((l) => {
            const s = byId.get(l.scholarshipId);
            const n = nestedById.get(l.scholarshipId);
            const conditions = [l.fundingStatus, l.restrictions, l.uncertainty, n?.returnHomeRestriction && n.returnHomeRestriction !== "No" ? `Return or service condition: ${n.returnHomeRestriction}` : null].filter(
              (x): x is string => !!x,
            );
            return (
              <tr key={l.id}>
                <th scope="row">
                  <Link to={`/scholarships/${l.scholarshipId}`}>{s?.name ?? n?.name ?? "Scheme not in this snapshot"}</Link>
                  {l.academicYear && <span className="ap-routes-table__year num">{l.academicYear}</span>}
                </th>
                <td>{coverage(l.coverage)}</td>
                <td data-route={l.applicationRoute}>{ROUTE_LABEL[l.applicationRoute] ?? l.applicationRoute}</td>
                <td>
                  {conditions.length ? (
                    <ul role="list" className="ap-routes-table__list">
                      {conditions.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  ) : (
                    <NotCaptured>None recorded</NotCaptured>
                  )}
                </td>
                <td className="num">{n ? routeAmounts(n).join("; ") : <NotCaptured />}</td>
              </tr>
            );
          })}
          {unlinked.map((n, i) => (
            <tr key={n.id ?? `nested-${i}`}>
              <th scope="row">{n.id ? <Link to={`/scholarships/${n.id}`}>{n.name}</Link> : n.name}</th>
              <td>{coverage(n.coverage)}</td>
              <td data-route={n.applicationRoute ?? "unknown"}>{ROUTE_LABEL[n.applicationRoute ?? "unknown"] ?? n.applicationRoute}</td>
              <td>{n.returnHomeRestriction && n.returnHomeRestriction !== "No" ? `Return or service condition: ${n.returnHomeRestriction}` : <NotCaptured>None recorded</NotCaptured>}</td>
              <td className="num">{routeAmounts(n).join("; ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
