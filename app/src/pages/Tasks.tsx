import { useQueryState } from "../hooks/useQueryState";
import { PlannerGate } from "../components/planner/PlannerGate";
import { TaskList } from "../components/planner/TaskList";
import { SegmentedControl } from "../components/ui/SegmentedControl";

type Scope = "all" | "targets" | "general";

/** All tasks and personal targets across applications. */
export function Tasks() {
  const qs = useQueryState();
  const scope = (["targets", "general"].includes(qs.text("scope")) ? qs.text("scope") : "all") as Scope;
  return (
    <div className="ap-page ap-ws-page">
      <div className="ap-page__header ap-page__header--row">
        <div>
          <h1 className="ap-page__title">Tasks</h1>
          <p className="ap-page__lede">Your own to-dos and preparation targets. Targets are personal dates and never replace an official deadline.</p>
        </div>
        <SegmentedControl<Scope>
          label="Tasks shown"
          size="sm"
          value={scope}
          onChange={(v) => qs.update({ scope: v === "all" ? null : v })}
          options={[
            { value: "all", label: "All" },
            { value: "targets", label: "Targets" },
            { value: "general", label: "Not linked" },
          ]}
        />
      </div>
      <PlannerGate>
        <section className="ap-panel">
          <TaskList
            filter={(t) => (scope === "targets" ? t.kind === "target" : scope === "general" ? !t.applicationId : true)}
            defaults={scope === "targets" ? { kind: "target" } : {}}
            emptyText="No open tasks. Add one below, or from an application’s Tasks tab."
          />
        </section>
      </PlannerGate>
    </div>
  );
}
