import type { Scholarship } from "../types/explorer";
import type { PrivateScholarshipAssessment } from "../types/private";
import { StatusIndicator } from "./ui/StatusIndicator";
import type { StatusTone } from "./ui/StatusIndicator";

interface EnglishRequirementLabelProps {
  scholarship: Scholarship;
  assessment?: PrivateScholarshipAssessment;
}

const MOI_TONE: Record<string, StatusTone> = {
  Yes: "ok",
  Conditional: "caution",
  No: "problem",
  Unknown: "neutral",
};

/** A plain-language English-requirement line. The candidate-specific MOI status appears only when a private
 * file has been imported locally; otherwise only the institutional fact is shown. */
export function EnglishRequirementLabel({ scholarship, assessment, moiOnly = false }: EnglishRequirementLabelProps & { moiOnly?: boolean }) {
  if (moiOnly) {
    return assessment ? <StatusIndicator tone={MOI_TONE[assessment.moiAccepted] ?? "neutral"}>MOI certificate: {assessment.moiAccepted}</StatusIndicator> : null;
  }
  return (
    <div className="ap-stack-xs">
      {assessment && (
        <StatusIndicator tone={MOI_TONE[assessment.moiAccepted] ?? "neutral"}>MOI certificate: {assessment.moiAccepted}</StatusIndicator>
      )}
      <span className="ap-muted-line">English evidence due: {scholarship.englishDeadline ?? "not stated"}</span>
    </div>
  );
}
