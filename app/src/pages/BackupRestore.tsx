import { useRef, useState } from "react";
import { Download, FileJson, FileSpreadsheet, FileUp, ShieldAlert } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { usePlanner, usePlannerStore } from "../planner/plannerContext";
import { PlannerGate } from "../components/planner/PlannerGate";
import { Button } from "../components/Button";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { downloadText } from "../data/download";
import { MAX_BACKUP_BYTES, backupFileName, buildBackup, mergeOps, mergeSummary, parseBackup, planMerge, replaceOps, storeCounts, storeToCsv } from "../planner/backup";
import type { MergeChoices, MergePlan, ParsedBackup } from "../planner/backup";
import { STORE_LABEL, STORE_NAMES, recordCount } from "../planner/types";
import type { PlannerData } from "../planner/types";
import { backupDue } from "../planner/reminders";
import { formatIsoDate } from "../data/dates";

type Mode = "merge" | "replace";
interface Outcome {
  tone: "ok" | "problem";
  text: string;
}

/** Settings > Backup and restore. Backups are JSON files the visitor saves and keeps; restoring validates the
 * whole file first, shows a preview, and then applies it in one all-or-nothing transaction. */
export function BackupRestore() {
  const explorer = useExplorerData();
  const planner = usePlanner();
  const store = usePlannerStore();
  const fileInput = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<(ParsedBackup & { fileName: string }) | null>(null);
  const [mode, setMode] = useState<Mode>("merge");
  const [choices, setChoices] = useState<MergeChoices>({ conflicts: "keep-mine", duplicates: "skip" });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date());

  const data = planner.data;
  const total = recordCount(data);
  const snapshot = explorer.status === "ready" ? explorer.data.snapshotDate : null;
  const due = backupDue(planner.meta, total, now);
  const plan: MergePlan | null = parsed?.ok && parsed.data ? planMerge(data, parsed.data) : null;
  const summary = plan ? mergeSummary(plan) : null;

  async function exportBackup() {
    const file = await buildBackup(data, { catalogueSnapshot: snapshot });
    const ok = downloadText(backupFileName(), `${JSON.stringify(file, null, 2)}\n`, "application/json");
    if (ok) {
      await store.setMeta({ lastBackupAt: file.exportedAt });
      setOutcome({ tone: "ok", text: `Backup saved with ${total} record(s). Keep it somewhere private; it contains your personal planner data.` });
    } else setOutcome({ tone: "problem", text: "This browser could not create the file." });
  }

  async function readFile(f: File) {
    setOutcome(null);
    // AP-07: an oversized file is rejected from its reported size, before it is read into memory.
    const text = f.size > MAX_BACKUP_BYTES ? "" : await f.text();
    const ids =
      explorer.status === "ready"
        ? new Set([
            ...explorer.data.programmes.map((p) => p.id),
            ...(explorer.data.scholarships ?? []).map((s) => s.id),
            ...(explorer.data.deadlines ?? []).flatMap((d) => [d.id, ...(d.aliasIds ?? [])]),
          ])
        : undefined;
    setParsed({ ...(await parseBackup(text, { catalogueIds: ids, byteLength: f.size })), fileName: f.name });
  }

  async function restore() {
    if (!parsed?.ok || !parsed.data) return;
    const incoming: PlannerData = parsed.data;
    if (mode === "replace") {
      if (!window.confirm(`Replace all ${total} record(s) in this browser with the ${recordCount(incoming)} record(s) in “${parsed.fileName}”? This cannot be undone unless you have a backup.`)) return;
    }
    setBusy(true);
    try {
      if (mode === "replace") {
        await store.apply(replaceOps(incoming), { lastImport: { at: new Date().toISOString(), mode: "replace", fileName: parsed.fileName, added: recordCount(incoming) } });
        setOutcome({ tone: "ok", text: `Restored ${recordCount(incoming)} record(s). Your previous planner data was replaced.` });
      } else {
        const ops = mergeOps(plan!, choices);
        await store.apply(ops, { lastImport: { at: new Date().toISOString(), mode: "merge", fileName: parsed.fileName, added: ops.length } });
        setOutcome({ tone: "ok", text: `Merged: ${ops.length} record(s) written, ${summary!.identical} already identical.` });
      }
      setParsed(null);
    } catch (e) {
      setOutcome({ tone: "problem", text: `Nothing was changed. ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">Backup and restore</h1>
        <p className="ap-page__lede">Your planner lives only in this browser. A backup file is the only copy that survives clearing site data or changing device.</p>
      </div>
      <PlannerGate>
        <div className="ap-action-notice" role="status" aria-live="polite">
          {outcome && <StatusIndicator tone={outcome.tone}>{outcome.text}</StatusIndicator>}
        </div>

        <section className="ap-panel ap-settings" aria-labelledby="bk-export">
          <div className="ap-settings__head">
            <span className="ap-settings__icon" aria-hidden="true">
              <Download size={20} />
            </span>
            <div>
              <h2 id="bk-export" className="ap-panel__title">
                Save a backup
              </h2>
              <p className="ap-panel__subtitle num">
                {total} record(s) in this browser.{" "}
                {planner.meta.lastBackupAt ? `Last backup ${formatIsoDate(planner.meta.lastBackupAt.slice(0, 10))}.` : "No backup saved yet."}
              </p>
            </div>
          </div>
          {due && (
            <p className="ap-callout-line" data-tone="caution">
              {planner.meta.lastBackupAt ? "You have changed your planner since your last backup." : "You have planner data but no backup yet."} Save one now.
            </p>
          )}
          <div className="ap-settings__actions">
            <Button variant="primary" icon={<FileJson size={16} />} onClick={() => void exportBackup()} disabled={total === 0}>
              Save backup file
            </Button>
            <label className="ap-select-wrap">
              <span className="ap-select-wrap__label">Remind me after</span>
              <select className="ap-select" value={planner.meta.backupReminderDays} onChange={(e) => void store.setMeta({ backupReminderDays: Number(e.target.value) })}>
                <option value={7}>7 days</option>
                <option value={14}>14 days</option>
                <option value={30}>30 days</option>
                <option value={0}>Never</option>
              </select>
            </label>
          </div>
          <p className="ap-panel__note">The file is versioned JSON with an integrity checksum, which detects damage but is not encryption: anyone who opens the file can read it. It contains everything you entered, including private references and notes, so do not share or publish it.</p>
        </section>

        <section className="ap-panel ap-settings" aria-labelledby="bk-restore">
          <div className="ap-settings__head">
            <span className="ap-settings__icon" aria-hidden="true">
              <FileUp size={20} />
            </span>
            <div>
              <h2 id="bk-restore" className="ap-panel__title">
                Restore from a backup
              </h2>
              <p className="ap-panel__subtitle">The whole file is checked before anything changes. A damaged or edited file is rejected.</p>
            </div>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void readFile(f);
              e.target.value = "";
            }}
          />
          <div className="ap-settings__actions">
            <Button icon={<FileUp size={16} />} onClick={() => fileInput.current?.click()}>
              Choose backup file
            </Button>
          </div>

          {parsed && !parsed.ok && (
            <div className="ap-callout" data-tone="problem" role="alert">
              <span className="ap-callout__icon" aria-hidden="true">
                <ShieldAlert size={18} />
              </span>
              <div className="ap-callout__body">
                <p className="ap-callout__title">“{parsed.fileName}” was not imported</p>
                <ul className="ap-callout__text">
                  {parsed.errors.slice(0, 8).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                  {parsed.errors.length > 8 && <li>…and {parsed.errors.length - 8} more problem(s).</li>}
                </ul>
                <p className="ap-callout__text">Your current planner data is unchanged.</p>
              </div>
            </div>
          )}

          {parsed?.ok && parsed.data && summary && (
            <div className="ap-preview">
              <h3 className="ap-subtitle">Preview of “{parsed.fileName}”</h3>
              <p className="ap-muted-line">
                Exported {parsed.meta.exportedAt ? formatIsoDate(parsed.meta.exportedAt.slice(0, 10)) : "on an unknown date"}
                {parsed.meta.catalogueSnapshot ? ` against the catalogue of ${formatIsoDate(parsed.meta.catalogueSnapshot)}` : ""}. Integrity check passed.
              </p>
              <div className="ap-table-wrap">
                <table className="ap-table ap-table--compact">
                  <caption className="visually-hidden">Records per section</caption>
                  <thead>
                    <tr>
                      <th scope="col">Section</th>
                      <th scope="col" className="num">In file</th>
                      <th scope="col" className="num">In this browser</th>
                      <th scope="col" className="num">New</th>
                      <th scope="col" className="num">Different</th>
                      <th scope="col" className="num">Likely duplicates</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STORE_NAMES.filter((s) => parsed.data![s].length || data[s].length).map((s) => (
                      <tr key={s}>
                        <th scope="row">{STORE_LABEL[s]}</th>
                        <td className="num">{parsed.data![s].length}</td>
                        <td className="num">{storeCounts(data)[s]}</td>
                        <td className="num">{plan![s].added.length}</td>
                        <td className="num">{plan![s].conflicts.length}</td>
                        <td className="num">{plan![s].duplicates.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsed.warnings.length > 0 && (
                <ul className="ap-bullets ap-muted-line">
                  {parsed.warnings.slice(0, 6).map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              {parsed.missingCatalogueIds.length > 0 && (
                <p className="ap-callout-line" data-tone="caution">
                  {parsed.missingCatalogueIds.length} catalogue id(s) in the file are not in the current catalogue ({parsed.missingCatalogueIds.slice(0, 5).join(", ")}
                  {parsed.missingCatalogueIds.length > 5 ? ", …" : ""}). Those records are kept with their saved labels and flagged.
                </p>
              )}
              <SegmentedControl<Mode>
                label="Restore mode"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "merge", label: "Merge into my planner" },
                  { value: "replace", label: "Replace my planner" },
                ]}
              />
              {mode === "merge" ? (
                <div className="ap-merge-choices">
                  <p className="num">
                    {summary.added} new, {summary.identical} identical, {summary.conflicts} different, {summary.duplicates} likely duplicate(s).
                  </p>
                  {summary.conflicts > 0 && (
                    <label className="ap-select-wrap">
                      <span className="ap-select-wrap__label">When a record differs</span>
                      <select className="ap-select" value={choices.conflicts} onChange={(e) => setChoices((c) => ({ ...c, conflicts: e.target.value as MergeChoices["conflicts"] }))}>
                        <option value="keep-mine">Keep the version in this browser</option>
                        <option value="take-imported">Use the version from the file</option>
                      </select>
                    </label>
                  )}
                  {summary.duplicates > 0 && (
                    <label className="ap-select-wrap">
                      <span className="ap-select-wrap__label">Likely duplicates</span>
                      <select className="ap-select" value={choices.duplicates} onChange={(e) => setChoices((c) => ({ ...c, duplicates: e.target.value as MergeChoices["duplicates"] }))}>
                        <option value="skip">Skip them (keep mine)</option>
                        <option value="import-both">Import them as separate records</option>
                      </select>
                    </label>
                  )}
                </div>
              ) : (
                <div className="ap-callout-line" data-tone="caution">
                  Replace deletes the {total} record(s) currently in this browser.{" "}
                  {total > 0 && (
                    <button type="button" className="ap-linkbtn" onClick={() => void exportBackup()}>
                      Save a backup of the current data first
                    </button>
                  )}
                </div>
              )}
              <div className="ap-inline-actions">
                <Button variant={mode === "replace" ? "danger" : "primary"} disabled={busy} onClick={() => void restore()}>
                  {mode === "replace" ? "Replace my planner" : "Merge records"}
                </Button>
                <Button variant="ghost" onClick={() => setParsed(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          {planner.meta.lastImport && (
            <p className="ap-panel__note num">
              Last restore: {formatIsoDate(planner.meta.lastImport.at.slice(0, 10))} ({planner.meta.lastImport.mode}, {planner.meta.lastImport.added} record(s) written).
            </p>
          )}
        </section>

        <section className="ap-panel ap-settings" aria-labelledby="bk-csv">
          <div className="ap-settings__head">
            <span className="ap-settings__icon" aria-hidden="true">
              <FileSpreadsheet size={20} />
            </span>
            <div>
              <h2 id="bk-csv" className="ap-panel__title">
                Spreadsheet export
              </h2>
              <p className="ap-panel__subtitle">One CSV file per section, for your own analysis. CSV files cannot be restored; use a backup file for that.</p>
            </div>
          </div>
          <div className="ap-csv-grid">
            {STORE_NAMES.map((s) => (
              <Button key={s} size="sm" variant="secondary" disabled={data[s].length === 0} onClick={() => downloadText(`planner-${s}.csv`, storeToCsv(data[s]), "text/csv")}>
                {STORE_LABEL[s]} <span className="num">({data[s].length})</span>
              </Button>
            ))}
          </div>
        </section>
      </PlannerGate>
    </div>
  );
}
