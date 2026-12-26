import { useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Present => the column is sortable. Nulls always sort last, whatever the direction. */
  sortValue?: (row: T) => string | number | null;
  numeric?: boolean;
  /** Row header column (one per table) - read by screen readers when moving across a row. */
  rowHeader?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  caption: string;
  /** Hide the caption visually (it stays the table's accessible name). */
  captionHidden?: boolean;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  initialSort?: { key: string; dir: "asc" | "desc" };
  /** Render only the first N rows after sorting (sorting always applies to the full row set). */
  limit?: number;
}

/** Accessible data table: a focusable, labelled scroll region (keyboard users can scroll it), a caption,
 * scoped headers, sortable columns exposed with aria-sort, sticky header and tabular numerals. */
export function DataTable<T>({ caption, captionHidden = false, columns, rows, rowKey, initialSort, limit }: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort ?? null);
  const captionId = useId();

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const get = col.sortValue;
    const factor = sort.dir === "asc" ? 1 : -1;
    return rows
      .map((row, index) => ({ row, index, v: get(row) }))
      .sort((a, b) => {
        if (a.v === null && b.v === null) return a.index - b.index;
        if (a.v === null) return 1;
        if (b.v === null) return -1;
        const cmp = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : String(a.v).localeCompare(String(b.v));
        return cmp * factor || a.index - b.index;
      })
      .map((x) => x.row);
  }, [rows, columns, sort]);

  function toggleSort(key: string) {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
  }

  return (
    <div className="ap-table-region" role="region" aria-labelledby={captionId} tabIndex={0}>
      <table className="ap-table">
        <caption id={captionId} className={captionHidden ? "visually-hidden" : "ap-table__caption"}>
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              const ariaSort = active ? (sort!.dir === "asc" ? "ascending" : "descending") : c.sortValue ? "none" : undefined;
              return (
                <th key={c.key} scope="col" aria-sort={ariaSort} className={`${c.numeric ? "is-numeric" : ""} ${c.className ?? ""}`.trim()}>
                  {c.sortValue ? (
                    <button type="button" className="ap-table__sort" onClick={() => toggleSort(c.key)}>
                      {c.header}
                      <span aria-hidden="true" className="ap-table__sort-icon" data-active={active ? "true" : undefined}>
                        {active ? sort!.dir === "asc" ? <ArrowUp size={14} /> : <ArrowDown size={14} /> : <ArrowUpDown size={14} />}
                      </span>
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {(limit === undefined ? sorted : sorted.slice(0, limit)).map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) =>
                c.rowHeader ? (
                  <th key={c.key} scope="row" className={`${c.numeric ? "is-numeric num" : ""} ${c.className ?? ""}`.trim()}>
                    {c.cell(row)}
                  </th>
                ) : (
                  <td key={c.key} className={`${c.numeric ? "is-numeric num" : ""} ${c.className ?? ""}`.trim()}>
                    {c.cell(row)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
