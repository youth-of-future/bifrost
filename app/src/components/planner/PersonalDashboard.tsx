import { useMemo } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bookmark, CalendarDays, ClipboardList, DatabaseBackup, FileText, GitCompareArrows, GraduationCap, ListChecks, TriangleExclamationPoint, UserRound } from "lucide-react";
import type { ExplorerDataset } from "../../types/explorer";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { STAGE_LABEL, applicationEvents, applicationReadiness, percent } from "../../planner/logic";
import { STAGE_TONE } from "../../planner/tones";
import { recordCount } from "../../planner/types";
import { formatIsoDate } from "../../data/dates";
import { relativeDays } from "../../data/deadlines";
import { activeApplications, myOfficialDates, preparationItems } from "../../data/workspaceView";
import type { PrepItem } from "../../data/workspaceView";
import { StatusIndicator } from "../ui/StatusIndicator";
import { DateCell } from "../workspace/DateCell";

/** One region of the personal Overview: a single panel level, hairline rows inside, and a link onwards. */
function Region({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="ap-panel ap-ov-region" aria-labelledby={id}>
      <div className="ap-ov-region__head">
        <h2 id={id} className="ap-ov-region__title">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function RegionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="ap-ov-region__link">
      {children}
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}

const PREP_ICON: Record<PrepItem["kind"], ReactNode> = {
  document: <FileText size={16} aria-hidden="true" />,
  task: <ListChecks size={16} aria-hidden="true" />,
  referee: <UserRound size={16} aria-hidden="true" />,
};

function PrepRow({ item }: { item: PrepItem }) {
  return (
    <li className="ap-ov-prep" data-overdue={item.overdue ? "true" : undefined}>
      <span className="ap-ov-prep__icon">{PREP_ICON[item.kind]}</span>
      <span className="ap-ov-prep__body">
        <Link to={item.to} className="ap-ov-prep__title">
          {item.title}
        </Link>
        <span className="ap-ov-prep__meta">{item.reasons.join(" · ")}</span>
      </span>
      <span className={`ap-ov-prep__date num${item.overdue ? " ap-overdue" : ""}`}>
        {item.date ? `${item.overdue ? "Overdue · " : ""}${formatIsoDate(item.date)}` : item.kind === "document" ? "" : "No date set"}
      </span>
    </li>
  );
}

/** The personal part of the Overview, in priority order after "Today and this week" (which lives in the welcome
 *  band): official dates for the visitor's opportunities, what still needs preparing, active applications and the
 *  shortlist. Empty planners get a short onboarding instead; nothing is pre-filled. */
export function PersonalDashboard({ data, today }: { data: ExplorerDataset; today: string }) {
  const index = usePlannerIndex();
  const view = useMemo(() => {
    if (!index) return null;
    const p = index.data;
    const total = recordCount(p);
    if (total === 0) return { empty: true as const };
    const known = new Map<string, { name: string; sub: string }>([
      ...data.programmes.map((x) => [x.id, { name: x.name, sub: x.institution }] as const),
      ...(data.scholarships ?? []).map((x) => [x.id, { name: x.name, sub: x.provider }] as const),
    ]);
    const apps = activeApplications(p)
      .map((a) => {
        const next = applicationEvents(data, a)
          .filter((e) => e.localDate >= today && e.obligation !== "results")
          .sort((x, y) => x.localDate.localeCompare(y.localDate))[0];
        return { a, r: applicationReadiness(a, p), next: next ?? null };
      })
      .sort((x, y) => (x.next?.localDate ?? "9999").localeCompare(y.next?.localDate ?? "9999") || x.a.labelSnapshot.localeCompare(y.a.labelSnapshot));
    const shortlist = p.shortlist
      .slice()
      .sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.labelSnapshot.localeCompare(b.labelSnapshot))
      .map((s) => ({ s, cat: known.get(s.opportunityId) ?? null }));
    return {
      empty: false as const,
      dates: myOfficialDates(data, p, today, 6),
      prep: preparationItems(p, today),
      apps,
      shortlist,
      compareCount: p.shortlist.filter((s) => s.compare && s.kind === "programme").length,
    };
  }, [index, data, today]);

  if (!view) return null;
  if (view.empty) return <Onboarding />;

  const { dates, prep, apps, shortlist, compareCount } = view;
  const prepCount = prep.documents.length + prep.tasks.length + prep.referees.length;
  return (
    <div className="ap-ov-grid">
      <Region
        id="ov-dates"
        title="Official dates for your opportunities"
        action={dates.total > 0 ? <RegionLink to="/calendar?view=agenda&mine=1">All {dates.total} in the calendar</RegionLink> : undefined}
      >
        {dates.items.length === 0 ? (
          <p className="ap-ov-empty">
            No upcoming official dates for your shortlist or applications. <Link to="/programmes">Explore programmes</Link> and shortlist the ones you are
            considering to see their deadlines here.
          </p>
        ) : (
          <>
            <ol role="list" className="ap-ov-rows">
              {dates.items.map((d) => (
                <li key={d.id} className="ap-ov-date">
                  <DateCell date={d.date} today={today} />
                  <span className="ap-ov-date__body">
                    <Link to={d.to} className="ap-ov-date__title">
                      {d.title}
                    </Link>
                    <span className="ap-ov-date__meta">{[d.obligation, d.round].filter(Boolean).join(" · ")}</span>
                    <span className="ap-ov-date__time num">
                      {d.time ?? "No closing time published"}
                      {d.zoneUnclear && (
                        <span className="ap-ov-date__note">
                          <TriangleExclamationPoint size={12} aria-hidden="true" /> Time zone unclear; not converted
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="ap-ov-date__days num">{relativeDays(d.days)}</span>
                </li>
              ))}
            </ol>
            <p className="ap-ov-note">Times as each source published them. Open a date to see it in your own time zone; a date-only deadline is never given a time.</p>
          </>
        )}
      </Region>

      <Region id="ov-prep" title="To prepare" action={<RegionLink to="/tasks">Tasks</RegionLink>}>
        {prepCount === 0 ? (
          <p className="ap-ov-empty">
            Nothing waiting: no open tasks, documents still to obtain or pending referee requests. Add a <Link to="/tasks">task</Link> or record your{" "}
            <Link to="/documents">documents</Link>.
          </p>
        ) : (
          <ul role="list" className="ap-ov-rows">
            {[...prep.tasks, ...prep.documents, ...prep.referees].slice(0, 8).map((i) => (
              <PrepRow key={`${i.kind}-${i.id}`} item={i} />
            ))}
          </ul>
        )}
        {prepCount > 8 && <p className="ap-ov-note num">{prepCount - 8} more on the Tasks, Documents and Referees pages.</p>}
      </Region>

      <Region id="ov-apps" title="Active applications" action={<RegionLink to="/applications">Applications</RegionLink>}>
        {apps.length === 0 ? (
          <p className="ap-ov-empty">No active applications. Start one from “My plan” on a programme or scholarship page.</p>
        ) : (
          <ul role="list" className="ap-ov-rows">
            {apps.slice(0, 5).map(({ a, r, next }) => {
              const pct = percent(r.overall);
              return (
                <li key={a.id} className="ap-ov-app">
                  <span className="ap-ov-app__body">
                    <Link to={`/applications/${a.id}`} className="ap-ov-app__title">
                      {a.labelSnapshot}
                    </Link>
                    <span className="ap-ov-app__meta num">{next ? `Next official date ${formatIsoDate(next.localDate)}` : "No upcoming official date"}</span>
                  </span>
                  <StatusIndicator tone={STAGE_TONE[a.stage]}>{STAGE_LABEL[a.stage]}</StatusIndicator>
                  <span className="ap-ov-app__ready">
                    <span className="ap-meter" aria-hidden="true">
                      <span style={{ width: `${pct ?? 0}%` }} />
                    </span>
                    <span className="ap-ov-app__readytext num">{pct === null ? "No preparation items yet" : `${r.overall.done} of ${r.overall.total} items ready`}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Region>

      <Region
        id="ov-short"
        title="Shortlist"
        action={
          compareCount >= 2 ? (
            <RegionLink to="/compare">Compare {compareCount}</RegionLink>
          ) : shortlist.length > 0 ? (
            <RegionLink to="/shortlist">Shortlist</RegionLink>
          ) : undefined
        }
      >
        {shortlist.length === 0 ? (
          <p className="ap-ov-empty">
            Nothing shortlisted yet. Use “Shortlist” on a <Link to="/programmes">programme</Link> or <Link to="/scholarships">scholarship</Link> to keep it here.
          </p>
        ) : (
          <ul role="list" className="ap-ov-rows">
            {shortlist.slice(0, 5).map(({ s, cat }) => (
              <li key={s.id} className="ap-ov-short">
                <span className="ap-ov-short__icon" aria-hidden="true">
                  {s.kind === "programme" ? <GraduationCap size={16} /> : <Bookmark size={16} />}
                </span>
                <span className="ap-ov-short__body">
                  {cat ? (
                    <Link to={`/${s.kind === "programme" ? "programmes" : "scholarships"}/${s.opportunityId}`} className="ap-ov-short__title">
                      {cat.name}
                    </Link>
                  ) : (
                    <span className="ap-ov-short__title">{s.labelSnapshot}</span>
                  )}
                  <span className="ap-ov-short__meta">
                    {s.kind === "programme" ? "Programme" : "Scholarship"} · {cat?.sub ?? "no longer in the catalogue; kept"}
                  </span>
                </span>
                {s.compare && s.kind === "programme" && (
                  <span className="ap-ov-short__flag">
                    <GitCompareArrows size={14} aria-hidden="true" /> In comparison
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {shortlist.length > 5 && (
          <p className="ap-ov-note num">
            {shortlist.length - 5} more on your <Link to="/shortlist">shortlist</Link>.
          </p>
        )}
      </Region>
    </div>
  );
}

/** First visit: what the planner is for, in four steps. Nothing is added for the visitor. */
function Onboarding() {
  return (
    <section className="ap-panel ap-onboard" aria-labelledby="onboard-title">
      <h2 id="onboard-title" className="ap-ov-region__title">
        Start your own planner
      </h2>
      <p className="ap-ov-lede">Your planner is empty and stays in this browser. Nothing is added for you, and nothing is sent anywhere.</p>
      <ol className="ap-onboard__steps">
        <li>
          <span className="ap-onboard__icon" aria-hidden="true">
            <GraduationCap size={18} />
          </span>
          <span>
            <Link to="/programmes">Explore programmes</Link> and shortlist the ones you are considering.
          </span>
        </li>
        <li>
          <span className="ap-onboard__icon" aria-hidden="true">
            <CalendarDays size={18} />
          </span>
          <span>
            Their official dates then appear here and in the <Link to="/calendar?view=agenda">calendar</Link>, as each source published them.
          </span>
        </li>
        <li>
          <span className="ap-onboard__icon" aria-hidden="true">
            <ClipboardList size={18} />
          </span>
          <span>Start an application record from “My plan” on a programme or scholarship page to track requirements, referees and costs.</span>
        </li>
        <li>
          <span className="ap-onboard__icon" aria-hidden="true">
            <UserRound size={18} />
          </span>
          <span>
            Optionally add your <Link to="/settings/profile">profile</Link> to review eligibility area by area.
          </span>
        </li>
        <li>
          <span className="ap-onboard__icon" aria-hidden="true">
            <DatabaseBackup size={18} />
          </span>
          <span>
            Save a <Link to="/settings/backup">backup</Link> regularly, or restore one you already have.
          </span>
        </li>
      </ol>
    </section>
  );
}
