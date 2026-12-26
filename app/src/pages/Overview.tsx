import { useMemo } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, CalendarDays, ChevronRight, GraduationCap, Info, ListChecks, Search } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { DeadlineItem } from "../components/DeadlineItem";
import { formatIsoDate } from "../data/dates";
import { CoverageBars } from "../components/CoverageBars";
import { catalogueStats, coverageMix, isoToday, upcomingDeadlines } from "../data/catalogue";
import { buildContextIndex } from "../data/deadlines";
import { programmeFacets } from "../data/programmeFilters";
import { facetCounts } from "../data/filtering";
import type { AppShellContext } from "../layouts/AppShell";
import { PersonalDashboard } from "../components/planner/PersonalDashboard";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { usePlanner } from "../planner/plannerContext";
import { recordCount } from "../planner/types";
import { WelcomeHero } from "../components/brand/WelcomeHero";
import { openSearch } from "../components/search/openSearch";
import { agendaHeadline, myOfficialDates, overviewAgenda } from "../data/workspaceView";
import { OverviewWeek } from "../components/workspace/OverviewWeek";

const DEADLINE_LIMIT = 10;

function StatTile({ label, value, context }: { label: string; value: number | null; context: string }) {
  return (
    <div className="ap-stat">
      <dt className="ap-stat__label">{label}</dt>
      <dd className="ap-stat__value">{value === null ? <span aria-label="Not in this snapshot">—</span> : value.toLocaleString("en-GB")}</dd>
      <dd className="ap-stat__context">{context}</dd>
    </div>
  );
}

export function Overview() {
  const state = useExplorerData();
  const { privateOverlay } = useOutletContext<AppShellContext>();
  // The real current date (not the snapshot date): "days remaining" and "upcoming" are always relative to today.
  const today = isoToday();
  const planner = usePlannerIndex();
  // AP-09.1D: the catalogue overview sits below the personal area, which appears once browser storage opens. Holding
  // it until then avoids painting it high and pushing it down (a 0.12 layout shift under load).
  const plannerSettled = usePlanner().status !== "loading";
  // Once the visitor has their own records, the personal agenda leads and catalogue information folds away.
  const hasRecords = !!planner && recordCount(planner.data) > 0;

  const derived = useMemo(() => {
    if (state.status !== "ready") return null;
    const data = state.data;
    const facets = programmeFacets(data);
    return {
      stats: catalogueStats(data),
      mix: coverageMix(data),
      programmeCounts: facetCounts(data.programmes, facets, {}, "funding"),
      upcoming: upcomingDeadlines(data, today, DEADLINE_LIMIT),
      context: buildContextIndex(data),
      totalUpcoming: data.deadlines ? data.deadlines.filter((e) => e.localDate >= today).length : null,
    };
  }, [state, today]);

  const personal = useMemo(() => {
    if (state.status !== "ready" || !planner || !hasRecords) return null;
    const agenda = overviewAgenda(state.data, planner.data, today);
    const next = myOfficialDates(state.data, planner.data, today, 1).items[0] ?? null;
    return { agenda, next };
  }, [state, planner, hasRecords, today]);

  if (state.status === "loading") return <LoadingState cards={4} />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  const { stats, mix, programmeCounts, upcoming, context, totalUpcoming } = derived!;
  const researchedPct = stats.programmes ? Math.round((stats.researchedInDepth / stats.programmes) * 100) : 0;

  return (
    <div className="ap-page ap-overview">
      {personal ? (
        <WelcomeHero
          compact
          kicker="Overview"
          title={agendaHeadline(personal.agenda)}
          aside={<OverviewWeek agenda={personal.agenda} today={today} />}
          actions={
            <>
              <Link to="/calendar?view=agenda&mine=1" className="ap-btn ap-btn--hero">
                <span className="ap-btn__icon" aria-hidden="true">
                  <CalendarDays size={16} />
                </span>
                My calendar
              </Link>
              <Link to="/tasks" className="ap-btn ap-btn--hero-ghost">
                <span className="ap-btn__icon" aria-hidden="true">
                  <ListChecks size={16} />
                </span>
                Tasks
              </Link>
            </>
          }
        >
          <p className="num">
            {personal.next
              ? `Your next official date: ${personal.next.obligation.toLowerCase()} for ${personal.next.title}, ${formatIsoDate(personal.next.date)} (${personal.next.days === 0 ? "today" : personal.next.days === 1 ? "tomorrow" : `in ${personal.next.days} days`}).`
              : "None of your shortlisted or applied opportunities has an upcoming official date in this snapshot."}
          </p>
          <p className="ap-hero__meta num">
            Catalogue snapshot {formatIsoDate(state.data.snapshotDate)} · days counted from today, {formatIsoDate(today)} · your planner stays in this browser
          </p>
        </WelcomeHero>
      ) : (
        <WelcomeHero
          kicker="Overview"
          title="Bridge to your future"
          actions={
            <>
              <Link to="/programmes" className="ap-btn ap-btn--hero">
                <span className="ap-btn__icon" aria-hidden="true">
                  <GraduationCap size={16} />
                </span>
                Explore programmes
              </Link>
              <button type="button" className="ap-btn ap-btn--hero-ghost" onClick={openSearch}>
                <span className="ap-btn__icon" aria-hidden="true">
                  <Search size={16} />
                </span>
                Search the catalogue
                <kbd className="ap-kbd ap-kbd--hero" aria-hidden="true">
                  Ctrl K
                </kbd>
              </button>
            </>
          }
        >
          <p className="num">
            {stats.programmes.toLocaleString("en-GB")} researched postgraduate programmes and {(stats.scholarships ?? 0).toLocaleString("en-GB")} scholarship schemes
            across {stats.countries} countries, with each fact linked to the official source it came from. What you plan stays in this browser.
          </p>
          <p className="ap-hero__meta num">
            Catalogue snapshot {formatIsoDate(state.data.snapshotDate)} · deadlines counted from today, {formatIsoDate(today)}
          </p>
        </WelcomeHero>
      )}

      {privateOverlay.result.status === "ready" && (
        <div className="ap-callout" data-tone="accent" role="status">
          <span className="ap-callout__icon" aria-hidden="true">
            <Info size={18} />
          </span>
          <div className="ap-callout__body">
            <p className="ap-callout__title">Personal file loaded for this session</p>
            <p className="ap-callout__text">
              {privateOverlay.result.overlay.programmes.length} programme assessment(s) are held in memory only. Nothing was
              uploaded, and they are forgotten when you reload. <Link to="/settings/data">Manage in Data &amp; privacy</Link>
            </p>
          </div>
        </div>
      )}

      <PersonalDashboard data={state.data} today={today} />

{plannerSettled && (
      <details className="ap-catalogue-summary ap-ov-catalogue" open={hasRecords ? undefined : true}>
        <summary>
          <ChevronRight size={18} className="ap-ov-catalogue__chev" aria-hidden="true" />
          <span className="ap-catalogue-summary__title">Catalogue overview</span>
          <span className="ap-muted-line num">
            {stats.programmes} programmes · {stats.scholarships ?? 0} scholarship schemes · {totalUpcoming ?? 0} upcoming official dates
          </span>
        </summary>
        <section className="ap-panel ap-band" aria-labelledby="band-title">
          <h2 id="band-title" className="visually-hidden">
            Catalogue at a glance
          </h2>
          <dl className="ap-band__stats">
            <StatTile label="Programmes" value={stats.programmes} context="postgraduate programmes catalogued" />
            <StatTile label="Institutions" value={stats.institutions} context="universities, schools and consortia" />
            <StatTile label="Scholarships" value={stats.scholarships} context="funding schemes, not individual awards" />
            <StatTile label="Funding relationships" value={stats.fundingLinks} context="programme–scheme links, not awards" />
            <StatTile label="Study destinations" value={stats.countries} context={`countries with a programme location; ${stats.multiCountry} programmes span several`} />
            <StatTile label="Researched in depth" value={stats.researchedInDepth} context={`of ${stats.programmes} programmes (${researchedPct}%)`} />
          </dl>
          <p className="ap-band__footnote">
            <span className="num">Researched in depth: {stats.researchedInDepth} of {stats.programmes}</span> programmes have had
            their requirements and funding checked against official sources; the rest hold basic facts only. Research depth is not an
            eligibility assessment. A scholarship is a scheme; a relationship links a scheme to a programme; neither is an award.
          </p>
        </section>

        <div className="ap-overview-grid">
          <section className="ap-panel" aria-labelledby="deadlines-title">
            <div className="ap-panel__header">
              <div>
                <h2 id="deadlines-title" className="ap-panel__title">
                  Next catalogue deadlines
                </h2>
                <p className="ap-panel__subtitle">
                  {totalUpcoming === null
                    ? "This snapshot has no deadline calendar."
                    : `The ${Math.min(DEADLINE_LIMIT, upcoming.length)} soonest of ${totalUpcoming} upcoming dates, as published by each source.`}
                </p>
              </div>
              {totalUpcoming !== null && (
                <Link to="/calendar?view=agenda" className="ap-btn ap-btn--secondary ap-btn--sm">
                  <span className="ap-btn__icon" aria-hidden="true">
                    <CalendarDays size={16} />
                  </span>
                  View calendar
                </Link>
              )}
            </div>
            {upcoming.length === 0 ? (
              <p className="ap-panel__empty">No upcoming deadlines in this snapshot.</p>
            ) : (
              <ol role="list" className="ap-deadlines">
                {upcoming.map((e) => (
                  <li key={e.id}>
                    <DeadlineItem
                      event={e}
                      context={context(e)}
                      today={today}
                      renderTitle={(title) => (
                        <Link to={`/calendar?view=agenda&event=${encodeURIComponent(e.id)}`} className="ap-deadline__open">
                          {title}
                        </Link>
                      )}
                    />
                  </li>
                ))}
              </ol>
            )}
            <p className="ap-panel__note">
              Times are shown in the zone each source published. Open a deadline to see it in your own time zone, the funding round
              and every source. Dates without a published time are never given one.
            </p>
          </section>

          <section className="ap-panel" aria-labelledby="coverage-title">
            <div className="ap-panel__header">
              <div>
                <h2 id="coverage-title" className="ap-panel__title">
                  What linked funding routes cover
                </h2>
                <p className="ap-panel__subtitle">
                  Each bar counts programme–scholarship relationships, not programmes: a programme with several routes is counted once per
                  route. The programme column counts each programme once; select a category to see them.
                </p>
              </div>
            </div>
            {mix ? (
              <CoverageBars mix={mix} programmeCounts={programmeCounts} linkFor={(key) => `/programmes?funding=${key}`} />
            ) : (
              <p className="ap-panel__empty">This snapshot has no funding links.</p>
            )}
            <p className="ap-panel__note">
              Coverage describes what a route can pay for. It does not mean the route is open, that an applicant qualifies, or that an
              award is made. “Tuition and living costs” does not establish that the living support covers all costs.
            </p>
            <Link to="/programmes" className="ap-panel__cta">
              Explore programmes <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>

          {state.data.researchCoverage && (
            <section className="ap-panel" aria-labelledby="research-coverage-title">
              <h2 id="research-coverage-title" className="ap-panel__title">
                Research evidence
              </h2>
              <p className="ap-panel__subtitle">Detailed requirements, costs, deadlines, country and research evidence, loaded per programme when opened.</p>
              <dl className="ap-kv">
                <div className="ap-kv__row">
                  <dt>Programmes with research detail</dt>
                  <dd className="num">
                    {state.data.researchCoverage.programmesWithResearch} of {stats.programmes}
                  </dd>
                </div>
                <div className="ap-kv__row">
                  <dt>Schemes with research detail</dt>
                  <dd className="num">{state.data.researchCoverage.scholarshipsWithResearch}</dd>
                </div>
                <div className="ap-kv__row">
                  <dt>Countries with immigration and employment research</dt>
                  <dd className="num">{state.data.researchCoverage.countriesWithResearch}</dd>
                </div>
                <div className="ap-kv__row">
                  <dt>Research and sports evidence items</dt>
                  <dd className="num">{state.data.researchCoverage.researchItems}</dd>
                </div>
              </dl>
              <p className="ap-panel__note">Coverage counts what was researched. A programme without research detail is a research gap, not a negative finding.</p>
              <Link to="/research" className="ap-panel__cta">
                Research and sports evidence <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </section>
          )}
        </div>
      </details>
      )}
    </div>
  );
}
