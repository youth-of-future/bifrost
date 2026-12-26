import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { TriangleAlert } from "lucide-react";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import type { KeyFact } from "../../data/profileView";
import { goToSection, useActiveSection } from "./sectionNav";

/** AP-09.1D shared profile template (programme, scholarship, country): header, key-facts strip, "On this page",
 * one scrolling column of sections and an optional "My plan" summary. Section content stays type-specific. */
export function ProfilePage({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`ap-page ap-prof ${className}`.trim()}>{children}</div>;
}

/** Title (two lines on wide screens; long titles step down a size), then who offers it and where, then actions. */
export function ProfileHeader({ title, titleText, meta, actions, children }: { title: ReactNode; titleText: string; meta?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  const long = titleText.length > 90 ? "xl" : titleText.length > 60 ? "l" : undefined;
  return (
    <div className="ap-prof__head">
      <div className="ap-prof__identity">
        <h1 className="ap-page__title ap-prof__title" data-long={long}>
          {title}
        </h1>
        {meta && <div className="ap-prof__meta">{meta}</div>}
      </div>
      {actions && <div className="ap-prof__actions">{actions}</div>}
      {children}
    </div>
  );
}

/** A link to a section of this page that keeps the route (#/programmes/PRG-075#funding) and moves focus there. */
export function SectionLink({ id, className, children, current }: { id: string; className?: string; children: ReactNode; current?: boolean }) {
  const { pathname, search } = useLocation();
  // an old ?tab= deep link has done its job once the visitor moves within the page
  const params = new URLSearchParams(search);
  params.delete("tab");
  const rest = params.toString();
  return (
    <Link to={{ pathname, search: rest ? `?${rest}` : "", hash: `#${id}` }} state={{ inPage: true }} replace className={className} aria-current={current ? "location" : undefined} onClick={() => goToSection(id)}>
      {children}
    </Link>
  );
}

/** The key-facts strip: stated classes only, "Not captured" where nothing is recorded, never a verdict. Each label
 * links to the section that holds the evidence; warnings (conflicts, ambiguous zones) stay visible in the cell. */
export function KeyFactsStrip({ facts }: { facts: KeyFact[] }) {
  return (
    <section className="ap-keyfacts" aria-label="Key facts">
      <dl className="ap-keyfacts__list" data-count={facts.length}>
        {facts.map((f) => (
          <div key={f.key} className="ap-keyfact" data-tone={f.tone} data-key={f.key}>
            <dt className="ap-keyfact__label">
              <SectionLink id={f.section} className="ap-keyfact__link">
                {f.label}
              </SectionLink>
            </dt>
            <dd className="ap-keyfact__value num">{f.value}</dd>
            {f.detail.length > 0 && <dd className="ap-keyfact__detail num">{f.detail.join(" · ")}</dd>}
            {f.warn?.map((w) => (
              <dd key={w} className="ap-keyfact__warn">
                <TriangleAlert size={14} aria-hidden="true" />
                {w}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  );
}

export interface TocEntry {
  id: string;
  label: string;
  /** Statements in a section; shown beside the link. */
  count?: number;
}

/** "On this page": a sticky list beside the sections on wide screens, a collapsed list above them on narrow ones. */
export function OnThisPage({ entries }: { entries: TocEntry[] }) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const active = useActiveSection(entries.map((e) => e.id));
  const list = (
    <ol role="list" className="ap-toc__list">
      {entries.map((e) => (
        <li key={e.id}>
          <SectionLink id={e.id} className="ap-toc__link" current={active === e.id}>
            <span className="ap-toc__label">{e.label}</span>
            {e.count !== undefined && (
              <>
                <span className="ap-toc__count ap-tabular" aria-hidden="true">
                  {e.count}
                </span>
                <span className="visually-hidden">
                  , {e.count} statement{e.count === 1 ? "" : "s"}
                </span>
              </>
            )}
          </SectionLink>
        </li>
      ))}
    </ol>
  );
  return (
    <nav className="ap-toc" aria-label="On this page">
      {wide ? (
        <>
          <p className="ap-toc__title" aria-hidden="true">
            On this page
          </p>
          {list}
        </>
      ) : (
        <details className="ap-toc__disclosure">
          <summary className="ap-toc__summary">On this page</summary>
          {list}
        </details>
      )}
    </nav>
  );
}

/** "On this page" beside one column of sections, with the visitor's plan summary (when there is one) on the right on
 * wide screens and above the sections on narrow ones. */
export function ProfileLayout({ toc, aside, children }: { toc: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="ap-prof__layout" data-aside={aside ? "true" : undefined}>
      {aside && <div className="ap-prof__aside">{aside}</div>}
      <div className="ap-prof__toc">{toc}</div>
      <div className="ap-prof__main">{children}</div>
    </div>
  );
}

/** One section of the scrolling page: a heading, an optional count, then its content. No card around it. */
export function ProfileSection({ id, title, count, children, className = "" }: { id: string; title: ReactNode; count?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`ap-psec ${className}`.trim()} aria-labelledby={`${id}-title`}>
      <div className="ap-psec__head">
        <h2 id={`${id}-title`} className="ap-psec__title">
          {title}
        </h2>
        {count !== undefined && count !== null && <span className="ap-psec__count num">{count}</span>}
      </div>
      {children}
    </section>
  );
}

/** A sub-heading inside a section (UI face). */
export function SubHeading({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h3 id={id} className="ap-psec__sub">
      {children}
    </h3>
  );
}

/** Key-value rows separated by hairlines. */
export function KvRows({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <dl className={`ap-pkv ${className}`.trim()}>{children}</dl>;
}

export function KvRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="ap-pkv__row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Unknown stays unknown: shown in words, never as zero, "no" or a dash. */
export function NotCaptured({ children = "Not captured" }: { children?: ReactNode }) {
  return <span className="ap-notcaptured">{children}</span>;
}
