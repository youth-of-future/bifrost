import type { MouseEvent } from "react";
import { Link } from "react-router-dom";
import { Globe, PanelRightOpen } from "lucide-react";
import type { Deadline, Programme } from "../types/explorer";
import type { PrivateProgrammeAssessment } from "../types/private";
import type { FundingFilterKey } from "../data/programmeFilters";
import { coverageWords, englishSummary, placeSummary } from "../data/discoverView";
import { DeadlineDisplay } from "./DeadlineDisplay";
import { EnglishRequirementLabel } from "./EnglishRequirementLabel";
import { ResearchDepth } from "./ResearchDepth";
import { ShortlistButton } from "./planner/ShortlistButton";
import { SportsTags } from "./SportsTags";
import { CountryFlag } from "./ui/CountryFlag";
import { CompareToggle } from "./discover/CompareTray";

interface ProgrammeCardProps {
  programme: Programme;
  today: string;
  /** The private overlay's assessment (only after the owner imports it locally). */
  assessment?: PrivateProgrammeAssessment;
  /** The date the list is ordered by (from the typed deadline feed); null when none is upcoming. */
  deadline: Deadline | null;
  deadlineLabel?: string;
  /** Coverage classes of the programme's funding routes ("none" when no route is recorded). */
  coverage: FundingFilterKey[];
  /** Quick preview: whether this result is the one previewed, and how to open it. Omitted on phones. */
  preview?: { selected: boolean; onOpen: () => void; controls?: string };
  compare?: { on: boolean; full: boolean; onToggle: () => void };
}

/** Clicks on a row's empty space open the quick preview; links, buttons and form controls keep their own job. */
function isOwnControl(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest("a, button, input, label, select, textarea");
}

/** Where the programme is taught, in words. Multi-country and joint programmes are never assigned to one country. */
export function ProgrammePlace({ programme }: { programme: Programme }) {
  const place = placeSummary(programme);
  if (!place.multi) {
    const label = programme.countries.find((c) => c.trim() && c.toLowerCase() !== "unresolved") ?? programme.country;
    return <CountryFlag label={label} />;
  }
  const shown = place.names.slice(0, 3);
  return (
    <span className="ap-dx-place">
      <Globe size={14} aria-hidden="true" className="ap-dx-place__icon" />
      <span>
        {place.jointLabel ?? "Multi-country"}
        {shown.length > 0 && (
          <span className="ap-dx-place__names">
            : {shown.join(", ")}
            {place.names.length > shown.length && <span className="num"> +{place.names.length - shown.length}</span>}
          </span>
        )}
      </span>
    </span>
  );
}

/** One result per programme (never one per scholarship route). It shows what decides a click - funding coverage in
 * words, the next deadline with days left, the English requirement and where it is taught - and nothing that repeats
 * a column. The name links to the full profile; the row itself opens the quick preview where there is one. */
export function ProgrammeCard({ programme, today, assessment, deadline, deadlineLabel = "Next application deadline", coverage, preview, compare }: ProgrammeCardProps) {
  const words = coverageWords(coverage);
  const english = englishSummary(programme);
  const topScholarship = programme.scholarships[0];
  const moi = topScholarship && assessment ? assessment.scholarships.find((s) => s.id === topScholarship.id) : undefined;

  function onRowClick(e: MouseEvent<HTMLElement>) {
    if (!preview || isOwnControl(e.target) || window.getSelection?.()?.toString()) return;
    preview.onOpen();
  }

  return (
    <article className="ap-dx-result" data-selected={preview?.selected ? "true" : undefined} data-previewable={preview ? "true" : undefined} onClick={onRowClick}>
      <div className="ap-dx-result__main">
        <h2 className="ap-programme__name ap-dx-result__name">
          <Link to={`/programmes/${programme.id}`} className="ap-dx-result__link" title={programme.name}>
            {programme.name}
          </Link>
        </h2>
        <p className="ap-dx-result__inst" title={programme.institution}>
          {programme.institution}
          {programme.city ? ` · ${programme.city}` : ""}
        </p>
        <div className="ap-dx-result__meta">
          <ProgrammePlace programme={programme} />
          <ResearchDepth status={programme.verification.researchStatus} variant="inline" />
          {moi && topScholarship && <EnglishRequirementLabel scholarship={topScholarship} assessment={moi} moiOnly />}
        </div>
        <SportsTags programme={programme} max={2} />
      </div>

      <dl className="ap-dx-result__facts">
        <div className="ap-dx-fact">
          <dt>Funding</dt>
          <dd data-unknown={words.none ? "none" : coverage.length === 1 && coverage[0] === "unknown" ? "true" : undefined}>
            {words.primary}
            {words.more > 0 && <span className="ap-dx-fact__more num"> +{words.more} other</span>}
          </dd>
        </div>
        <div className="ap-dx-fact">
          <dt>{deadlineLabel}</dt>
          <dd>
            <DeadlineDisplay variant="cell" deadline={deadline} today={today} />
          </dd>
        </div>
        <div className="ap-dx-fact">
          <dt>English</dt>
          <dd data-unknown={english.captured ? undefined : "true"}>{english.text}</dd>
        </div>
      </dl>

      <div className="ap-dx-result__actions">
        <ShortlistButton id={programme.id} kind="programme" label={programme.name} />
        {compare && <CompareToggle name={programme.name} on={compare.on} full={compare.full} onToggle={compare.onToggle} />}
        {preview && (
          <button
            type="button"
            className="ap-iconbtn ap-iconbtn--ghost ap-iconbtn--sm ap-dx-result__peek"
            aria-label={`Quick look: ${programme.name}`}
            title="Quick look"
            aria-expanded={preview.selected}
            aria-controls={preview.controls}
            data-preview-id={programme.id}
            onClick={preview.onOpen}
          >
            <PanelRightOpen size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
