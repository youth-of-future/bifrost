import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useExplorerData } from "../hooks/useExplorerData";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { Gap } from "../components/FactList";
import { ClaimBody } from "../components/ClaimBody";
import { CountryResearch } from "../components/research/CountryResearch";
import { ExpandableList } from "../components/ui/ExpandableList";
import { CountryFlag } from "../components/ui/CountryFlag";
import { EvidencePopover } from "../components/ui/EvidencePopover";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { KeyFactsStrip, KvRow, KvRows, NotCaptured, OnThisPage, ProfileHeader, ProfileLayout, ProfilePage, ProfileSection, SectionLink, SubHeading } from "../components/profile/ProfileShell";
import type { TocEntry } from "../components/profile/ProfileShell";
import { useSectionDeepLink } from "../components/profile/sectionNav";
import { evidenceStatus } from "../data/evidence";
import { formatIsoDate } from "../data/dates";
import { attributeLabel } from "../data/attributes";
import { COUNTRY_TOPIC_LABEL, COUNTRY_TOPIC_ORDER, CORE_TOPICS, STALE_AFTER_DAYS, isStale, summaryFor } from "../data/countryIntel";
import { DISCIPLINE_LABEL } from "../data/insights";
import { SPORTS_RELEVANCE_LABEL, sportsRelevanceValue } from "../data/sports";
import { countryKeyFacts } from "../data/profileView";
import type { CountryFact, ResearchCountrySummary } from "../types/explorer";

/** Which kind of statement a fact is, from fields the data already records: an official source quoted word for word,
 * a secondary source, or a public summary of a longer passage. Only the visual weight differs; every label stays. */
function factBasis(f: CountryFact): "official" | "secondary" | "summary" {
  if (f.textBasis === "public-summary") return "summary";
  return f.tier === "current-secondary" ? "secondary" : "official";
}

function FactItem({ f, snapshot, context }: { f: CountryFact; snapshot: string; context: string }) {
  const status = evidenceStatus(f.class);
  return (
    <li className="ap-fact" data-basis={factBasis(f)}>
      <div className="ap-fact__head">
        <span className="ap-fact__attr">{attributeLabel(f.attribute)}</span>
        {f.appliesTo && <span className="ap-fact__scope">{f.appliesTo}</span>}
        {f.tier === "current-secondary" && <StatusIndicator tone="caution">Secondary source</StatusIndicator>}
        {isStale(f, snapshot) && <StatusIndicator tone="caution">Check date over {STALE_AFTER_DAYS} days old</StatusIndicator>}
      </div>
      <ClaimBody text={f.text} attribute={f.attribute} textBasis={f.textBasis} />
      <div className="ap-fact__meta">
        <StatusIndicator tone={status.tone} variant="inline">
          {status.label}
        </StatusIndicator>
        {f.amount && (
          <span className="num">
            {f.currency ? `${f.currency} ` : ""}
            {f.amount}
            {f.unit ? ` ${f.unit}` : ""}
          </span>
        )}
        {f.period && <span>{f.period}</span>}
        <EvidencePopover evidenceClass={f.class} sourceUrls={f.sourceUrl ? [f.sourceUrl] : []} verifiedOn={f.verifiedOn} claimIds={[f.claimId]} context={`${context}: ${attributeLabel(f.attribute)}`} />
      </div>
    </li>
  );
}

const FACTS_VISIBLE = 3;

/** Statements of one topic. Short topics show every statement; a long one shows the first few and keeps the rest in
 * a native disclosure that says how many it holds (everything stays in the page and in find-in-page). */
function CountryFacts({ facts, snapshot, context }: { facts: CountryFact[]; snapshot: string; context: string }) {
  return (
    <ExpandableList
      className="ap-facts"
      noun="statements"
      visible={facts.length > FACTS_VISIBLE + 1 ? FACTS_VISIBLE : facts.length}
      items={facts.map((f) => (
        <FactItem key={`${f.claimId}-${f.attribute}`} f={f} snapshot={snapshot} context={context} />
      ))}
    />
  );
}

const LEGAL_ROUTE_TOPICS = new Set(["postStudy", "skilled", "residence"]);

/** Said once per page, in one place (not a banner per section). */
function CountryNotice() {
  return (
    <p className="ap-prof__caveat">
      Statements are quoted from the recorded sources with their check dates. Immigration and work rules change often; confirm with the official authority.
      Nothing here guarantees a job, a residence permit, permanent residence or citizenship, and countries are not ranked.
    </p>
  );
}

function ResearchSection({ research }: { research: ResearchCountrySummary }) {
  return (
    <ProfileSection id="country-research" title="Immigration and work research" className="ap-countryprofile__research">
      <p className="ap-psec__note ap-psec__note--lead">
        Immigration routes, residence, policy changes and employment evidence, each with its own source and check date. Current, enacted-future, proposed,
        historical and conflicting rules are labelled separately.
      </p>
      <CountryResearch summary={research} />
    </ProfileSection>
  );
}

/** AP-08 country profile in the AP-09.1D template: key facts (currency, costs, proof of funds, visa, work and routes after
 * graduation, with check dates), "On this page", topic sections quoted word for word with sources, the catalogue's
 * programmes and schemes for the country, and explicit gaps. Multi-country programmes are listed apart. */
export function CountryProfile() {
  const { name: raw = "" } = useParams();
  const name = decodeURIComponent(raw);
  const state = useExplorerData();
  const ready = state.status === "ready";
  useSectionDeepLink("country", ready);
  const summary = useMemo(() => {
    if (state.status !== "ready") return null;
    const profile = (state.data.countryProfiles ?? []).find((c) => c.name === name) ?? null;
    const s = summaryFor(state.data, name, profile);
    return s.profile || s.singleCountry.length || s.multiCountry.length || s.scholarshipIds.length ? s : null;
  }, [state, name]);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  const research = (state.data.researchCountries ?? []).find((r) => r.country === name) ?? null;
  const q = encodeURIComponent(name);
  const header = (sub: string) => (
    <ProfileHeader
      title={<CountryFlag label={name} />}
      titleText={name}
      meta={<p className="ap-prof__provider num">{sub}</p>}
      actions={
        <>
          {/* No button to an empty list: a research-only country (e.g. Canada) has no catalogued programmes. */}
          {(!summary || summary.singleCountry.length + summary.multiCountry.length > 0) && (
            <Link className="ap-btn ap-btn--secondary" to={`/programmes?country=${q}`}>
              Programmes in {name}
            </Link>
          )}
          {summary && summary.scholarshipIds.length > 0 && (
            <Link className="ap-btn ap-btn--ghost" to={`/scholarships?country=${q}`}>
              Scholarships
            </Link>
          )}
          <Link className="ap-btn ap-btn--ghost" to={`/countries?compare=${q}`}>
            Compare with another country
          </Link>
        </>
      }
    >
      <CountryNotice />
    </ProfileHeader>
  );

  if (!summary && research)
    return (
      <ProfilePage className="ap-prof--country ap-countryprofile">
        {header("No catalogue programmes or schemes here; country research only.")}
        <KeyFactsStrip facts={countryKeyFacts(null, research)} />
        <ProfileLayout toc={<OnThisPage entries={[{ id: "country-research", label: "Immigration and work research" }]} />}>
          <ResearchSection research={research} />
        </ProfileLayout>
      </ProfilePage>
    );
  if (!summary)
    return (
      <div className="ap-page">
        <EmptyState
          title="Country not in this catalogue snapshot"
          message={`Nothing is recorded for “${name}”.`}
          action={
            <Link className="ap-btn ap-btn--primary" to="/countries">
              All countries
            </Link>
          }
        />
      </div>
    );

  const s = summary;
  const snapshot = state.data.snapshotDate;
  const topics = COUNTRY_TOPIC_ORDER.filter((t) => s.profile?.topics[t]?.length);
  const disciplines = new Map<string, number>();
  s.singleCountry.forEach((p) => p.discipline && disciplines.set(p.discipline, (disciplines.get(p.discipline) ?? 0) + 1));
  const sports = new Map<string, number>();
  s.singleCountry.forEach((p) => {
    const v = sportsRelevanceValue(p);
    if (v !== "none") sports.set(v, (sports.get(v) ?? 0) + 1);
  });
  const stale = topics.flatMap((t) => s.profile!.topics[t]!).filter((f) => isStale(f, snapshot)).length;
  const langs = s.teachingLanguages;
  const gaps = s.factCount > 0 ? CORE_TOPICS.filter((t) => !topics.includes(t)) : [];
  const records = s.profile?.records ?? [];
  const toc: TocEntry[] = [
    { id: "country-overview", label: "At a glance" },
    ...topics.map((t) => ({ id: `topic-${t}`, label: COUNTRY_TOPIC_LABEL[t], count: s.profile!.topics[t]!.length })),
    ...(gaps.length ? [{ id: "country-gaps", label: "Not captured yet" }] : []),
    ...(research ? [{ id: "country-research", label: "Immigration and work research" }] : []),
    { id: "country-study", label: "Universities and programmes" },
    ...(records.length ? [{ id: "country-sources", label: "Sources" }] : []),
  ];

  return (
    <ProfilePage className="ap-prof--country ap-countryprofile">
      {header(
        `${s.singleCountry.length} single-country programmes · ${s.multiCountry.length} multi-country programmes with a location here · ${s.scholarshipIds.length} scholarship schemes`,
      )}

      <KeyFactsStrip facts={countryKeyFacts(s.profile, research)} />

      <ProfileLayout toc={<OnThisPage entries={toc} />}>
        <ProfileSection id="country-overview" title="At a glance">
          <div id="country-coverage">
            {s.profile && s.factCount > 0 ? (
              <p className="ap-psec__lead num">
                {s.factCount} statements from {s.profile.records.filter((r) => r.factCount).length} recorded routes or rule sets
                {s.profile.verifiedRange ? `, checked ${formatIsoDate(s.profile.verifiedRange[0])} to ${formatIsoDate(s.profile.verifiedRange[1])}` : ""}.
                {stale > 0 ? ` ${stale} have a check date more than ${STALE_AFTER_DAYS} days before the snapshot.` : ""}
              </p>
            ) : (
              <Gap>
                No verified country facts are captured for {name}
                {s.profile?.records.length ? ` (${s.profile.records.length} route record(s) exist without public statements)` : ""}. Visa, costs, work and residence
                information is a research gap, listed in the research backlog.
              </Gap>
            )}
            {s.profile && s.factCount > 0 && s.missingCore.length > 0 && (
              <Gap>Not captured for {name}: {s.missingCore.map((t) => COUNTRY_TOPIC_LABEL[t].toLowerCase()).join(", ")}. Listed in the research backlog.</Gap>
            )}
          </div>
          <KvRows>
            <KvRow label="Universities">
              <span className="num">
                {s.institutions.length ? `${s.institutions.length} with single-country programmes` : "None catalogued"}
              </span>{" "}
              {s.institutions.length > 0 && <SectionLink id="country-study">See the list</SectionLink>}
            </KvRow>
            <KvRow label="Discipline tracks">
              {disciplines.size ? [...disciplines.entries()].map(([d, n]) => `${DISCIPLINE_LABEL[d] ?? d} (${n})`).join(", ") : <NotCaptured />}
            </KvRow>
            <KvRow label="Sports relevance">
              {sports.size ? (
                <>
                  {[...sports.entries()].map(([k, n]) => `${SPORTS_RELEVANCE_LABEL[k]} (${n})`).join("; ")}{" "}
                  <Link to={`/programmes?country=${q}&sports=dedicated&sports=technical-pathway`}>Show them</Link>
                </>
              ) : (
                <span className="ap-muted-line">None recorded</span>
              )}
            </KvRow>
            <KvRow label="Local language">
              <span className="ap-muted-line">Not captured as a structured field. Local-language needs for study, work and residence are a research gap.</span>
            </KvRow>
          </KvRows>
        </ProfileSection>

        {topics.map((t) => (
          <ProfileSection
            key={t}
            id={`topic-${t}`}
            title={COUNTRY_TOPIC_LABEL[t]}
            className="ap-countryprofile__topic"
            count={
              <>
                {s.profile!.topics[t]!.length} statement{s.profile!.topics[t]!.length === 1 ? "" : "s"}
              </>
            }
          >
            {LEGAL_ROUTE_TOPICS.has(t) && (
              <p className="ap-countryprofile__routenote">A route existing in law is not a guarantee: eligibility depends on the individual case and on the rules in force when you apply.</p>
            )}
            <CountryFacts facts={s.profile!.topics[t]!} snapshot={snapshot} context={name} />
            {t === "costs" && <p className="ap-psec__note">Amounts stay in the source's currency and year. Living-cost figures are the source's own estimates or legal minimums, not a budget.</p>}
          </ProfileSection>
        ))}
        {gaps.length > 0 && (
          <ProfileSection id="country-gaps" title="Not captured yet">
            <ul role="list" className="ap-bullets">
              {gaps.map((t) => (
                <li key={t}>{COUNTRY_TOPIC_LABEL[t]}: no verified statement recorded (research gap, not “none”).</li>
              ))}
            </ul>
          </ProfileSection>
        )}

        {research && <ResearchSection research={research} />}

        <ProfileSection id="country-study" title="Universities and programmes">
          <SubHeading>Universities with single-country programmes</SubHeading>
          {s.institutions.length ? (
            <ExpandableList
              noun="universities"
              visible={8}
              className="ap-bullets ap-prof__columns"
              items={s.institutions.map(([inst, n]) => (
                <li key={inst}>
                  {inst} <span className="ap-muted-line num">· {n} programme{n === 1 ? "" : "s"}</span>
                </li>
              ))}
            />
          ) : (
            <p className="ap-muted-line">None catalogued</p>
          )}
          <SubHeading>Teaching languages</SubHeading>
          {langs.exact.length || langs.recorded.length ? (
            <div className="ap-langgroups">
              {langs.exact.length > 0 && (
                <ul role="list" className="ap-bullets">
                  {langs.exact.map(([l, n]) => (
                    <li key={l} className="num">
                      {l}: {n} programme{n === 1 ? "" : "s"}
                    </li>
                  ))}
                </ul>
              )}
              {langs.recorded.length > 0 && (
                <details className="ap-expand">
                  <summary>{langs.recorded.reduce((n, [, c]) => n + c, 0)} programmes with other recorded wording (shown as recorded)</summary>
                  <ul role="list" className="ap-bullets">
                    {langs.recorded.map(([l, n]) => (
                      <li key={l}>
                        “{l}”{n > 1 && <span className="ap-muted-line num"> ×{n}</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {langs.notCaptured > 0 && <span className="ap-langgroups__note num">{langs.notCaptured} not captured</span>}
              <span className="ap-langgroups__note">Grouped only where the record is exactly one language name; qualified wording is not merged.</span>
            </div>
          ) : (
            <NotCaptured />
          )}
          {s.multiCountry.length > 0 && (
            <>
              <SubHeading>Multi-country programmes with a study location here</SubHeading>
              <ExpandableList
                noun="programmes"
                items={s.multiCountry.map((p) => (
                  <li key={p.id}>
                    <Link to={`/programmes/${p.id}`}>{p.name}</Link> <span className="ap-muted-line">({p.countries.join(", ")})</span>
                  </li>
                ))}
              />
              <p className="ap-psec__note">Country rules apply for the time spent in {name}; a consortium programme is not assigned to one country.</p>
            </>
          )}
        </ProfileSection>

        {records.length > 0 && (
          <ProfileSection id="country-sources" title="Sources">
            <SubHeading>Recorded routes and rule sets</SubHeading>
            <ul role="list" className="ap-prof__records">
              {records.map((r) => (
                <li key={r.id}>
                  <span className="ap-prof__recordname">{r.name}</span>
                  <span className="ap-muted-line">
                    {[r.typeLabel, r.authority, r.factCount ? `${r.factCount} statements` : "no public statements"].filter(Boolean).join(" · ")}
                  </span>
                  <span className="ap-mono ap-muted-line ap-prof__recordid">{r.id}</span>
                </li>
              ))}
            </ul>
          </ProfileSection>
        )}
      </ProfileLayout>
    </ProfilePage>
  );
}
