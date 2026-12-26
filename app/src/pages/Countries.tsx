import { useMemo } from "react";
import { Link } from "react-router-dom";
import { GitCompareArrows, X } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { useQueryState } from "../hooks/useQueryState";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { SearchInput } from "../components/SearchInput";
import { CountryFlag } from "../components/ui/CountryFlag";
import { ToggleChip } from "../components/ui/FilterChip";
import { DataTable } from "../components/ui/DataTable";
import type { Column } from "../components/ui/DataTable";
import { NoResults } from "../components/discover/NoResults";
import { formatIsoDate } from "../data/dates";
import { COUNTRY_TOPIC_LABEL, CORE_TOPICS, countryCounts, countrySummaries } from "../data/countryIntel";
import type { CountrySummary } from "../data/countryIntel";
import type { CountryTopic } from "../types/explorer";

/** A count the research did not record reads "not counted", never 0 (unknown stays unknown). */
const countOf = (n: number | undefined, noun: string) => (typeof n === "number" ? `${n} ${noun}` : `${noun}: not counted`);

const MAX_COMPARE = 4;
const COMPARE_TOPICS: CountryTopic[] = ["costs", "funds", "visa", "work", "postStudy", "skilled", "residence", "policy"];

const located = (c: CountrySummary) => c.singleCountry.length > 0 || c.multiCountry.length > 0;

/** AP-08 countries as one searchable, sortable table with links into filtered discovery, and a side-by-side comparison
 * of verified country facts (no ranking). Multi-country programmes are counted separately, never under one country. */
export function Countries() {
  const state = useExplorerData();
  const qs = useQueryState();
  // Phones get hairline rows instead of a five-column table (no sideways scrolling); the cells are the same.
  const isPhone = useMediaQuery("(max-width: 767px)");
  const summaries = useMemo(() => (state.status === "ready" ? countrySummaries(state.data) : []), [state]);
  const compare = qs
    .list("compare")
    .flatMap((v) => v.split(","))
    .filter((n) => summaries.some((s) => s.name === n))
    .slice(0, MAX_COMPARE);
  const query = qs.text("q");
  const factsOnly = qs.flag("facts");
  const destOnly = qs.flag("dest");

  const setCompare = (names: string[]) => qs.update({ compare: names.length ? names.join(",") : null });
  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  const columns: Column<CountrySummary>[] = [
    {
      key: "name",
      header: "Country",
      rowHeader: true,
      sortValue: (c) => c.name.toLowerCase(),
      cell: (c) => (
        <Link to={`/countries/${encodeURIComponent(c.name)}`} className="ap-dx-ctable__name">
          <CountryFlag label={c.name} />
        </Link>
      ),
    },
    {
      key: "programmes",
      header: "Programmes",
      sortValue: (c) => c.singleCountry.length,
      cell: (c) => (
        <span className="ap-dx-ctable__cell">
          {c.singleCountry.length > 0 ? (
            <Link to={`/programmes?country=${encodeURIComponent(c.name)}`} className="num">
              {c.singleCountry.length} programme
              {c.singleCountry.length === 1 ? "" : "s"}
            </Link>
          ) : (
            <span className="ap-muted-line">No single-country programme</span>
          )}
          {c.multiCountry.length > 0 && (
            <span className="ap-dx-ctable__sub num">
              +{c.multiCountry.length} multi-country programme
              {c.multiCountry.length === 1 ? "" : "s"} with a study location here
            </span>
          )}
          {c.sportsRelevant > 0 && <span className="ap-dx-ctable__sub num">{c.sportsRelevant} with a documented sports pathway</span>}
        </span>
      ),
    },
    {
      key: "scholarships",
      header: "Scholarships",
      sortValue: (c) => c.scholarshipIds.length,
      cell: (c) =>
        c.scholarshipIds.length > 0 ? (
          <Link to={`/scholarships?country=${encodeURIComponent(c.name)}`} className="num">
            {c.scholarshipIds.length} scheme
            {c.scholarshipIds.length === 1 ? "" : "s"}
          </Link>
        ) : (
          <span className="ap-muted-line">None catalogued</span>
        ),
    },
    {
      key: "facts",
      header: "Verified country facts",
      sortValue: (c) => c.factCount,
      cell: (c) => {
        const range = c.profile?.verifiedRange;
        if (!c.factCount) return <span className="ap-muted-line">No country research captured yet</span>;
        return (
          <span className="ap-dx-ctable__cell">
            <span className="num">{c.factCount} verified country facts</span>
            {range && (
              <span className="ap-dx-ctable__sub num">
                Checked {formatIsoDate(range[0])}
                {range[0] !== range[1] ? `–${formatIsoDate(range[1])}` : ""}
              </span>
            )}
            {c.missingCore.length > 0 && (
              <span className="ap-dx-ctable__sub">Gaps: {c.missingCore.map((t) => COUNTRY_TOPIC_LABEL[t].toLowerCase()).join(", ")}</span>
            )}
          </span>
        );
      },
    },
    {
      key: "compare",
      header: "Compare",
      cell: (c) => {
        const on = compare.includes(c.name);
        return (
          <button
            type="button"
            className="ap-btn ap-btn--ghost ap-btn--sm ap-dx-compare"
            aria-pressed={on}
            data-on={on ? "true" : undefined}
            disabled={!on && compare.length >= MAX_COMPARE}
            onClick={() => setCompare(on ? compare.filter((n) => n !== c.name) : [...compare, c.name])}
          >
            <span className="ap-btn__icon" aria-hidden="true">
              <GitCompareArrows size={16} />
            </span>
            {on ? "Remove from comparison" : "Compare"} <span className="visually-hidden">{c.name}</span>
          </button>
        );
      },
    },
  ];
  const counts = countryCounts(state.data, summaries);
  const selected = compare.map((n) => summaries.find((s) => s.name === n)!);
  const research = new Map((state.data.researchCountries ?? []).map((r) => [r.country, r]));
  const researchOnly = (state.data.researchCountries ?? []).filter((r) => !summaries.some((s) => s.name === r.country));

  const q = query.trim().toLowerCase();
  const bySearch = summaries.filter((c) => !q || c.name.toLowerCase().includes(q));
  const rows = bySearch.filter((c) => (!factsOnly || c.factCount > 0) && (!destOnly || located(c)));
  const factsCount = bySearch.filter((c) => (!destOnly || located(c)) && c.factCount > 0).length;
  const destCount = bySearch.filter((c) => (!factsOnly || c.factCount > 0) && located(c)).length;
  const active = (q ? 1 : 0) + (factsOnly ? 1 : 0) + (destOnly ? 1 : 0);
  const clearAll = () => qs.update({ q: null, facts: null, dest: null });

  return (
    <div className="ap-page ap-dx-page ap-countries-page">
      <div className="ap-page__header ap-dx-header">
        <h1 className="ap-page__title">Countries</h1>
        <p className="ap-page__lede">
          Countries in the catalogue with their programmes, scholarships and verified country facts. Programmes that span several countries are counted
          separately and never assigned to a single country.
        </p>
      </div>

      {selected.length > 0 && (
        <section className="ap-panel ap-dx-ccompare" aria-labelledby="ccompare-title">
          <div className="ap-panel__header">
            <h2 id="ccompare-title" className="ap-panel__title">
              Compare countries ({selected.length} of {MAX_COMPARE})
            </h2>
            <button type="button" className="ap-linkbtn" onClick={() => setCompare([])}>
              Clear comparison
            </button>
          </div>
          {selected.length < 2 && <p className="ap-muted-line">Add at least one more country with “Compare” in the table.</p>}
          <div className="ap-table-wrap ap-compare" data-count={selected.length} tabIndex={0} role="region" aria-label="Country comparison, scrollable">
            <table className="ap-table">
              <caption className="visually-hidden">Country comparison</caption>
              <thead>
                <tr>
                  <th scope="col" className="ap-compare__corner">
                    Topic
                  </th>
                  {selected.map((c) => (
                    <th key={c.name} scope="col">
                      <span className="ap-compare__head">
                        <Link to={`/countries/${encodeURIComponent(c.name)}`}>{c.name}</Link>
                        <button
                          type="button"
                          className="ap-iconlink"
                          aria-label={`Remove ${c.name} from comparison`}
                          onClick={() => setCompare(compare.filter((n) => n !== c.name))}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Programmes (single country)</th>
                  {selected.map((c) => (
                    <td key={c.name}>
                      <span className="num">{c.singleCountry.length}</span> <span className="ap-muted-line num">+{c.multiCountry.length} multi-country</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Scholarship schemes</th>
                  {selected.map((c) => (
                    <td key={c.name} className="num">
                      {c.scholarshipIds.length}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Teaching languages (catalogued programmes)</th>
                  {selected.map((c) => (
                    <td key={c.name}>
                      {c.teachingLanguages.exact.length || c.teachingLanguages.recorded.length ? (
                        <>
                          {c.teachingLanguages.exact.map(([l, n]) => `${l}: ${n}`).join(" · ")}
                          {c.teachingLanguages.recorded.length > 0 && (
                            <span className="ap-muted-line">
                              {c.teachingLanguages.exact.length ? " · " : ""}
                              {c.teachingLanguages.recorded.reduce((n, [, k]) => n + k, 0)} with other recorded wording
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="ap-cell-unknown">Not captured</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Country research</th>
                  {selected.map((c) => {
                    const r = research.get(c.name);
                    return (
                      <td key={c.name}>
                        {r ? (
                          <>
                            {countOf(r.counts.routes, "routes")} · {countOf(r.counts.policyChanges, "policy changes")} ·{" "}
                            {countOf(r.counts.vacancies, "vacancy examples")}{" "}
                            <Link to={`/countries/${encodeURIComponent(c.name)}#country-research`} className="ap-muted-line">
                              details
                            </Link>
                          </>
                        ) : (
                          <span className="ap-cell-unknown">Not researched</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                {COMPARE_TOPICS.map((t) => (
                  <tr key={t}>
                    <th scope="row">{COUNTRY_TOPIC_LABEL[t]}</th>
                    {selected.map((c) => {
                      const facts = c.profile?.topics[t] ?? [];
                      return (
                        <td key={c.name}>
                          {facts.length === 0 ? (
                            <span className="ap-cell-unknown">Not captured</span>
                          ) : (
                            <>
                              <p className="ap-compare__fact">{facts[0].text}</p>
                              {facts.length > 1 && (
                                <Link to={`/countries/${encodeURIComponent(c.name)}#topic-${t}`} className="ap-muted-line">
                                  +{facts.length - 1} more statement
                                  {facts.length === 2 ? "" : "s"}
                                </Link>
                              )}
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="ap-panel__note">
            Each cell quotes the first recorded statement; open the country profile for every statement, its source and date. Amounts stay in their own
            currency. Core topics checked for gaps: {CORE_TOPICS.map((t) => COUNTRY_TOPIC_LABEL[t].toLowerCase()).join(", ")}.
          </p>
        </section>
      )}

      <section className="ap-dx__results" aria-label="Countries">
        <div className="ap-dx-ctools">
          <SearchInput
            id="country-search"
            label="Search countries"
            placeholder="Search countries"
            value={query}
            onChange={(v) => qs.update({ q: v || null })}
          />
          <div className="ap-dx-ctools__filters" role="group" aria-label="Filter countries">
            <ToggleChip pressed={destOnly} onChange={(v) => qs.update({ dest: v })}>
              Study destinations <span className="num ap-muted-line">{destCount}</span>
            </ToggleChip>
            <ToggleChip pressed={factsOnly} onChange={(v) => qs.update({ facts: v })}>
              With verified facts <span className="num ap-muted-line">{factsCount}</span>
            </ToggleChip>
          </div>
        </div>
        <div className="ap-dx-bar">
          <p className="ap-dx-bar__count num" role="status" aria-live="polite">
            {rows.length === summaries.length ? `${summaries.length} countries` : `${rows.length} of ${summaries.length} countries`}
          </p>
          {active > 0 && (
            <button type="button" className="ap-linkbtn" onClick={clearAll}>
              Clear all
            </button>
          )}
        </div>
        {rows.length === 0 ? (
          <NoResults
            title="No country matches"
            noun="countries"
            suggestion={
              q && (factsOnly || destOnly) && bySearch.length === 0
                ? null
                : factsOnly || destOnly
                  ? {
                      label: factsOnly ? "With verified facts" : "Study destinations",
                      count: bySearch.length,
                    }
                  : null
            }
            onRemoveSuggestion={() => qs.update({ facts: null, dest: null })}
            onClearAll={clearAll}
          />
        ) : isPhone ? (
          <ul role="list" className="ap-dx-list ap-dx-crows" aria-label="Countries in the catalogue">
            {rows.map((c) => {
              const cell = (key: string) => columns.find((col) => col.key === key)!.cell(c);
              return (
                <li key={c.name} className="ap-dx-list__item ap-dx-crow">
                  <div className="ap-dx-crow__head">
                    {cell("name")}
                    {cell("compare")}
                  </div>
                  <dl className="ap-dx-crow__facts">
                    {(["programmes", "scholarships", "facts"] as const).map((key) => (
                      <div key={key} className="ap-dx-fact">
                        <dt>{columns.find((col) => col.key === key)!.header}</dt>
                        <dd>{cell(key)}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="ap-dx-ctable">
            <DataTable caption="Countries in the catalogue" captionHidden columns={columns} rows={rows} rowKey={(c) => c.name} />
          </div>
        )}
        <dl className="ap-dx-figures" aria-label="What the country figures count">
          <div>
            <dt>Countries shown</dt>
            <dd className="ap-dx-figures__value num">{counts.cards}</dd>
            <dd className="ap-dx-figures__note">named by a programme, scholarship or country record</dd>
          </div>
          <div>
            <dt>Study destinations</dt>
            <dd className="ap-dx-figures__value num">
              {counts.studyDestinations} <span className="ap-dx-figures__of">of {counts.cards}</span>
            </dd>
            <dd className="ap-dx-figures__note">
              {counts.referenceOnly.length > 0 ? `no programme located in ${counts.referenceOnly.join(", ")}` : "every country has a programme location"}
            </dd>
          </div>
          <div>
            <dt>Country records</dt>
            <dd className="ap-dx-figures__value num">
              {counts.profiles} <span className="ap-dx-figures__of">of {counts.cards}</span>
            </dd>
            <dd className="ap-dx-figures__note">{counts.withFacts} with verified facts; the rest await research</dd>
          </div>
          <div>
            <dt>Multi-country programmes</dt>
            <dd className="ap-dx-figures__value num">{counts.multiCountryProgrammes}</dd>
            <dd className="ap-dx-figures__note">joint degrees, consortia and multi-country mobility tracks</dd>
          </div>
        </dl>
        <p className="ap-dx-note">
          Country facts are shown word for word from official or recorded sources with their check dates. Rules change; confirm with the authority before
          acting. Nothing here ranks countries or promises a job, residence permit, permanent residence or citizenship.
        </p>
      </section>

      {researchOnly.length > 0 && (
        <section className="ap-dx-section" aria-labelledby="research-only-title">
          <h2 id="research-only-title" className="ap-dx-section__title">
            Country research without catalogue programmes
          </h2>
          <p className="ap-dx-section__lede">Researched for work and residence context. No programme or scheme in the catalogue is located there.</p>
          <ul role="list" className="ap-dx-rows">
            {researchOnly.map((r) => (
              <li key={r.iso} className="ap-dx-rows__item">
                <Link to={`/countries/${encodeURIComponent(r.country)}`}>
                  <CountryFlag label={r.country} />
                </Link>
                <span className="ap-muted-line num">
                  {countOf(r.counts.routes, "routes")} · {countOf(r.counts.policyChanges, "policy changes")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
