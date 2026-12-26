import type { Scholarship } from "../types/explorer";

function money(amount: number | null, currency: string | null): string | null {
  if (amount === null) return null;
  return `${currency ?? ""} ${amount.toLocaleString("en-GB")}`.trim();
}

/** A concise funding-coverage summary for one scholarship route. Never fabricates a figure: an unrecorded
 * amount reads "not stated", never 0 or a blank that could be misread as zero. A route is not an award. */
export function ScholarshipCoverageSummary({ scholarship }: { scholarship: Scholarship }) {
  const tuition =
    money(scholarship.tuitionAmount, scholarship.tuitionCurrency) ??
    (scholarship.tuitionCoveragePercent !== null ? `${scholarship.tuitionCoveragePercent}% of tuition` : "tuition amount not stated");
  const living =
    scholarship.livingAllowanceAmount !== null
      ? `${money(scholarship.livingAllowanceAmount, scholarship.livingAllowanceCurrency)}${
          scholarship.livingAllowanceFrequency ? ` ${scholarship.livingAllowanceFrequency}` : ""
        }`
      : null;
  return (
    <div className="ap-route">
      <p className="ap-route__name">{scholarship.name}</p>
      <p className="ap-route__meta num">
        {scholarship.coverage} · {tuition}
        {living ? ` · living ${living}` : ""}
      </p>
      {scholarship.returnHomeRestriction && scholarship.returnHomeRestriction !== "No" && (
        <p className="ap-route__meta">Return or service condition: {scholarship.returnHomeRestriction}</p>
      )}
    </div>
  );
}
