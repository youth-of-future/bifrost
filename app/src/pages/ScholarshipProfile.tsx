import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { FactList, Gap } from "../components/FactList";
import { ClaimBody } from "../components/ClaimBody";
import { ScholarshipResearch } from "../components/research/ScholarshipResearch";
import { FundingComponents } from "../components/FundingComponents";
import { EvidencePopover } from "../components/ui/EvidencePopover";
import { CountryFlag } from "../components/ui/CountryFlag";
import { ShortlistButton } from "../components/planner/ShortlistButton";
import { KeyFactsStrip, KvRow, KvRows, NotCaptured, OnThisPage, ProfileHeader, ProfileLayout, ProfilePage, ProfileSection, SubHeading } from "../components/profile/ProfileShell";
import type { TocEntry } from "../components/profile/ProfileShell";
import { DeadlineTimeline } from "../components/profile/DeadlineTimeline";
import { SourceList } from "../components/profile/SourceList";
import { MyPlanSection, MyPlanSummary, MY_PLAN_ID } from "../components/profile/MyPlan";
import { LoadWhenNear } from "../components/profile/LoadWhenNear";
import { useSectionDeepLink } from "../components/profile/sectionNav";
import { COVERAGE_LABEL, isoToday } from "../data/catalogue";
import type { CoverageKey } from "../data/catalogue";
import { buildContextIndex, compareEvents, obligationOf } from "../data/deadlines";
import { RESEARCH_STATUS_LABEL, ROUTE_LABEL } from "../data/insights";
import { scholarshipKeyFacts } from "../data/profileView";
import type { ClaimText, ScholarshipFactArea } from "../types/explorer";
import { safeHref } from "../data/safeUrl";

const VISIBLE_CLAIMS = 3;

function ClaimItem({ c, context }: { c: ClaimText; context: string }) {
  return (
    <li className="ap-fact">
      <ClaimBody text={c.text} textBasis={c.textBasis} />
      <div className="ap-fact__meta">
        {c.intake && <span>{c.intake}</span>}
        <EvidencePopover evidenceClass={c.class} sourceUrls={c.sourceUrl ? [c.sourceUrl] : []} verifiedOn={c.verifiedOn} claimIds={[c.claimId]} context={context} />
      </div>
    </li>
  );
}

/** Source statements word for word. `fold` keeps a long list short (coverage restates itself); eligibility and
 * obligations are never folded, because they are conditions. */
function ClaimList({ claims, context, fold = false }: { claims: ClaimText[]; context: string; fold?: boolean }) {
  if (claims.length === 0) return <Gap />;
  const cut = fold && claims.length > VISIBLE_CLAIMS + 2 ? VISIBLE_CLAIMS : claims.length;
  return (
    <>
      <ul role="list" className="ap-facts">
        {claims.slice(0, cut).map((c) => (
          <ClaimItem key={c.claimId} c={c} context={context} />
        ))}
      </ul>
      {cut < claims.length && (
        <details className="ap-expand ap-facts__more">
          <summary>
            Show {claims.length - cut} more statements (all {claims.length})
          </summary>
          <ul role="list" className="ap-facts">
            {claims.slice(cut).map((c) => (
              <ClaimItem key={c.claimId} c={c} context={context} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

const AREA_TITLE: Record<ScholarshipFactArea, string> = {
  application: "How to apply",
  availability: "Availability",
  renewal: "Renewal",
  combination: "Combining with other funding",
};

/** One page per funding scheme, independent of any single programme (AP-09.1D: one scrolling page, no tabs). */
export function ScholarshipProfile() {
  const { id = "" } = useParams();
  const state = useExplorerData();
  const today = isoToday();

  const derived = useMemo(() => {
    if (state.status !== "ready") return null;
    const s = (state.data.scholarships ?? []).find((x) => x.id === id) ?? null;
    if (!s) return { s: null } as const;
    const progs = new Map(state.data.programmes.map((p) => [p.id, p]));
    const links = (state.data.fundingLinks ?? []).filter((l) => l.scholarshipId === s.id);
    const events = (state.data.deadlines ?? []).filter((e) => e.opportunityIds.includes(s.id)).sort(compareEvents);
    return { s, links, progs, events, ctx: buildContextIndex(state.data) };
  }, [state, id]);
  const tabSection = useSectionDeepLink("scholarship", !!derived?.s);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  if (!derived?.s)
    return (
      <div className="ap-page">
        <EmptyState
          title="Scheme not in this catalogue snapshot"
          message={`No scholarship with id ${id} exists in the current catalogue. Your own records that mention it are kept.`}
          action={
            <Link className="ap-btn ap-btn--primary" to="/scholarships">
              Explore scholarships
            </Link>
          }
        />
      </div>
    );
  const { s, links, progs, events, ctx } = derived;
  const facts = s.facts ?? {};
  const applyAreas = (["application", "availability", "renewal", "combination"] as const).filter((a) => (facts[a]?.length ?? 0) > 0);
  const nomination = links.some((l) => l.applicationRoute === "nomination") || events.some((e) => obligationOf(e) === "nomination");

  const toc: TocEntry[] = [
    { id: "overview", label: "What it covers" },
    { id: "eligibility", label: "Who can apply" },
    ...(applyAreas.length ? [{ id: "apply", label: "How to apply" }] : []),
    { id: "dates", label: "Dates and deadlines" },
    { id: "programmes", label: "Linked programmes" },
    ...(s.researchDetail ? [{ id: "research", label: "Scheme research" }] : []),
    { id: "sources", label: "Sources" },
    { id: MY_PLAN_ID, label: "My plan" },
  ];

  return (
    <ProfilePage className="ap-prof--scholarship">
      <ProfileHeader
        title={<bdi>{s.name}</bdi>}
        titleText={s.name}
        meta={
          <p className="ap-prof__provider">
            {s.provider || "Provider not recorded"}
            {s.country && (
              <>
                {" · "}
                <CountryFlag label={s.country} />
              </>
            )}
          </p>
        }
        actions={
          <>
            <ShortlistButton id={s.id} kind="scholarship" label={s.name} size="md" />
            {s.officialLinks[0] && (
              <a className="ap-btn ap-btn--ghost ap-prof__official" href={safeHref(s.officialLinks[0])} target="_blank" rel="noreferrer noopener">
                Official page <ExternalLink size={14} aria-hidden="true" />
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            )}
          </>
        }
      >
        <p className="ap-prof__caveat">
          What a scheme can pay for is not an award: availability this cycle, your eligibility and any award decision are separate.
        </p>
      </ProfileHeader>

      <KeyFactsStrip facts={scholarshipKeyFacts(s, links, events, today)} />

      <ProfileLayout toc={<OnThisPage entries={toc} />} aside={<MyPlanSummary id={s.id} />}>
        <ProfileSection id="overview" title="What it covers">
          {(s.benefits?.length ?? 0) > 0 ? (
            <>
              <FundingComponents items={s.benefits!} />
              {s.benefits!.some((b) => b.livingSupport === "fixed-allowance") && (
                <p className="ap-psec__note">A fixed living allowance is reported as stated; it is not assessed as covering all living costs.</p>
              )}
            </>
          ) : (
            <Gap>
              No structured breakdown (tuition waiver, stipend amount and duration, travel, insurance, remaining costs) is captured for this scheme. The coverage
              statements below are shown word for word.
            </Gap>
          )}
          <SubHeading>Coverage as the source states it</SubHeading>
          <ClaimList claims={s.coverage} context={`${s.name}: coverage`} fold />
          <p className="ap-psec__note">
            Use <Link to="/finances?tab=scenarios">Finances, Scholarship scenarios</Link> to work out a remaining gap with your own assumptions.
          </p>
        </ProfileSection>

        <ProfileSection id="eligibility" title="Who can apply">
          <ClaimList claims={s.eligibility} context={`${s.name}: eligibility`} />
          <p className="ap-psec__note">Shown as the source states it. Nothing here is matched against your profile automatically.</p>
          {nomination && (
            <p className="ap-callout-line" data-tone="caution">
              {links.some((l) => l.applicationRoute === "nomination") ? "At least one linked programme route requires a nomination. " : ""}
              {events.some((e) => obligationOf(e) === "nomination") ? "A nomination deadline is recorded (see Dates and deadlines)." : ""}
            </p>
          )}
          <SubHeading>Return, service and other obligations</SubHeading>
          {s.obligations.length ? <ClaimList claims={s.obligations} context={`${s.name}: obligations`} /> : <Gap>No obligation captured. This does not mean there is none.</Gap>}
        </ProfileSection>

        {applyAreas.length > 0 && (
          <ProfileSection id="apply" title="How to apply">
            {applyAreas.map((area) => (
              <div key={area} className="ap-psec__group">
                {(applyAreas.length > 1 || area !== "application") && <SubHeading>{AREA_TITLE[area]}</SubHeading>}
                <FactList facts={facts[area]!} context={s.name} foldAfter={area === "application" ? undefined : 3} />
              </div>
            ))}
          </ProfileSection>
        )}

        <ProfileSection id="dates" title="Dates and deadlines" count={events.length || undefined}>
          <DeadlineTimeline events={events} ctx={ctx} today={today} />
        </ProfileSection>

        <ProfileSection id="programmes" title="Linked programmes" count={links.length || undefined}>
          {links.length === 0 ? (
            <Gap>Not linked to a catalogued programme. The scheme may apply to programmes outside this catalogue.</Gap>
          ) : (
            <div className="ap-table-wrap" tabIndex={0} role="region" aria-label="Linked programmes, scrollable">
              <table className="ap-table ap-table--compact ap-routes-table">
                <caption className="ap-table__caption">Programmes in this catalogue linked to the scheme. A link is not an award and does not mean you qualify.</caption>
                <thead>
                  <tr>
                    <th scope="col">Programme</th>
                    <th scope="col">Coverage</th>
                    <th scope="col">How to apply</th>
                    <th scope="col">Conditions and open questions</th>
                  </tr>
                </thead>
                <tbody>
                  {links.map((l) => {
                    const p = progs.get(l.programmeId);
                    const conditions = [l.restrictions, l.uncertainty].filter((x): x is string => !!x);
                    return (
                      <tr key={l.id}>
                        <th scope="row">
                          <Link to={`/programmes/${l.programmeId}`}>{p?.name ?? "Programme not in this snapshot"}</Link>
                          {p?.institution && <span className="ap-routes-table__year">{p.institution}</span>}
                        </th>
                        <td>{COVERAGE_LABEL[l.coverage as CoverageKey] ?? COVERAGE_LABEL.unknown}</td>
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
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ProfileSection>

        {s.researchDetail && (
          <ProfileSection id="research" title="Scheme research">
            <LoadWhenNear eager={tabSection === "research"} label="Load the scheme research">
              {() => <ScholarshipResearch path={s.researchDetail} />}
            </LoadWhenNear>
          </ProfileSection>
        )}

        <ProfileSection id="sources" title="Sources">
          <SubHeading>Official pages</SubHeading>
          <SourceList urls={s.officialLinks} />
          <KvRows>
            <KvRow label="Verification">{RESEARCH_STATUS_LABEL[s.verificationStatus] ?? s.verificationStatus}</KvRow>
            <KvRow label="Statements captured">
              <span className="num">
                {s.coverage.length} on coverage, {s.eligibility.length} on eligibility, {s.obligations.length} on obligations,{" "}
                {Object.values(facts).reduce((n, f) => n + (f?.length ?? 0), 0)} other
              </span>
            </KvRow>
          </KvRows>
          <details className="ap-quiet">
            <summary>Source details</summary>
            <KvRows>
              <KvRow label="Catalogue id">
                <span className="ap-mono">{s.id}</span>
              </KvRow>
            </KvRows>
          </details>
        </ProfileSection>

        <MyPlanSection id={s.id} kind="scholarship" label={s.name} intake={null} programme={null} routes={[]} />
      </ProfileLayout>
    </ProfilePage>
  );
}
