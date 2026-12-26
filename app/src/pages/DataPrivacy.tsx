import { useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { DatabaseZap, FileUp, HardDrive, Lock, Trash } from "lucide-react";
import { usePlanner, usePlannerStore } from "../planner/plannerContext";
import { recordCount } from "../planner/types";
import { Button } from "../components/Button";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import type { AppShellContext } from "../layouts/AppShell";

const RESET_PHRASE = "delete my planner data";

/** Settings > Data & privacy: what is stored where, persistent-storage request, the in-memory assessment file,
 * and the full reset. Backups live on their own page (Backup and restore). */
export function DataPrivacy() {
  const { privateOverlay } = useOutletContext<AppShellContext>();
  const fileInput = useRef<HTMLInputElement>(null);
  const result = privateOverlay.result;
  const planner = usePlanner();
  const store = usePlannerStore();
  const [phrase, setPhrase] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const total = recordCount(planner.data);

  async function requestPersist() {
    const granted = typeof navigator !== "undefined" && navigator.storage?.persist ? await navigator.storage.persist() : false;
    await store.setMeta({ persistRequested: granted });
    setNote(granted ? "The browser agreed to keep this site's storage unless you clear it yourself." : "The browser did not grant persistent storage. Keep regular backups.");
  }

  async function reset() {
    if (phrase.trim().toLowerCase() !== RESET_PHRASE) return;
    await store.resetAll();
    setPhrase("");
    setNote("All personal planner data was deleted from this browser. The catalogue is unaffected.");
  }

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">Data &amp; privacy</h1>
        <p className="ap-page__lede">
          The catalogue is public research data shipped with the app. Your own information never leaves this browser.
        </p>
      </div>

      <section className="ap-panel ap-settings" aria-labelledby="private-file-title">
        <div className="ap-settings__head">
          <span className="ap-settings__icon" aria-hidden="true">
            <Lock size={20} />
          </span>
          <div>
            <h2 id="private-file-title" className="ap-panel__title">
              Personal assessment file (session only)
            </h2>
            <p className="ap-panel__subtitle">
              Optionally load your own assessment file (JSON) to see personal notes beside programmes. It is read in memory
              for this session only: nothing is uploaded or saved, and it is forgotten when you reload.
            </p>
          </div>
        </div>

        <div className="ap-settings__status" aria-live="polite">
          {result.status === "ready" && (
            <StatusIndicator tone="accent">Loaded: {result.overlay.programmes.length} programme assessment(s)</StatusIndicator>
          )}
          {result.status === "empty" && <StatusIndicator tone="neutral">No personal file loaded (public view)</StatusIndicator>}
          {result.status === "error" && <StatusIndicator tone="problem">Not loaded: {result.message}</StatusIndicator>}
        </div>

        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) privateOverlay.importFile(file);
            e.target.value = "";
          }}
        />
        <div className="ap-settings__actions">
          <Button variant="primary" icon={<FileUp size={16} />} onClick={() => fileInput.current?.click()}>
            {result.status === "ready" ? "Load a different file" : "Load personal file"}
          </Button>
          {result.status === "ready" && (
            <Button variant="danger" icon={<Trash size={16} />} onClick={privateOverlay.clear}>
              Remove personal data
            </Button>
          )}
        </div>
      </section>

      <section className="ap-panel ap-settings" aria-labelledby="storage-title">
        <div className="ap-settings__head">
          <span className="ap-settings__icon" aria-hidden="true">
            <HardDrive size={20} />
          </span>
          <div>
            <h2 id="storage-title" className="ap-panel__title">
              What this browser stores
            </h2>
            <ul className="ap-settings__list">
              <li>
                Your planner (profile, shortlist, applications, documents, referees, tasks, costs and reviews) in this browser’s IndexedDB storage:{" "}
                <span className="num">{planner.status === "ready" ? `${total} record(s)` : planner.status === "loading" ? "opening…" : "unavailable in this browser mode"}</span>.
              </li>
              <li>
                Display preferences in this browser’s local storage, only once you change them: theme (dark unless you choose otherwise), whether the sidebar
                is collapsed, and the sort order and view for programmes and scholarships. They contain no personal information.
              </li>
              <li>Scholarship affordability scenarios are not saved: they last until you close or reload the page.</li>
              <li>No account, no server, no tracking or analytics, and no third-party requests. Fonts and flags are bundled. Each person using this app on their own device starts with an empty planner.</li>
              <li>Files are never stored: documents are recorded as descriptions only. Personal records never appear in links (URLs) or in the public calendar export.</li>
              <li>Browser storage is not encrypted. Anyone who can use this browser profile sees the same planner, so do not use a shared or public computer profile.</li>
              <li>A backup file contains everything you entered, including private references. Keep it as you would the original documents.</li>
            </ul>
            <p className="ap-panel__note">
              Clearing this site’s data, using private browsing, or opening the planner at a different web address starts an empty planner.{" "}
              <Link to="/settings/backup">Save a backup</Link> to keep a copy you control.
            </p>
          </div>
        </div>
        {planner.status === "ready" && (
          <div className="ap-settings__actions">
            <Button icon={<DatabaseZap size={16} />} onClick={() => void requestPersist()} disabled={planner.meta.persistRequested === true}>
              {planner.meta.persistRequested ? "Persistent storage granted" : "Ask the browser to keep this data"}
            </Button>
          </div>
        )}
      </section>

      {planner.status === "ready" && (
        <section className="ap-panel ap-settings" aria-labelledby="reset-title">
          <div className="ap-settings__head">
            <span className="ap-settings__icon" aria-hidden="true">
              <Trash size={20} />
            </span>
            <div>
              <h2 id="reset-title" className="ap-panel__title">
                Delete all planner data
              </h2>
              <p className="ap-panel__subtitle">Removes every personal record from this browser in one step. This cannot be undone without a backup.</p>
            </div>
          </div>
          <form
            className="ap-settings__actions"
            onSubmit={(e) => {
              e.preventDefault();
              void reset();
            }}
          >
            <label className="ap-field">
              <span className="ap-field__label">Type “{RESET_PHRASE}” to confirm</span>
              <input className="ap-input" value={phrase} onChange={(e) => setPhrase(e.target.value)} autoComplete="off" />
            </label>
            <Button type="submit" variant="danger" disabled={phrase.trim().toLowerCase() !== RESET_PHRASE}>
              Delete planner data
            </Button>
          </form>
        </section>
      )}
      <div className="ap-action-notice" role="status" aria-live="polite">
        {note && <StatusIndicator tone="info">{note}</StatusIndicator>}
      </div>
    </div>
  );
}
