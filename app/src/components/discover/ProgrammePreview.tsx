import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink, X } from "lucide-react";
import type { Programme } from "../../types/explorer";
import type { RelevantDeadline } from "../../data/deadlineSort";
import { asDisplayDeadline } from "../../data/deadlineSort";
import type { FundingFilterKey } from "../../data/programmeFilters";
import { coverageWords, englishSummary, tuitionSummary } from "../../data/discoverView";
import { fundingRouteCount } from "../../data/catalogue";
import { zoneNoteSentence } from "../../data/deadlines";
import { ENGLISH_TIMING_LABEL } from "../../data/insights";
import { safeHref } from "../../data/safeUrl";
import { DeadlineDisplay } from "../DeadlineDisplay";
import { ResearchDepth } from "../ResearchDepth";
import { ShortlistButton } from "../planner/ShortlistButton";
import { ProgrammePlace } from "../ProgrammeCard";
import { CompareToggle } from "./CompareTray";

interface ProgrammePreviewProps {
  programme: Programme;
  today: string;
  application: RelevantDeadline | null;
  funding: RelevantDeadline | null;
  coverage: FundingFilterKey[];
  compare: { on: boolean; full: boolean; onToggle: () => void };
  /** Pane only: the close button (the sheet brings its own). */
  onClose?: () => void;
  headingId: string;
}

function DeadlineFact({ label, d, today }: { label: string; d: RelevantDeadline | null; today: string }) {
  const note = d ? zoneNoteSentence(d.event) : null;
  return (
    <div className="ap-dx-kv">
      <dt>{label}</dt>
      <dd>
        <DeadlineDisplay variant="cell" deadline={asDisplayDeadline(d)} today={today} />
        {note && <span className="ap-dx-kv__note">Time zone: {note}</span>}
        {d?.event.conflict && <span className="ap-dx-kv__note">Official sources disagree on this date; the profile shows both.</span>}
      </dd>
    </div>
  );
}

/** The quick preview: the key facts that decide whether to open a programme, and the next actions. It is not a second
 * profile - everything else (conditions, sources, documents, research) stays on the full profile it links to. */
export const ProgrammePreview = forwardRef<HTMLHeadingElement, ProgrammePreviewProps>(function ProgrammePreview(
  { programme: p, today, application, funding, coverage, compare, onClose, headingId },
  headingRef,
) {
  const words = coverageWords(coverage);
  const routes = fundingRouteCount(p);
  const english = englishSummary(p);
  const tuition = tuitionSummary(p);
  const caption = p.degree ?? p.duration?.text ?? "";
  const official = p.officialLinks[0];
  return (
    <div className="ap-dx-preview__inner">
      <div className="ap-dx-preview__head">
        <div className="ap-dx-preview__titles">
          {caption && <p className="ap-dx-preview__caption">{caption}</p>}
          <h2 id={headingId} ref={headingRef} tabIndex={-1} className="ap-dx-preview__title">
            {p.name}
          </h2>
          <p className="ap-dx-preview__inst">
            {p.institution}
            {p.city ? ` · ${p.city}` : ""}
          </p>
          <p className="ap-dx-preview__place">
            <ProgrammePlace programme={p} />
          </p>
        </div>
        {onClose && (
          <button type="button" className="ap-iconbtn ap-iconbtn--ghost ap-iconbtn--sm ap-dx-preview__close" aria-label="Close quick look" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      <dl className="ap-dx-preview__facts">
        <div className="ap-dx-kv">
          <dt>Funding coverage</dt>
          <dd data-unknown={words.none ? "none" : undefined}>
            {words.all.join(" · ")}
            {routes > 0 && (
              <span className="ap-dx-kv__note num">
                {routes} linked route{routes === 1 ? "" : "s"}. A route is not an award and may not be open this year.
              </span>
            )}
          </dd>
        </div>
        <DeadlineFact label="Next application deadline" d={application} today={today} />
        {funding && funding.event.id !== application?.event.id && <DeadlineFact label="Next funding deadline" d={funding} today={today} />}
        <div className="ap-dx-kv">
          <dt>English</dt>
          <dd data-unknown={english.captured ? undefined : "true"}>
            {english.text}
            {p.english?.timing && <span className="ap-dx-kv__note">{ENGLISH_TIMING_LABEL[p.english.timing] ?? p.english.timing}</span>}
          </dd>
        </div>
        <div className="ap-dx-kv">
          <dt>Tuition</dt>
          <dd data-unknown={tuition.captured ? undefined : "true"}>{tuition.text}</dd>
        </div>
        <div className="ap-dx-kv">
          <dt>Research depth</dt>
          <dd>
            <ResearchDepth status={p.verification.researchStatus} variant="inline" />
          </dd>
        </div>
      </dl>

      <div className="ap-dx-preview__actions">
        <Link to={`/programmes/${p.id}`} className="ap-btn ap-btn--primary ap-btn--md">
          Open full profile
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <ShortlistButton id={p.id} kind="programme" label={p.name} size="md" />
        <CompareToggle name={p.name} on={compare.on} full={compare.full} onToggle={compare.onToggle} />
      </div>
      {official && (
        <a className="ap-extlink ap-dx-preview__official" href={safeHref(official)} target="_blank" rel="noreferrer noopener">
          Official programme page
          <ExternalLink size={14} aria-hidden="true" />
          {" "}<span className="visually-hidden">(opens in a new tab)</span>
        </a>
      )}
      <p className="ap-dx-preview__foot">Conditions, sources, documents and research are on the full profile.</p>
    </div>
  );
});
