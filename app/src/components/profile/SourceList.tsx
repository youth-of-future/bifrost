import { ExternalLink } from "lucide-react";
import { domainOf } from "../../data/research";
import { safeHref } from "../../data/safeUrl";
import { Gap } from "../FactList";

/** The page part of a URL, shortened for reading ("/study/masters/codas"); the full address is the link itself. */
function pagePart(url: string): string {
  try {
    const u = new URL(url);
    const path = decodeURIComponent(u.pathname).replace(/\/$/, "");
    return path.length > 60 ? `${path.slice(0, 57)}…` : path;
  } catch {
    return "";
  }
}

/** Official pages grouped by the site that publishes them, in plain language: the site, then the page. */
export function SourceList({ urls }: { urls: string[] }) {
  if (!urls.length) return <Gap>No official page recorded.</Gap>;
  const groups = new Map<string, string[]>();
  for (const u of urls) groups.set(domainOf(u), [...(groups.get(domainOf(u)) ?? []), u]);
  return (
    <ul role="list" className="ap-sources">
      {[...groups].map(([domain, list]) => (
        <li key={domain} className="ap-sources__site">
          <span className="ap-sources__domain">{domain}</span>
          <ul role="list" className="ap-sources__pages">
            {list.map((u) => (
              <li key={u}>
                <a className="ap-extlink" href={safeHref(u)} target="_blank" rel="noreferrer noopener">
                  {pagePart(u) || "Home page"} <ExternalLink size={14} aria-hidden="true" />
                  <span className="visually-hidden"> on {domain} (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
