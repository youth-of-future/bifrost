import { useMemo, useState } from "react";
import { TimeZonePicker } from "../components/TimeZonePicker";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Download, Earth, FileLock, GitCompareArrows, List, ListFilter, ShieldCheck, Tags, University, UserRound, Wallet } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { useQueryState } from "../hooks/useQueryState";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { SearchInput } from "../components/SearchInput";
import { Button, IconButton } from "../components/Button";
import { MultiSelect } from "../components/ui/MultiSelect";
import type { MultiSelectOption } from "../components/ui/MultiSelect";
import { RemovableChip } from "../components/ui/FilterChip";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { CountryFlag } from "../components/ui/CountryFlag";
import { Sheet } from "../components/ui/Sheet";
import { DeadlineItem } from "../components/DeadlineItem";
import { DeadlineDetail } from "../components/DeadlineDetail";
import { daysBetween, isoToday, nameSortKey } from "../data/catalogue";
import { countrySortKey } from "../data/countries";
import { MONTHS, formatIsoDate } from "../data/dates";
import { applyFilters, facetCounts } from "../data/filtering";
import type { Predicate, Selection } from "../data/filtering";
import { countryOptionLabel } from "../data/programmeFilters";
import { downloadText } from "../data/download";
import {
  DEADLINE_CATEGORY_LABEL,
  DEADLINE_CATEGORY_ORDER,
  EVIDENCE_FILTER_LABEL,
  EVIDENCE_FILTER_ORDER,
  eventKindLabel,
  LINKED_COVERAGE_LABEL,
  ROUND_LABEL,
  ROUND_ORDER,
  buildContextIndex,
  buildIcs,
  compareEvents,
  deadlineFacets,
  eventMatchesQuery,
  isValidIsoDate,
  isValidMonth,
  monthGrid,
  monthLabel,
  relativeDays,
  shiftMonth,
} from "../data/deadlines";
import { COVERAGE_ORDER } from "../data/catalogue";
import type { DeadlineEvent } from "../types/explorer";
import { ToggleChip } from "../components/ui/FilterChip";
import { usePlannerIndex } from "../planner/usePlannerIndex";
import { buildPersonalIcs, myCatalogueEventIds, personalItems } from "../planner/logic";
import type { PersonalItem } from "../planner/logic";
import { OBLIGATION_LABEL, OBLIGATION_ORDER, eventHasId, obligationOf } from "../data/deadlines";

const PERSONAL_KIND_LABEL: Record<PersonalItem["kind"], string> = { task: "My task", target: "My preparation target", "english-test": "My English test", referee: "Referee due" };

type View = "month" | "agenda";
const AGENDA_PAGE = 40;
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const FACET_KEYS = ["category", "obligation", "country", "institution", "round", "coverage", "evidence"] as const;
const FILTER_KEYS = [...FACET_KEYS, "q", "from", "to", "mine"];

function weekdayOf(iso: string): string {
  return WEEKDAYS[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];
}

/** The date column of an agenda day: "31 Dec" in tabular figures, the weekday, and days left from today. The full
 *  date is in the heading's text for assistive technology. */
function AgendaDate({ date, today }: { date: string; today: string }) {
  const [y, m, d] = date.split("-").map(Number);
  const rel = relativeDays(daysBetween(today, date));
  return (
    <h2 className="ap-agenda__date" data-today={date === today ? "true" : undefined}>
      <span className="ap-agenda__dnum num" aria-hidden="true">
        {d} {MONTHS[m - 1]}
      </span>
      <span className="ap-agenda__dwk" aria-hidden="true">
        {weekdayOf(date)}
        {String(y) !== today.slice(0, 4) ? ` ${y}` : ""}
      </span>
      <span className="ap-agenda__rel num" aria-hidden="true">
        {rel}
      </span>
      <span className="visually-hidden">
        {weekdayOf(date)} {formatIsoDate(date)}, {rel.toLowerCase()}
      </span>
    </h2>
  );
}

export function Calendar() {
  const state = useExplorerData();
  const qs = useQueryState();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const today = isoToday();
  // The facet filters fold behind one "Filters" button; they start open when a bookmark already sets one.
  const [filtersOpen, setFiltersOpen] = useState(() => FACET_KEYS.some((k) => qs.params.getAll(k).length > 0) || !!qs.params.get("from") || !!qs.params.get("to"));

  // AP-09.1D: the agenda is the default view everywhere (it was the month grid on wide screens); ?view=month still
  // opens the grid, so existing links keep working.
  const view: View = qs.text("view") === "month" ? "month" : "agenda";
  const month = isValidMonth(qs.text("month")) ? qs.text("month") : today.slice(0, 7);
  const selectedDate = isValidIsoDate(qs.text("date")) ? qs.text("date") : null;
  const openId = qs.text("event");
  const query = qs.text("q");
  const from = isValidIsoDate(qs.text("from")) ? qs.text("from") : "";
  const to = isValidIsoDate(qs.text("to")) ? qs.text("to") : "";
  const showPast = qs.flag("past");
  // Personal mode reads only this browser's planner; the URL carries a flag, never personal data.
  const mineOnly = qs.flag("mine");
  const hideOwn = qs.flag("hideown");
  const planner = usePlannerIndex();

  const paramString = qs.params.toString();
  const selection: Selection = useMemo(() => {
    const p = new URLSearchParams(paramString);
    return Object.fromEntries(FACET_KEYS.map((k) => [k, p.getAll(k)]));
  }, [paramString]);

  const data = state.status === "ready" ? state.data : null;
  const ctx = useMemo(() => (data ? buildContextIndex(data) : null), [data]);
  const facets = useMemo(() => (ctx ? [...deadlineFacets(ctx), { key: "obligation", values: (e: DeadlineEvent) => [obligationOf(e)] }] : []), [ctx]);
  const myIds = useMemo(() => (data && planner ? myCatalogueEventIds(data, planner.data) : null), [data, planner]);
  const own = useMemo(() => (planner && !hideOwn ? personalItems(planner.data) : []), [planner, hideOwn]);
  const events = useMemo(() => (data?.deadlines ?? []).slice().sort(compareEvents), [data]);

  const predicates: Predicate<DeadlineEvent>[] = useMemo(() => {
    const list: Predicate<DeadlineEvent>[] = [];
    if (query.trim() && ctx) list.push((e) => eventMatchesQuery(e, ctx(e), query));
    if (from) list.push((e) => e.localDate >= from);
    if (to) list.push((e) => e.localDate <= to);
    if (mineOnly && myIds) list.push((e) => myIds.has(e.id));
    return list;
  }, [query, from, to, ctx, mineOnly, myIds]);

  const filtered = useMemo(() => applyFilters(events, facets, selection, predicates), [events, facets, selection, predicates]);

  const options = useMemo(() => {
    const empty: Record<string, MultiSelectOption[]> = {};
    if (!ctx) return empty;
    const counts = (key: string) => facetCounts(events, facets, selection, key, predicates);
    const fixed = (key: string, order: readonly string[], labels: Record<string, string>) => {
      const c = counts(key);
      return order.map((v) => ({ value: v, label: labels[v] ?? v, count: c.get(v) ?? 0 }));
    };
    const open = (key: string, sortKey: (v: string) => string, label: (v: string) => string) => {
      const c = counts(key);
      const all = new Set(events.flatMap((e) => facets.find((f) => f.key === key)!.values(e)));
      return [...all]
        .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
        .map((v) => ({ value: v, label: label(v), count: c.get(v) ?? 0 }));
    };
    return {
      category: fixed("category", DEADLINE_CATEGORY_ORDER, DEADLINE_CATEGORY_LABEL),
      obligation: fixed("obligation", OBLIGATION_ORDER, OBLIGATION_LABEL),
      country: open("country", countrySortKey, countryOptionLabel),
      institution: open("institution", nameSortKey, (v) => v),
      round: fixed("round", ROUND_ORDER, ROUND_LABEL),
      coverage: fixed("coverage", [...COVERAGE_ORDER, "none"], LINKED_COVERAGE_LABEL),
      evidence: fixed("evidence", EVIDENCE_FILTER_ORDER, EVIDENCE_FILTER_LABEL),
    } as Record<string, MultiSelectOption[]>;
  }, [ctx, events, facets, selection, predicates]);

  const filterSignature = FILTER_KEYS.map((k) => `${k}=${qs.params.getAll(k).join("|")}`).join("&") + `&past=${showPast}`;
  const [paging, setPaging] = useState({ signature: filterSignature, limit: AGENDA_PAGE });
  const agendaLimit = paging.signature === filterSignature ? paging.limit : AGENDA_PAGE;

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  const dataset = state.data;
  const context = ctx!;

  if (!dataset.deadlines) {
    return (
      <div className="ap-page">
        <div className="ap-page__header">
          <h1 className="ap-page__title">Deadline calendar</h1>
        </div>
        <EmptyState title="This snapshot has no deadline calendar" message="Regenerate the catalogue data to include the deadline feed." />
      </div>
    );
  }

  const total = events.length;
  const upcoming = filtered.filter((e) => e.localDate >= today);
  const pastCount = filtered.length - upcoming.length;
  const within = (n: number) => upcoming.filter((e) => (daysBetween(today, e.localDate) ?? Infinity) <= n).length;
  const openEvent = openId ? (events.find((e) => eventHasId(e, openId)) ?? null) : null;
  const facetCount = FACET_KEYS.reduce((n, k) => n + (selection[k]?.length ?? 0), 0) + (from ? 1 : 0) + (to ? 1 : 0);
  const activeCount = facetCount + (query.trim() ? 1 : 0);

  function resetAll() {
    qs.update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  }

  function exportEvents(list: DeadlineEvent[], filename: string) {
    downloadText(filename, buildIcs(list, { snapshotDate: dataset.snapshotDate, context }), "text/calendar;charset=utf-8");
  }

  const facetMeta: { key: (typeof FACET_KEYS)[number]; label: string; icon: ReactNode; width?: number; searchable?: boolean }[] = [
    { key: "category", label: "Deadline type", icon: <Tags size={16} />, searchable: false, width: 300 },
    { key: "obligation", label: "What is due", icon: <Tags size={16} />, searchable: false, width: 340 },
    { key: "country", label: "Country", icon: <Earth size={16} /> },
    { key: "institution", label: "Institution", icon: <University size={16} />, width: 420 },
    { key: "round", label: "Funding round", icon: <Wallet size={16} />, searchable: false, width: 320 },
    { key: "coverage", label: "Linked coverage", icon: <Wallet size={16} />, searchable: false, width: 340 },
    { key: "evidence", label: "Evidence", icon: <ShieldCheck size={16} />, searchable: false, width: 300 },
  ];

  const chips = [
    ...(query.trim() ? [{ key: "q", label: `Search: “${query.trim()}”`, remove: () => qs.update({ q: null }) }] : []),
    ...FACET_KEYS.flatMap((k) =>
      (selection[k] ?? []).map((v) => ({
        key: `${k}-${v}`,
        label: `${facetMeta.find((f) => f.key === k)!.label}: ${options[k]?.find((o) => o.value === v)?.label ?? v}`,
        remove: () => qs.update({ [k]: selection[k].filter((x) => x !== v) }),
      })),
    ),
    ...(from ? [{ key: "from", label: `From ${formatIsoDate(from)}`, remove: () => qs.update({ from: null }) }] : []),
    ...(to ? [{ key: "to", label: `Until ${formatIsoDate(to)}`, remove: () => qs.update({ to: null }) }] : []),
    ...(mineOnly ? [{ key: "mine", label: "My opportunities only", remove: () => qs.update({ mine: null }) }] : []),
  ];
  const ownInRange = own.filter((i) => (!from || i.date >= from) && (!to || i.date <= to));
  const ownByDate = new Map<string, PersonalItem[]>();
  ownInRange.forEach((i) => ownByDate.set(i.date, [...(ownByDate.get(i.date) ?? []), i]));
  const ownUpcoming = ownInRange.filter((i) => i.date >= today);
  const ownList = (date: string) => ownByDate.get(date) ?? [];
  const ownItem = (i: PersonalItem) => (
    <li key={i.id} className="ap-own" data-done={i.done ? "true" : undefined}>
      <UserRound size={14} aria-hidden="true" />
      <span className="ap-own__kind">{PERSONAL_KIND_LABEL[i.kind]}</span>
      <Link to={i.to} className="ap-own__title">
        {i.title}
      </Link>
    </li>
  );
  function exportOwn() {
    downloadText("my-planner-dates-private.ics", buildPersonalIcs(ownUpcoming, new Date().toISOString()), "text/calendar;charset=utf-8");
  }

  const openDetails = (id: string) => qs.update({ event: id });
  const titleButton = (e: DeadlineEvent) => (title: ReactNode) => (
    <button type="button" className="ap-linkbtn ap-deadline__open" aria-haspopup="dialog" onClick={() => openDetails(e.id)}>
      {title}
    </button>
  );

  // ---------- month view data ----------
  const grid = monthGrid(month);
  const byDate = new Map<string, DeadlineEvent[]>();
  filtered.forEach((e) => byDate.set(e.localDate, [...(byDate.get(e.localDate) ?? []), e]));
  const inMonth = filtered.filter((e) => e.localDate.startsWith(month)).length;
  const maxPills = 3;

  // ---------- agenda data ----------
  const agendaSource = showPast ? filtered : upcoming;
  const agendaShown = agendaSource.slice(0, agendaLimit);
  const agendaGroups: { date: string; items: DeadlineEvent[]; own: PersonalItem[] }[] = [];
  agendaShown.forEach((e) => {
    const last = agendaGroups[agendaGroups.length - 1];
    if (last && last.date === e.localDate) last.items.push(e);
    else agendaGroups.push({ date: e.localDate, items: [e], own: [] });
  });
  // Personal dates join the agenda within the range already shown (they never extend or reorder catalogue paging).
  const lastShown = agendaShown.length ? agendaShown[agendaShown.length - 1].localDate : null;
  for (const i of showPast ? ownInRange : ownUpcoming) {
    if (lastShown && i.date > lastShown && agendaSource.length > agendaShown.length) continue;
    const g = agendaGroups.find((x) => x.date === i.date);
    if (g) g.own.push(i);
    else agendaGroups.push({ date: i.date, items: [], own: [i] });
  }
  agendaGroups.sort((a, b) => a.date.localeCompare(b.date));

  const dayList = (date: string) => byDate.get(date) ?? [];

  const dayPanel = (
    <section className="ap-panel ap-cal__day-panel" aria-labelledby="day-title">
      <h2 id="day-title" className="ap-cal-side__title">
        {selectedDate ? `${weekdayOf(selectedDate)} ${formatIsoDate(selectedDate)}` : "No date selected"}
      </h2>
      {selectedDate && ownList(selectedDate).length > 0 && <ul role="list" className="ap-ownlist">{ownList(selectedDate).map(ownItem)}</ul>}
      {selectedDate ? (
        dayList(selectedDate).length === 0 ? (
          <p className="ap-panel__empty">No deadlines on this date with the current filters.</p>
        ) : (
          <ol role="list" className="ap-deadlines">
            {dayList(selectedDate).map((e) => (
              <li key={e.id}>
                <DeadlineItem event={e} context={context(e)} today={today} showDate={false} renderTitle={titleButton(e)} />
              </li>
            ))}
          </ol>
        )
      ) : (
        <p className="ap-panel__empty">
          Select a date to list its deadlines. {inMonth === 0 ? "No deadlines fall in this month with the current filters." : ""}
        </p>
      )}
    </section>
  );

  return (
    <div className="ap-page ap-calpage">
      <div className="ap-page__header">
        <h1 className="ap-page__title">Deadline calendar</h1>
        <p className="ap-page__lede">
          Official dates as each source published them, in its own time zone. Open one to see it in your own time zone.
        </p>
      </div>

      <div className="ap-calpage__layout">
        <div className="ap-calpage__main">
          <section className="ap-filterbar ap-calpage__filters" aria-label="Search and filters">
            <div className="ap-filterbar__row">
              <SearchInput
                id="calendar-search"
                label="Search deadlines"
                placeholder="Search programmes, scholarships or institutions"
                value={query}
                onChange={(v) => qs.update({ q: v })}
              />
              <Button
                className="ap-cal-filters-toggle"
                icon={<ListFilter size={16} />}
                aria-expanded={filtersOpen}
                aria-controls="calendar-filters"
                onClick={() => setFiltersOpen((v) => !v)}
              >
                Filters{facetCount > 0 ? ` (${facetCount})` : ""}
              </Button>
            </div>
            <div id="calendar-filters" className="ap-filterbar__row ap-cal-filters" data-open={filtersOpen ? "true" : undefined}>
              {facetMeta.map((f) => (
                <MultiSelect
                  key={f.key}
                  label={f.label}
                  icon={f.icon}
                  options={options[f.key] ?? []}
                  selected={selection[f.key] ?? []}
                  onChange={(v) => qs.update({ [f.key]: v })}
                  panelWidth={f.width}
                  searchable={f.searchable ?? true}
                  renderOption={f.key === "country" ? (o) => <CountryFlag label={o.value} /> : undefined}
                />
              ))}
              <div className="ap-daterange" role="group" aria-label="Date range">
                <label className="ap-daterange__field">
                  <span>From</span>
                  <input className="ap-input" type="date" value={from} max={to || undefined} onChange={(e) => qs.update({ from: e.target.value })} />
                </label>
                <label className="ap-daterange__field">
                  <span>Until</span>
                  <input className="ap-input" type="date" value={to} min={from || undefined} onChange={(e) => qs.update({ to: e.target.value })} />
                </label>
              </div>
            </div>
            {planner && (
              <div className="ap-filterbar__row ap-filterbar__row--chips">
                <ToggleChip pressed={mineOnly} onChange={(v) => qs.update({ mine: v })}>
                  My opportunities only
                </ToggleChip>
                <ToggleChip pressed={!hideOwn} onChange={(v) => qs.update({ hideown: !v })}>
                  Show my own dates
                </ToggleChip>
              </div>
            )}
            {chips.length > 0 && (
              <div className="ap-filterbar__applied" role="group" aria-label="Applied filters">
                {chips.map((c) => (
                  <RemovableChip key={c.key} label={c.label} onRemove={c.remove}>
                    {c.label}
                  </RemovableChip>
                ))}
              </div>
            )}
          </section>

          <div className="ap-results-bar">
            <p className="ap-results-bar__count num" role="status" aria-live="polite">
              {filtered.length === total ? `${total} deadlines` : `${filtered.length} of ${total} deadlines`}
              {view === "month" ? ` · ${inMonth} in ${monthLabel(month)}` : ""}
            </p>
            {activeCount > 0 && (
              <button type="button" className="ap-linkbtn" onClick={resetAll}>
                Reset all filters
              </button>
            )}
            <div className="ap-results-bar__controls">
              <SegmentedControl<View>
                label="Calendar view"
                size="sm"
                value={view}
                onChange={(v) => qs.update({ view: v })}
                options={[
                  { value: "agenda", label: "Agenda", icon: <List size={16} /> },
                  { value: "month", label: "Month", icon: <CalendarDays size={16} /> },
                ]}
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No deadlines match these filters"
              message="Filters of different kinds must all match. Remove one, widen the date range, or reset everything."
              action={
                <div className="ap-state__actions">
                  {chips.length > 0 && (
                    <Button onClick={chips[chips.length - 1].remove}>Remove last filter ({chips[chips.length - 1].label})</Button>
                  )}
                  <Button variant="primary" onClick={resetAll}>
                    Reset all filters
                  </Button>
                </div>
              }
            />
          ) : view === "month" ? (
            <div className="ap-cal">
              <div className="ap-cal__main">
                <div className="ap-cal__nav">
                  <IconButton label="Previous month" icon={<ChevronLeft size={18} />} variant="secondary" onClick={() => qs.update({ month: shiftMonth(month, -1), date: null })} />
                  <h2 className="ap-cal__title" aria-live="polite">
                    {monthLabel(month)}
                  </h2>
                  <IconButton label="Next month" icon={<ChevronRight size={18} />} variant="secondary" onClick={() => qs.update({ month: shiftMonth(month, 1), date: null })} />
                  <Button size="sm" onClick={() => qs.update({ month: today.slice(0, 7), date: today })}>
                    Today
                  </Button>
                </div>
                <table className="ap-cal__grid">
                  <caption className="visually-hidden">
                    Deadlines in {monthLabel(month)}, weeks starting Monday. {inMonth} deadlines this month.
                  </caption>
                  <thead>
                    <tr>
                      {WEEKDAYS.map((d) => (
                        <th key={d} scope="col">
                          <abbr title={d}>{d.slice(0, 3)}</abbr>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 6 }, (_, w) => grid.slice(w * 7, w * 7 + 7)).map((week) => (
                      <tr key={week[0]}>
                        {week.map((date) => {
                          const list = dayList(date);
                          const mine = ownList(date);
                          const outside = !date.startsWith(month);
                          const isToday = date === today;
                          const isSelected = date === selectedDate;
                          const more = list.length - maxPills;
                          return (
                            <td
                              key={date}
                              data-outside={outside ? "true" : undefined}
                              data-today={isToday ? "true" : undefined}
                              data-selected={isSelected ? "true" : undefined}
                              data-has={list.length || mine.length ? "true" : undefined}
                            >
                              <button
                                type="button"
                                className="ap-cal__day num"
                                aria-pressed={isSelected}
                                aria-label={`${weekdayOf(date)} ${formatIsoDate(date)}${isToday ? ", today" : ""}, ${list.length === 0 ? "no deadlines" : list.length === 1 ? "1 deadline" : `${list.length} deadlines`}${mine.length ? `, ${mine.length} of your own` : ""}`}
                                onClick={() => qs.update({ date: isSelected ? null : date, month: date.slice(0, 7) })}
                              >
                                {Number(date.slice(8))}
                                {list.length > 0 && <span className="ap-cal__count" aria-hidden="true">{list.length}</span>}
                              </button>
                              {mine.length > 0 && (
                                <span className="ap-cal__own" aria-hidden="true" title={mine.map((i) => i.title).join(", ")}>
                                  <UserRound size={11} /> {mine.length}
                                </span>
                              )}
                              {list.length > 0 && (
                                <ul role="list" className="ap-cal__events">
                                  {list.slice(0, maxPills).map((e) => {
                                    const first = context(e).opportunities[0];
                                    return (
                                      <li key={e.id}>
                                        <button
                                          type="button"
                                          className="ap-cal__pill"
                                          data-class={e.class}
                                          data-conflict={e.conflict ? "true" : undefined}
                                          aria-haspopup="dialog"
                                          onClick={() => openDetails(e.id)}
                                        >
                                          {e.conflict && <GitCompareArrows size={12} aria-hidden="true" />}
                                          {e.localTime && <span className="ap-cal__pill-time num">{e.localTime}</span>}
                                          <span className="ap-cal__pill-name">{first?.name ?? e.id}</span>
                                          <span className="visually-hidden">, {eventKindLabel(e)}</span>
                                        </button>
                                      </li>
                                    );
                                  })}
                                  {more > 0 && (
                                    <li>
                                      <button
                                        type="button"
                                        className="ap-cal__more"
                                        aria-label={`Show all ${list.length} deadlines on ${formatIsoDate(date)}`}
                                        onClick={() => qs.update({ date, month: date.slice(0, 7) })}
                                      >
                                        +{more} more
                                      </button>
                                    </li>
                                  )}
                                </ul>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <section className="ap-agenda" aria-label="Agenda">
              {!showPast && pastCount > 0 && (
                <p className="ap-agenda__past ap-muted-line">
                  {pastCount} earlier {pastCount === 1 ? "deadline is" : "deadlines are"} hidden.{" "}
                  <button type="button" className="ap-linkbtn" onClick={() => qs.update({ past: true })}>
                    Show earlier deadlines
                  </button>
                </p>
              )}
              {showPast && (
                <p className="ap-agenda__past ap-muted-line">
                  Including deadlines that have passed.{" "}
                  <button type="button" className="ap-linkbtn" onClick={() => qs.update({ past: null })}>
                    Hide earlier deadlines
                  </button>
                </p>
              )}
              {agendaGroups.length === 0 ? (
                <p className="ap-panel__empty">No upcoming deadlines match. Earlier deadlines can be shown above.</p>
              ) : (
                <div className="ap-agenda__list">
                  {agendaGroups.map((g) => (
                    <div key={g.date} className="ap-agenda__group" data-past={g.date < today ? "true" : undefined}>
                      <AgendaDate date={g.date} today={today} />
                      <div className="ap-agenda__items">
                        {g.own.length > 0 && <ul role="list" className="ap-ownlist">{g.own.map(ownItem)}</ul>}
                        {g.items.length > 0 && (
                          <ol role="list" className="ap-deadlines ap-deadlines--agenda">
                            {g.items.map((e) => (
                              <li key={e.id}>
                                <DeadlineItem event={e} context={context(e)} today={today} showDate={false} layout="agenda" renderTitle={titleButton(e)} />
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {agendaSource.length > agendaShown.length && (
                <div className="ap-more-results">
                  <p className="ap-muted-line num">
                    Showing {agendaShown.length} of {agendaSource.length}
                  </p>
                  <Button onClick={() => setPaging({ signature: filterSignature, limit: agendaLimit + AGENDA_PAGE })}>
                    Show {Math.min(AGENDA_PAGE, agendaSource.length - agendaShown.length)} more
                  </Button>
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="ap-calpage__aside" aria-label="Calendar summary, time zone and export">
          {view === "month" && filtered.length > 0 && dayPanel}
          <section className="ap-cal-side" aria-labelledby="cal-glance">
            <h2 id="cal-glance" className="ap-cal-side__title">
              At a glance
            </h2>
            <dl className="ap-cal-summary" aria-label="Upcoming deadlines summary">
              <div>
                <dt>Next 7 days</dt>
                <dd className="num">{within(7)}</dd>
              </div>
              <div>
                <dt>Next 30 days</dt>
                <dd className="num">{within(30)}</dd>
              </div>
              <div>
                <dt>Upcoming</dt>
                <dd className="num">{upcoming.length}</dd>
              </div>
              <div>
                <dt>Already passed</dt>
                <dd className="num">{pastCount}</dd>
              </div>
            </dl>
            <p className="ap-cal-side__note num">Counted from today, {formatIsoDate(today)}, with the current filters. Catalogue snapshot {formatIsoDate(dataset.snapshotDate)}.</p>
          </section>
          <section className="ap-cal-side" aria-label="Your time">
            <TimeZonePicker />
          </section>
          <section className="ap-cal-side" aria-labelledby="cal-export">
            <h2 id="cal-export" className="ap-cal-side__title">
              Export
            </h2>
            <div className="ap-cal-side__actions">
              <Button
                size="sm"
                icon={<Download size={16} />}
                disabled={upcoming.length === 0}
                onClick={() => exportEvents(upcoming, `catalogue-deadlines-${dataset.snapshotDate}.ics`)}
              >
                Export {upcoming.length} upcoming (.ics)
              </Button>
              {ownUpcoming.length > 0 && (
                <Button size="sm" variant="ghost" icon={<FileLock size={16} />} onClick={exportOwn} title="Only your own tasks, targets and test dates; keep this file private.">
                  My dates (private .ics)
                </Button>
              )}
            </div>
            <p className="ap-cal-side__note">Saves a calendar file to your device with the dates as published. Nothing is synced or sent anywhere.</p>
          </section>
        </aside>
      </div>

      <Sheet
        open={!!openEvent}
        onClose={() => qs.update({ event: null })}
        title={openEvent ? eventKindLabel(openEvent) : "Deadline"}
        subtitle={openEvent ? `${formatIsoDate(openEvent.localDate)} · ${context(openEvent).opportunities[0]?.name ?? openEvent.id}` : undefined}
        placement={isMobile ? "bottom" : "side"}
      >
        {openEvent && (
          <DeadlineDetail
            event={openEvent}
            context={context(openEvent)}
            data={dataset}
            today={today}
            onOpenEvent={openDetails}
            onExport={() => exportEvents([openEvent], `deadline-${openEvent.id}.ics`)}
          />
        )}
      </Sheet>
      {openId && !openEvent && (
        <p className="ap-muted-line" role="status">
          The linked deadline ({openId}) is not in this snapshot.
        </p>
      )}
    </div>
  );
}
