import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink, GitCompareArrows } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { CountryList } from "../components/CountryList";
import { FactList, Gap } from "../components/FactList";
import { DocumentRequirements } from "../components/DocumentRequirements";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { EvidencePopover } from "../components/ui/EvidencePopover";
import { FundingComponents } from "../components/FundingComponents";
import { ShortlistButton } from "../components/planner/ShortlistButton";
import { EnglishReviewPanel } from "../components/planner/EnglishReviewPanel";
import { SportsRelevancePanel } from "../components/SportsRelevancePanel";
import { ProgrammeResearch } from "../components/research/ProgrammeResearch";
import { KeyFactsStrip, KvRow, KvRows, NotCaptured, OnThisPage, ProfileHeader, ProfileLayout, ProfilePage, ProfileSection, SectionLink, SubHeading } from "../components/profile/ProfileShell";
import type { TocEntry } from "../components/profile/ProfileShell";
import { DeadlineTimeline } from "../components/profile/DeadlineTimeline";
import { FundingRoutesTable } from "../components/profile/FundingRoutesTable";
import { SourceList } from "../components/profile/SourceList";
import { MyPlanSection, MyPlanSummary, MY_PLAN_ID } from "../components/profile/MyPlan";
import { LoadWhenNear } from "../components/profile/LoadWhenNear";
import { useSectionDeepLink } from "../components/profile/sectionNav";
import { IDENTITY_NOTICE_LABEL } from "../data/research";
import { isoToday } from "../data/catalogue";
import { buildContextIndex, compareEvents } from "../data/deadlines";
import {
  COMPLETENESS_LABEL,
  DISCIPLINE_LABEL,
  ENGLISH_ROUTE_HINT,
  ENGLISH_ROUTE_LABEL,
  ENGLISH_TIMING_LABEL,
  englishRouteValue,
  programmeRoutes,
  completenessSummary,
  programmeCompleteness,
} from "../data/insights";
import type { AreaState } from "../data/insights";
import { programmeKeyFacts } from "../data/profileView";
import type { CostInputs, Fact } from "../types/explorer";
import { safeHref } from "../data/safeUrl";

// Academic statements grouped by what they establish (attribute allowlist from the generator; no text parsing).
const ACADEMIC_GROUPS: { title: string; attrs: string[] }[] = [
  { title: "Admission requirements", attrs: ["admission_requirement", "requirements", "requirements_codes", "university_grade_required", "eligibility_note"] },
  { title: "Degree equivalence and recognition", attrs: ["egypt_equivalence", "recognition"] },
  { title: "Selection and interview", attrs: ["interview"] },
];

const AREA_TONE: Record<AreaState, "ok" | "caution" | "neutral"> = { captured: "ok", partial: "caution", missing: "neutral" };
const AREA_WORD: Record<AreaState, string> = { captured: "Captured", partial: "Partly captured", missing: "Not captured" };

function money(amount: number | null, currency: string | null) {
  if (amount === null) return null;
  return `${currency ?? "currency not stated"} ${amount.toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;
}

function CostTable({ c }: { c: CostInputs }) {
  const rows: [string, number | null, string | null, string | null][] = [
    ["Tuition per year", c.tuitionYear, c.tuitionModel, c.tuitionClaim],
    ["Mandatory fees per year", c.mandatoryFeesYear, null, c.mandatoryFeesClaim],
    ["Living costs per year", c.livingCostYear, c.livingCostBasis, c.livingCostClaim],
    ["Application fee", c.applicationFee, null, c.applicationFeeClaim],
    ["Visa fee", c.visaFee, null, c.visaFeeClaim],
    ["Health cover, first year", c.healthCostFirstYear, c.healthCostBasis, c.healthCostClaim],
  ];
  return (
    <div className="ap-table-wrap" tabIndex={0} role="region" aria-label="Self-funded cost inputs, scrollable">
      <table className="ap-table ap-table--compact">
        <caption className="ap-table__caption">
          Self-funded cost inputs ({c.currency ?? "currency not stated"}
          {c.courseYears ? `, ${c.courseYears}-year course` : ""}). Amounts stay in their own currency.
        </caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="num">
              Amount
            </th>
            <th scope="col">Basis</th>
            <th scope="col">Source record</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, amount, basis, claim]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className="num">{money(amount, c.currency) ?? <NotCaptured />}</td>
              <td>{basis ?? <NotCaptured>Not stated</NotCaptured>}</td>
              <td className="ap-mono ap-muted-line">{claim ?? "None"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AcademicGroups({ facts, context }: { facts: Fact[]; context: string }) {
  const used = new Set<string>();
  const groups = ACADEMIC_GROUPS.map((g) => {
    const items = facts.filter((f) => g.attrs.includes(f.attribute));
    items.forEach((f) => used.add(`${f.claimId}-${f.attribute}`));
    return { ...g, items };
  });
  const rest = facts.filter((f) => !used.has(`${f.claimId}-${f.attribute}`));
  return (
    <>
      {groups
        .filter((g) => g.items.length)
        .map((g) => (
          <div key={g.title} className="ap-psec__group">
            <SubHeading>{g.title}</SubHeading>
            <FactList facts={g.items} context={context} />
          </div>
        ))}
      {rest.length > 0 && (
        <div className="ap-psec__group">
          <SubHeading>Other academic statements</SubHeading>
          <FactList facts={rest} context={context} />
        </div>
      )}
      {!groups[1].items.length && <Gap>No degree-equivalence or recognition statement captured for this programme.</Gap>}
    </>
  );
}

/** AP-09.1D programme profile: one scrolling page (no tabs) with a key-facts strip, "On this page" and the visitor's
 * plan. Old ?tab= links land on the matching section (data/profileView TAB_SECTION). */
export function ProgrammeProfile() {
  const { id = "" } = useParams();
  const state = useExplorerData();
  const today = isoToday();

  const derived = useMemo(() => {
    if (state.status !== "ready") return null;
    const p = state.data.programmes.find((x) => x.id === id) ?? null;
    if (!p) return { p: null } as const;
    const ctx = buildContextIndex(state.data);
    const events = (state.data.deadlines ?? []).filter((e) => e.opportunityIds.includes(p.id)).sort(compareEvents);
    return { p, ctx, events, areas: programmeCompleteness(p), ...programmeRoutes(state.data, p) };
  }, [state, id]);
  const tabSection = useSectionDeepLink("programme", !!derived?.p);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  if (!derived?.p)
    return (
      <div className="ap-page">
        <EmptyState
          title="Programme not in this catalogue snapshot"
          message={`No programme with id ${id} exists in the current catalogue. It may have been removed or renamed in a catalogue update; your own records that mention it are kept.`}
          action={
            <Link className="ap-btn ap-btn--primary" to="/programmes">
              Explore programmes
            </Link>
          }
        />
      </div>
    );

  const { p, ctx, events, areas, links, schemes } = derived;
  const sum = completenessSummary(areas);
  const facts = p.facts ?? {};
  const en = p.english;
  const overviewFacts = (facts.overview ?? []).filter((f) => f.claimId !== p.sports?.claimId);
  const fundingCount = Math.max(links.length, p.scholarships.length);

  const toc: TocEntry[] = [
    { id: "overview", label: "At a glance" },
    { id: "dates", label: "Dates and deadlines" },
    { id: "funding", label: "Funding" },
    { id: "costs", label: "Tuition and living costs" },
    { id: "english", label: "English" },
    { id: "academic", label: "Academic" },
    { id: "documents", label: "Documents and procedures" },
    { id: "research", label: "Research and careers" },
    { id: "sports", label: "Sports relevance" },
    { id: "sources", label: "Sources" },
    { id: MY_PLAN_ID, label: "My plan" },
  ];

  return (
    <ProfilePage className="ap-prof--programme">
      <ProfileHeader
        title={p.name}
        titleText={p.name}
        meta={
          <>
            <p className="ap-prof__provider">
              {p.institution}
              {p.city ? <span className="ap-prof__city"> · {p.city}</span> : null}
            </p>
            <CountryList countries={p.countries} mobility={p.mobility} linked />
          </>
        }
        actions={
          <>
            <ShortlistButton id={p.id} kind="programme" label={p.name} size="md" />
            <Link className="ap-btn ap-btn--secondary" to={`/compare?ids=${encodeURIComponent(p.id)}`}>
              <span className="ap-btn__icon" aria-hidden="true">
                <GitCompareArrows size={16} />
              </span>
              Compare
            </Link>
            {p.officialLinks[0] && (
              <a className="ap-btn ap-btn--ghost ap-prof__official" href={safeHref(p.officialLinks[0])} target="_blank" rel="noreferrer noopener">
                Official page <ExternalLink size={14} aria-hidden="true" />
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            )}
          </>
        }
      >
        {p.research?.identityNotice && (
          <p className="ap-callout-line ap-prof__notice" data-tone="caution">
            {IDENTITY_NOTICE_LABEL[p.research.identityNotice] ?? p.research.identityNotice}. See <SectionLink id="research">Research and careers</SectionLink>.
          </p>
        )}
      </ProfileHeader>

      <KeyFactsStrip facts={programmeKeyFacts(p, links, events, today, sum)} />

      <ProfileLayout toc={<OnThisPage entries={toc} />} aside={<MyPlanSummary id={p.id} />}>
        <ProfileSection id="overview" title="At a glance">
          <KvRows>
            <KvRow label="Degree">{p.degree ?? <NotCaptured />}</KvRow>
            <KvRow label="Duration">
              {p.duration ? (
                <>
                  {p.duration.text} <span className="ap-muted-line">({p.duration.verified ? "source checked" : "unconfirmed"})</span>
                </>
              ) : (
                <NotCaptured />
              )}
            </KvRow>
            <KvRow label="Intake">{p.intake ?? <NotCaptured />}</KvRow>
            <KvRow label="Teaching language">{p.teachingLanguage ?? <NotCaptured />}</KvRow>
            <KvRow label="Discipline track">{p.discipline ? (DISCIPLINE_LABEL[p.discipline] ?? p.discipline) : <NotCaptured />}</KvRow>
          </KvRows>
          {p.mobility.length > 0 && (
            <>
              <SubHeading>Study path across the consortium</SubHeading>
              <ol role="list" className="ap-prof__mobility">
                {p.mobility.map((m, i) => (
                  <li key={`${m.institution}-${i}`}>
                    <span className="ap-prof__mobility-inst">{m.institution}</span>
                    <span className="ap-muted-line">
                      {[m.country === "unresolved" ? "country not confirmed" : m.country, m.role === "coordinating" ? "lead" : m.role === "unresolved" ? "role to be confirmed" : m.role, m.stage === "unresolved" ? "stage not confirmed" : m.stage]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
          {overviewFacts.length > 0 && <FactList facts={overviewFacts} context={p.name} max={8} />}
        </ProfileSection>

        <ProfileSection id="dates" title="Dates and deadlines" count={events.length || undefined}>
          <DeadlineTimeline events={events} ctx={ctx} today={today} />
        </ProfileSection>

        <ProfileSection id="funding" title="Funding" count={fundingCount || undefined}>
          {links.length === 0 && p.scholarships.length === 0 ? (
            <Gap>No funding route recorded. This may be a research gap; it is not proof that no funding exists.</Gap>
          ) : (
            <>
              <FundingRoutesTable links={links} schemes={schemes} nested={p.scholarships} />
              <p className="ap-psec__note">
                Coverage describes what a route can pay for, not whether it is open, whether you qualify or whether an award is made.
                {links.some((l) => l.coverage === "full-cost") && " “Tuition and living costs” does not establish that living support covers all costs."}
              </p>
            </>
          )}
          {(p.fundingComponents?.length ?? 0) > 0 && (
            <>
              <SubHeading>What the award includes</SubHeading>
              <FundingComponents items={p.fundingComponents!} />
            </>
          )}
          {(facts.funding?.length ?? 0) > 0 && (
            <>
              <SubHeading>Source statements</SubHeading>
              <FactList facts={facts.funding!} context={p.name} foldAfter={3} />
            </>
          )}
        </ProfileSection>

        <ProfileSection id="costs" title="Tuition and living costs">
          <KvRows>
            <KvRow label="Application fee">
              {p.applicationFee === 0 ? (
                <>
                  No application fee <span className="ap-muted-line">(stated by the source{p.applicationFeeClaimId ? `, ${p.applicationFeeClaimId}` : ""}; see the statement below)</span>
                </>
              ) : p.applicationFee !== null ? (
                <span className="num">{money(p.applicationFee, p.applicationFeeCurrency)}</span>
              ) : (
                <NotCaptured />
              )}
            </KvRow>
          </KvRows>
          {(facts.fees?.length ?? 0) > 0 ? <FactList facts={facts.fees!} context={p.name} /> : <Gap>No tuition or fee statement captured for this programme.</Gap>}
          <SubHeading>Self-funded scenario</SubHeading>
          {p.costs ? <CostTable c={p.costs} /> : <Gap>No self-funded cost scenario captured for this programme.</Gap>}
          <SubHeading>Living costs</SubHeading>
          {(facts.living?.length ?? 0) > 0 ? (
            <>
              <FactList facts={facts.living!} context={p.name} foldAfter={3} />
              <p className="ap-psec__note">Living-cost figures are the source's own estimates and are not checked for adequacy.</p>
            </>
          ) : (
            <Gap>No living-cost figure captured for this programme. The country page may list a general figure.</Gap>
          )}
          <p className="ap-psec__note">
            <Link to="/finances?tab=scenarios">Can I afford it? Work out a scenario in Finances</Link> with your own figures. No totals are invented here.
          </p>
        </ProfileSection>

        <ProfileSection id="english" title="English">
          <KvRows>
            <KvRow label="Captured routes">
              {ENGLISH_ROUTE_LABEL[englishRouteValue(p)]}
              {ENGLISH_ROUTE_HINT[englishRouteValue(p)] && <span className="ap-muted-line"> · {ENGLISH_ROUTE_HINT[englishRouteValue(p)]}</span>}
            </KvRow>
            <KvRow label="When evidence is due">
              {en?.timing ? (
                <>
                  {ENGLISH_TIMING_LABEL[en.timing]}
                  {en.timingAsStated && <span className="ap-muted-line"> · “{en.timingAsStated}”</span>}
                </>
              ) : (
                <NotCaptured />
              )}
            </KvRow>
          </KvRows>
          {(en?.tests.length ?? 0) > 0 && (
            // the table scrolls sideways on narrow screens, so the region is keyboard-focusable and named (axe scrollable-region-focusable)
            <div className="ap-table-wrap" tabIndex={0} role="region" aria-label="Accepted English tests, scrollable">
              <table className="ap-table ap-table--compact">
                <caption className="ap-table__caption">Accepted tests, each variant listed separately. Accepted is not the same as mandatory.</caption>
                <thead>
                  <tr>
                    <th scope="col">Test</th>
                    <th scope="col" className="num">
                      Overall
                    </th>
                    <th scope="col">Component minimums</th>
                    <th scope="col">Validity or test-date rule</th>
                    <th scope="col">Conditions and restrictions</th>
                  </tr>
                </thead>
                <tbody>
                  {en!.tests.map((t) => (
                    <tr key={`${t.exam}-${t.claimIds.join()}`}>
                      <th scope="row">{t.exam}</th>
                      <td className="num">{t.overall ?? <NotCaptured>Not stated</NotCaptured>}</td>
                      <td className="num">
                        {t.components ? (
                          Object.entries(t.components)
                            .map(([k, v]) => `${k} ${v}`)
                            .join(", ")
                        ) : (
                          <NotCaptured>Not stated</NotCaptured>
                        )}
                      </td>
                      <td>{t.dateRule ?? <NotCaptured>Not stated</NotCaptured>}</td>
                      <td>{t.conditions ?? <NotCaptured>None captured</NotCaptured>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(en?.notAccepted.length ?? 0) > 0 && (
            <p className="ap-callout-line" data-tone="caution">
              Not accepted: {en!.notAccepted.map((n) => n.exam).join(", ")}
            </p>
          )}
          {(en?.alternatives.length ?? 0) > 0 && (
            <>
              <SubHeading>Alternative routes (conditions apply)</SubHeading>
              <ul role="list" className="ap-prof__routes">
                {en!.alternatives.map((a, i) => (
                  // One claim can state several routes of the same type (PRG-075 Routes A and B), so the index is part of the key.
                  <li key={`${a.type}-${a.claimIds.join()}-${i}`}>
                    <strong>{a.type === "medium-of-instruction" ? "Medium of instruction" : a.type === "interview" ? "Interview" : "Conditional exemption"}</strong>
                    {a.conditions ? `: ${a.conditions}` : ": conditions not captured"}
                  </li>
                ))}
              </ul>
              <p className="ap-psec__note">
                Each route applies only under its stated conditions (for example nationality, country of the previous degree, or how recently it was completed). An
                English-medium degree is not an automatic exemption.
              </p>
            </>
          )}
          {(facts.english?.length ?? 0) > 0 ? (
            <>
              <SubHeading>Source statements</SubHeading>
              {/* the test table and the alternative routes above carry the conditions; the statements behind them fold after two */}
              <FactList facts={facts.english!} context={p.name} foldAfter={en?.tests.length ? 2 : undefined} />
            </>
          ) : (
            !en?.tests.length && <Gap />
          )}
          <EnglishReviewPanel programme={p} today={today} />
        </ProfileSection>

        <ProfileSection id="academic" title="Academic">
          <KvRows>
            <KvRow label="GRE">{p.academic.greRequired ?? <NotCaptured />}</KvRow>
            <KvRow label="Interview">{p.academic.interviewRequired ?? <NotCaptured />}</KvRow>
            {p.academic.prerequisitesSummary && <KvRow label="Summary">{p.academic.prerequisitesSummary}</KvRow>}
          </KvRows>
          {(facts.academic?.length ?? 0) > 0 ? (
            <AcademicGroups facts={facts.academic!} context={p.name} />
          ) : (
            <Gap>No academic requirement captured. Prerequisites, degree equivalence and subject requirements are a research gap for this programme.</Gap>
          )}
          <p className="ap-psec__note">
            Requirements are shown as the source states them. Credits are never converted between systems (Egyptian credit hours are not ECTS), and a similar
            degree title does not establish eligibility.
          </p>
        </ProfileSection>

        <ProfileSection id="documents" title="Documents and procedures">
          {p.documentRequirements.length > 0 ? (
            <>
              <DocumentRequirements docs={p.documentRequirements} />
              <p className="ap-psec__note">
                Programme requirements only; your own document readiness is in My plan. "Degree certificate / transcript" is one combined item in the catalogue; it
                is not split until a source distinguishes them.
              </p>
            </>
          ) : (
            <Gap>No document requirement captured for this programme.</Gap>
          )}
          <SubHeading>References</SubHeading>
          <KvRows>
            <KvRow label="References required">{p.referenceRequirements.mandatoryTotal ?? <NotCaptured />}</KvRow>
            {p.referenceRequirements.academicMinimum && <KvRow label="Academic minimum">{p.referenceRequirements.academicMinimum}</KvRow>}
            {p.referenceRequirements.professionalPermitted && <KvRow label="Professional referees">{p.referenceRequirements.professionalPermitted}</KvRow>}
            {p.referenceRequirements.submissionMethod && <KvRow label="Submission">{p.referenceRequirements.submissionMethod}</KvRow>}
          </KvRows>
          <SubHeading>Application process</SubHeading>
          {(facts.application?.length ?? 0) > 0 ? <FactList facts={facts.application!} context={p.name} foldAfter={3} /> : <Gap>No application-process statement captured.</Gap>}
        </ProfileSection>

        <ProfileSection id="research" title="Research and careers">
          <LoadWhenNear eager={tabSection === "research"} label="Load the research detail">
            {() => <ProgrammeResearch programme={p} />}
          </LoadWhenNear>
        </ProfileSection>

        <SportsRelevancePanel programme={p} />

        <ProfileSection id="sources" title="Sources">
          <SubHeading>Official pages</SubHeading>
          <SourceList urls={p.officialLinks} />
          {p.verification.outstandingBlockers && (
            <KvRows className="ap-psec__kvgap">
              <KvRow label="Open research questions">{p.verification.outstandingBlockers}</KvRow>
            </KvRows>
          )}
          <SubHeading>What the catalogue has captured</SubHeading>
          <p className="ap-psec__note ap-psec__note--lead">Coverage of the research per area. This is not your eligibility or readiness.</p>
          <ul role="list" className="ap-areas ap-prof__areas">
            {areas.map((a) => (
              <li key={a.area} className="ap-areas__item" data-state={a.state}>
                <span className="ap-areas__name">{COMPLETENESS_LABEL[a.area]}</span>
                <StatusIndicator tone={AREA_TONE[a.state]} variant="inline">
                  {AREA_WORD[a.state]}
                </StatusIndicator>
                <span className="ap-areas__note">{a.note}</span>
              </li>
            ))}
          </ul>
          <details className="ap-quiet">
            <summary>Source details</summary>
            <KvRows>
              <KvRow label="Evidence status">{p.verification.evidenceStatus ?? <NotCaptured />}</KvRow>
              <KvRow label="Supporting statements">
                <span className="num">{p.verification.supportingClaimIds.length}</span>
              </KvRow>
              <KvRow label="Catalogue id">
                <span className="ap-mono">{p.id}</span>
              </KvRow>
            </KvRows>
            {p.deadlines.length > 0 && (
              <ul role="list" className="ap-prof__dlsources">
                {p.deadlines.map((d) => (
                  <li key={`${d.purpose}-${d.date}`}>
                    <span>{d.purpose}</span>
                    <span className="num">{d.date}</span>
                    <EvidencePopover evidenceClass={d.verified ? "confirmed" : "unconfirmed"} sourceUrls={p.officialLinks.slice(0, 1)} claimIds={d.claimIds} context={`${p.name}: ${d.purpose}`} />
                  </li>
                ))}
              </ul>
            )}
          </details>
        </ProfileSection>

        <MyPlanSection id={p.id} kind="programme" label={p.name} intake={p.intake} programme={p} routes={schemes} />
      </ProfileLayout>
    </ProfilePage>
  );
}
