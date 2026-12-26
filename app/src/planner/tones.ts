// Status tones for personal records. Tone is never the only signal: every indicator also carries its label.
import type { StatusTone } from "../components/ui/StatusIndicator";
import type { ApplicationStage, AssessmentStatus, RefereeRequestStatus, RequirementStatus } from "./types";

export const ASSESSMENT_TONE: Record<AssessmentStatus, StatusTone> = {
  "appears-satisfied": "ok",
  "potentially-satisfied": "info",
  "evidence-missing": "caution",
  unclear: "neutral",
  "potential-mismatch": "caution",
  "explicit-mismatch": "problem",
  "not-applicable": "neutral",
};

export const STAGE_TONE: Record<ApplicationStage, StatusTone> = {
  considering: "neutral",
  preparing: "info",
  ready: "info",
  submitted: "accent",
  "awaiting-decision": "accent",
  interview: "accent",
  "conditional-offer": "ok",
  "unconditional-offer": "ok",
  accepted: "ok",
  deferred: "caution",
  rejected: "problem",
  withdrawn: "neutral",
};

export const REQUIREMENT_TONE: Record<RequirementStatus, StatusTone> = {
  unknown: "neutral",
  "not-started": "caution",
  "in-progress": "info",
  ready: "ok",
  submitted: "ok",
  "not-applicable": "neutral",
  waived: "ok",
};

export const REFEREE_TONE: Record<RefereeRequestStatus, StatusTone> = {
  identified: "neutral",
  "agreement-requested": "info",
  agreed: "info",
  "draft-prepared": "info",
  "letter-received": "ok",
  "request-sent": "info",
  "submission-owner-confirmed": "accent",
  "receipt-verified": "ok",
  declined: "problem",
  unknown: "neutral",
};
