import { useState } from "react";
import { Trash } from "lucide-react";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { newTask, nowIso } from "../../planner/records";
import { TASK_CATEGORIES } from "../../planner/types";
import type { Task } from "../../planner/types";
import { formatIsoDate } from "../../data/dates";
import { isoToday } from "../../data/catalogue";
import { choices } from "../ui/choices";
import { FormGrid, SelectField, TextField } from "../ui/Form";
import { StatusIndicator } from "../ui/StatusIndicator";
import { Button, IconButton } from "../Button";
import { ActionNotice } from "./ActionNotice";

const KIND = [
  { value: "task", label: "Task" },
  { value: "target", label: "Personal preparation target (not an official deadline)" },
];
const PRIORITY = choices(["high", "medium", "low"] as const);

/** Tasks and personal targets matching `filter`. New items get `defaults` (e.g. the application id). A personal
 * target date never replaces an official deadline; both are shown separately. */
export function TaskList({ filter, defaults = {}, emptyText }: { filter: (t: Task) => boolean; defaults?: Partial<Task>; emptyText: string }) {
  const index = usePlannerIndex();
  const { save, remove, status } = usePlannerActions();
  const [draft, setDraft] = useState<{ title: string | null; due: string | null; kind: string; category: string; priority: string }>({ title: null, due: null, kind: "task", category: "other", priority: "" });
  const [showDone, setShowDone] = useState(false);
  if (!index) return null;
  const today = isoToday();
  const all = index.data.tasks.filter(filter).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.title.localeCompare(b.title));
  const open = all.filter((t) => t.status !== "done" && t.status !== "dropped");
  const closed = all.filter((t) => t.status === "done" || t.status === "dropped");

  async function add() {
    if (!draft.title) return;
    const t = newTask({
      ...defaults,
      title: draft.title,
      dueDate: draft.due,
      kind: draft.kind as Task["kind"],
      category: draft.category as Task["category"],
      priority: (draft.priority || null) as Task["priority"],
    });
    if (await save("tasks", t, "Task added.")) setDraft((d) => ({ ...d, title: null, due: null }));
  }

  const row = (t: Task) => {
    const overdue = t.dueDate && t.dueDate < today && t.status !== "done";
    return (
      <li key={t.id} className="ap-task" data-done={t.status === "done" ? "true" : undefined}>
        <label className="ap-checkline">
          <input
            type="checkbox"
            className="ap-checkbox"
            checked={t.status === "done"}
            onChange={(e) => void save("tasks", { ...t, status: e.target.checked ? "done" : "open", completedAt: e.target.checked ? nowIso() : null }, e.target.checked ? "Marked done." : "Reopened.")}
          />
          <span className="ap-task__title">{t.title}</span>
        </label>
        <span className="ap-task__meta">
          {t.kind === "target" && <StatusIndicator tone="accent" variant="inline">Personal target</StatusIndicator>}
          {t.origin === "suggested" && <StatusIndicator tone="neutral" icon={null} variant="inline">From suggestion</StatusIndicator>}
          {t.priority && <span className="ap-muted-line">{t.priority} priority</span>}
          {t.dueDate ? (
            <span className={`num${overdue ? " ap-overdue" : ""}`}>
              {overdue ? "Overdue · " : ""}
              {formatIsoDate(t.dueDate)}
            </span>
          ) : (
            <span className="ap-muted-line">No date</span>
          )}
        </span>
        <IconButton label={`Delete task ${t.title}`} icon={<Trash size={16} />} size="sm" onClick={() => window.confirm(`Delete “${t.title}”?`) && void remove("tasks", t.id, "Task deleted.")} />
      </li>
    );
  };

  return (
    <div className="ap-tasks">
      {open.length === 0 ? <p className="ap-muted-line">{emptyText}</p> : <ul role="list" className="ap-tasklist">{open.map(row)}</ul>}
      {closed.length > 0 && (
        <button type="button" className="ap-linkbtn" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
          {showDone ? "Hide" : "Show"} {closed.length} completed or dropped
        </button>
      )}
      {showDone && <ul role="list" className="ap-tasklist">{closed.map(row)}</ul>}
      <form
        className="ap-subpanel ap-addform"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <FormGrid>
          <TextField label="New task" value={draft.title} onChange={(v) => setDraft((d) => ({ ...d, title: v }))} required />
          <TextField label="Due date" type="date" value={draft.due} onChange={(v) => setDraft((d) => ({ ...d, due: v }))} />
          <SelectField label="Type" value={draft.kind} options={KIND} onChange={(v) => setDraft((d) => ({ ...d, kind: v }))} />
          <SelectField label="Category" value={draft.category} options={choices(TASK_CATEGORIES)} onChange={(v) => setDraft((d) => ({ ...d, category: v }))} />
          <SelectField label="Priority" value={draft.priority} allowEmpty="Not set" options={PRIORITY} onChange={(v) => setDraft((d) => ({ ...d, priority: v }))} />
        </FormGrid>
        <div className="ap-inline-actions">
          <Button type="submit" size="sm" variant="primary" disabled={!draft.title}>
            Add task
          </Button>
          <ActionNotice status={status} />
        </div>
      </form>
    </div>
  );
}
