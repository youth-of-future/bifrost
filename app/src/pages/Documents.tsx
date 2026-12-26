import { useState } from "react";
import { FileText, Pencil, Trash } from "lucide-react";
import { useQueryState } from "../hooks/useQueryState";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { usePlannerActions } from "../planner/usePlannerActions";
import { PlannerGate } from "../components/planner/PlannerGate";
import { ActionNotice } from "../components/planner/ActionNotice";
import { EmptyState } from "../components/EmptyState";
import { Button, IconButton } from "../components/Button";
import { Tabs } from "../components/ui/Tabs";
import { StatusIndicator } from "../components/ui/StatusIndicator";
import { choices } from "../components/ui/choices";
import { CheckboxField, FormGrid, SelectField, TextArea, TextField } from "../components/ui/Form";
import { newDocument, newEnglishEvidence } from "../planner/records";
import {
  CERTIFICATION_STATUSES,
  DOCUMENT_AVAILABILITY,
  DOCUMENT_TYPES,
  ENGLISH_EVIDENCE_KINDS,
  ENGLISH_TEST_TYPES,
  EVIDENCE_BASIS,
  TRANSLATION_STATUSES,
} from "../planner/types";
import type { DocumentRecord, EnglishEvidence, EnglishScores } from "../planner/types";
import { formatIsoDate } from "../data/dates";
import { isoToday } from "../data/catalogue";

type Tab = "documents" | "english";

const EVIDENCE_LABEL: Record<string, string> = {
  "official-document": "Official document",
  "owner-confirmed": "Confirmed by you",
  cv: "From your CV",
  "third-party": "Third party",
  unverified: "Unverified",
  "not-recorded": "Not recorded",
};
const ENGLISH_KIND_LABEL: Record<string, string> = {
  "english-medium-degree": "English-medium degree",
  "moi-certificate": "Medium-of-instruction certificate",
  "test-planned": "Test planned (not booked)",
  "test-booked": "Test booked",
  "test-completed": "Test completed",
  other: "Other evidence",
};
const SCORE_KEYS: (keyof EnglishScores)[] = ["overall", "listening", "reading", "writing", "speaking"];
const emptyScores = (): EnglishScores => ({ overall: null, listening: null, reading: null, writing: null, speaking: null });

function DocumentForm({ initial, onDone }: { initial: DocumentRecord; onDone: () => void }) {
  const { save, status } = usePlannerActions();
  const [d, setD] = useState(initial);
  const set = <K extends keyof DocumentRecord>(k: K, v: DocumentRecord[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <form
      className="ap-subpanel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (d.title.trim() && (await save("documents", d, "Document saved."))) onDone();
      }}
    >
      <FormGrid>
        <TextField label="Title" value={d.title} onChange={(v) => set("title", v ?? "")} required />
        <SelectField label="Type" value={d.type} options={choices(DOCUMENT_TYPES)} onChange={(v) => set("type", v as DocumentRecord["type"])} />
        <SelectField label="Availability" value={d.availability} options={choices(DOCUMENT_AVAILABILITY)} onChange={(v) => set("availability", v as DocumentRecord["availability"])} />
        <TextField label="Language" value={d.language} onChange={(v) => set("language", v)} />
        <SelectField label="Translation" value={d.translation} options={choices(TRANSLATION_STATUSES)} onChange={(v) => set("translation", v as DocumentRecord["translation"])} />
        <SelectField label="Certification or attestation" value={d.certification} options={choices(CERTIFICATION_STATUSES)} onChange={(v) => set("certification", v as DocumentRecord["certification"])} />
        <TextField label="Issue date" type="date" value={d.issueDate} onChange={(v) => set("issueDate", v)} />
        <TextField label="Expiry date" type="date" value={d.expiryDate} onChange={(v) => set("expiryDate", v)} />
        <TextField label="Version" value={d.version} onChange={(v) => set("version", v)} />
        <SelectField label="Evidence basis" value={d.evidence} options={choices(EVIDENCE_BASIS, EVIDENCE_LABEL)} onChange={(v) => set("evidence", v as DocumentRecord["evidence"])} />
        <TextField label="Where you keep the file" value={d.locationHint} onChange={(v) => set("locationHint", v)} hint="A note only, e.g. “cloud folder / certificates”. Files are never stored here." wide />
        <TextArea label="Notes" value={d.notes} onChange={(v) => set("notes", v)} rows={2} />
      </FormGrid>
      <div className="ap-inline-actions">
        <Button type="submit" size="sm" variant="primary" disabled={!d.title.trim()}>
          Save document
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <ActionNotice status={status} />
      </div>
    </form>
  );
}

function EnglishForm({ initial, onDone }: { initial: EnglishEvidence; onDone: () => void }) {
  const { save, status } = usePlannerActions();
  const [d, setD] = useState(initial);
  const set = <K extends keyof EnglishEvidence>(k: K, v: EnglishEvidence[K]) => setD((x) => ({ ...x, [k]: v }));
  const isTest = d.kind.startsWith("test-");
  const scoreField = (which: "scores" | "targetScores", k: keyof EnglishScores) => (
    <TextField key={`${which}-${k}`} label={`${which === "scores" ? "Score" : "Target"}: ${k}`} value={d[which]?.[k] ?? null} inputMode="decimal" onChange={(v) => set(which, { ...(d[which] ?? emptyScores()), [k]: v })} />
  );
  return (
    <form
      className="ap-subpanel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (d.title.trim() && (await save("englishEvidence", d, "English evidence saved."))) onDone();
      }}
    >
      <FormGrid>
        <TextField label="Title" value={d.title} onChange={(v) => set("title", v ?? "")} required />
        <SelectField label="Kind" value={d.kind} options={choices(ENGLISH_EVIDENCE_KINDS, ENGLISH_KIND_LABEL)} onChange={(v) => set("kind", v as EnglishEvidence["kind"])} />
        {isTest && <SelectField label="Test" value={d.testType} allowEmpty="Not chosen" options={ENGLISH_TEST_TYPES.map((t) => ({ value: t, label: t }))} onChange={(v) => set("testType", v || null)} hint="IELTS Academic and IELTS General Training are different tests." />}
        {isTest && <TextField label="Test date" type="date" value={d.testDate} onChange={(v) => set("testDate", v)} />}
        <SelectField label="Certificate available" value={d.certificateAvailable} options={choices(["yes", "no", "unknown"] as const)} onChange={(v) => set("certificateAvailable", v as EnglishEvidence["certificateAvailable"])} />
        <TextField label="Valid until" type="date" value={d.validUntil} onChange={(v) => set("validUntil", v)} />
        <SelectField label="Evidence basis" value={d.evidence} options={choices(EVIDENCE_BASIS, EVIDENCE_LABEL)} onChange={(v) => set("evidence", v as EnglishEvidence["evidence"])} />
        {d.kind === "test-booked" && <CheckboxField label="Booking confirmed by the test centre" checked={d.bookingConfirmed} onChange={(v) => set("bookingConfirmed", v)} hint="Leave unticked until you hold a booking confirmation." />}
        {d.kind === "test-completed" && SCORE_KEYS.map((k) => scoreField("scores", k))}
        {isTest && d.kind !== "test-completed" && SCORE_KEYS.map((k) => scoreField("targetScores", k))}
        <TextArea label="Notes" value={d.notes} onChange={(v) => set("notes", v)} rows={2} />
      </FormGrid>
      <div className="ap-inline-actions">
        <Button type="submit" size="sm" variant="primary" disabled={!d.title.trim()}>
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <ActionNotice status={status} />
      </div>
    </form>
  );
}

/** Document metadata and English-language evidence. Only descriptions are stored: no files, scans or letters. */
export function Documents() {
  const index = usePlannerIndex();
  const { remove, status } = usePlannerActions();
  const qs = useQueryState();
  const tab: Tab = qs.text("tab") === "english" ? "english" : "documents";
  const [editing, setEditing] = useState<DocumentRecord | EnglishEvidence | null>(null);
  const today = isoToday();

  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">My documents</h1>
        <p className="ap-page__lede">Track what you have and what is still needed. The planner stores descriptions only; your files stay where you keep them.</p>
      </div>
      <PlannerGate>
        {index && (
          <Tabs
            label="Documents"
            tabs={[
              { value: "documents", label: `Documents (${index.data.documents.length})` },
              { value: "english", label: `English evidence (${index.data.englishEvidence.length})` },
            ]}
            value={tab}
            onChange={(v) => {
              setEditing(null);
              qs.update({ tab: v === "english" ? "english" : null });
            }}
          >
            <ActionNotice status={status} />
            {tab === "documents" && (
              <section className="ap-panel">
                <div className="ap-panel__header">
                  <h2 className="ap-panel__title">Documents</h2>
                  {!editing && (
                    <Button size="sm" variant="primary" onClick={() => setEditing(newDocument({ title: "", type: "other" }))}>
                      Add document
                    </Button>
                  )}
                </div>
                {editing && "availability" in editing && <DocumentForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}
                {index.data.documents.length === 0 && !editing ? (
                  <EmptyState icon={<FileText size={22} />} title="No documents recorded" message="Add the documents you hold or are preparing, such as a transcript, CV or degree certificate." />
                ) : (
                  <ul role="list" className="ap-rowlist">
                    {index.data.documents
                      .slice()
                      .sort((a, b) => a.title.localeCompare(b.title))
                      .map((d) => {
                        const expired = d.expiryDate && d.expiryDate < today;
                        return (
                          <li key={d.id} className="ap-rowlist__item">
                            <span className="ap-rowlist__title">{d.title}</span>
                            <span className="ap-muted-line">{d.type.replace(/-/g, " ")}</span>
                            <StatusIndicator tone={d.availability === "available" ? "ok" : d.availability === "unknown" ? "neutral" : "caution"} variant="inline">
                              {d.availability.replace(/-/g, " ")}
                            </StatusIndicator>
                            {d.translation === "needed" && <StatusIndicator tone="caution" variant="inline">Translation needed</StatusIndicator>}
                            {d.certification === "needed" && <StatusIndicator tone="caution" variant="inline">Certification needed</StatusIndicator>}
                            {d.expiryDate && <span className={`num${expired ? " ap-overdue" : " ap-muted-line"}`}>{expired ? "Expired" : "Expires"} {formatIsoDate(d.expiryDate)}</span>}
                            <span className="ap-muted-line">{EVIDENCE_LABEL[d.evidence]}</span>
                            <span className="ap-rowlist__actions">
                              <IconButton label={`Edit ${d.title}`} size="sm" icon={<Pencil size={16} />} onClick={() => setEditing(d)} />
                              <IconButton label={`Delete ${d.title}`} size="sm" icon={<Trash size={16} />} onClick={() => window.confirm(`Delete “${d.title}”?`) && void remove("documents", d.id, "Document deleted.")} />
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </section>
            )}
            {tab === "english" && (
              <section className="ap-panel">
                <div className="ap-panel__header">
                  <div>
                    <h2 className="ap-panel__title">English-language evidence</h2>
                    <p className="ap-panel__subtitle">Tests, English-medium degrees and certificates. A medium-of-instruction certificate is accepted only where a programme’s conditions allow it.</p>
                  </div>
                  {!editing && (
                    <Button size="sm" variant="primary" onClick={() => setEditing(newEnglishEvidence({ title: "", kind: "test-planned" }))}>
                      Add evidence
                    </Button>
                  )}
                </div>
                {editing && "kind" in editing && "bookingConfirmed" in editing && <EnglishForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}
                {index.data.englishEvidence.length === 0 && !editing ? (
                  <EmptyState title="No English evidence recorded" message="Record a planned or completed test, or an English-medium degree certificate." />
                ) : (
                  <ul role="list" className="ap-rowlist">
                    {index.data.englishEvidence.map((e) => (
                      <li key={e.id} className="ap-rowlist__item">
                        <span className="ap-rowlist__title">{e.title}</span>
                        <StatusIndicator tone={e.kind === "test-completed" ? "ok" : e.kind === "test-booked" && e.bookingConfirmed ? "info" : "neutral"} variant="inline">
                          {ENGLISH_KIND_LABEL[e.kind]}
                          {e.kind === "test-booked" && !e.bookingConfirmed ? " (booking not confirmed)" : ""}
                        </StatusIndicator>
                        {e.testType && <span>{e.testType}</span>}
                        {e.testDate && <span className="num ap-muted-line">{formatIsoDate(e.testDate)}</span>}
                        {e.scores?.overall && <span className="num">Overall {e.scores.overall}</span>}
                        {e.targetScores?.overall && <span className="num ap-muted-line">Target {e.targetScores.overall}</span>}
                        <span className="ap-muted-line">{EVIDENCE_LABEL[e.evidence]}</span>
                        <span className="ap-rowlist__actions">
                          <IconButton label={`Edit ${e.title}`} size="sm" icon={<Pencil size={16} />} onClick={() => setEditing(e)} />
                          <IconButton label={`Delete ${e.title}`} size="sm" icon={<Trash size={16} />} onClick={() => window.confirm(`Delete “${e.title}”?`) && void remove("englishEvidence", e.id, "Deleted.")} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </Tabs>
        )}
      </PlannerGate>
    </div>
  );
}
