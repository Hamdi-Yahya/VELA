import { useMemo, useState, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Columns3,
  Copy,
  Eye,
  Filter,
  Search,
  X,
} from "lucide-react";
import { Dialog } from "./Dialog";

export interface DataColumn<TData extends object> {
  id: string;
  header: string;
  accessorKey?: keyof TData & string;
  accessorFn?: (row: TData) => unknown;
  cell?: (row: TData) => ReactNode;
  numeric?: boolean;
  sortable?: boolean;
}

interface DataTableProps<TData extends object> {
  data: TData[];
  columns: DataColumn<TData>[];
  maxHeight?: number;
  onRowClick?: (row: TData) => void;
  emptyText?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  columnToggle?: boolean;
  inspectable?: boolean;
  copyable?: boolean;
}

/**
 * Tabel data monokrom interaktif (design.md §6.2, §8.3, §9):
 * header sticky, sort klik header, pencarian/filter kolom, visibilitas kolom,
 * salin nilai sel, detail baris, dan scroll horizontal di dalam kartu.
 */
export default function DataTable<TData extends object>({
  data,
  columns,
  maxHeight = 420,
  onRowClick,
  emptyText = "Tidak ada data untuk ditampilkan.",
  searchable = false,
  searchPlaceholder = "Cari di tabel…",
  columnToggle,
  inspectable = false,
  copyable = true,
}: DataTableProps<TData>) {
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCol, setFilterCol] = useState<string>("__all__");
  const [hiddenCols, setHiddenCols] = useState<string[]>([]);
  const [copiedCell, setCopiedCell] = useState<string | null>(null);
  const [inspectedRow, setInspectedRow] = useState<TData | null>(null);

  const safeData = Array.isArray(data) ? data : [];
  const showColToggle = columnToggle ?? columns.length > 5;
  const showToolbar = searchable || showColToggle;

  const getValue = (row: TData, col: DataColumn<TData>): unknown => {
    if (col.accessorFn) return col.accessorFn(row);
    if (col.accessorKey) return (row as Record<string, unknown>)[col.accessorKey];
    return undefined;
  };

  const visibleColumns = useMemo(() => {
    const filtered = columns.filter((c) => !hiddenCols.includes(c.id));
    return filtered.length > 0 ? filtered : columns.slice(0, 1);
  }, [columns, hiddenCols]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return safeData;
    const colsToCheck =
      filterCol === "__all__"
        ? columns
        : columns.filter((c) => c.id === filterCol);
    return safeData.filter((row) =>
      colsToCheck.some((col) => {
        const v = getValue(row, col);
        return v !== null && v !== undefined && String(v).toLowerCase().includes(q);
      })
    );
  }, [safeData, columns, searchQuery, filterCol]);

  const sortedData = useMemo(() => {
    if (!sortCol) return filteredData;
    const col = columns.find((c) => c.id === sortCol);
    if (!col) return filteredData;

    return [...filteredData].sort((a, b) => {
      const va = getValue(a, col);
      const vb = getValue(b, col);
      if (va === vb) return 0;
      if (va === null || va === undefined || va === "") return 1;
      if (vb === null || vb === undefined || vb === "") return -1;

      let cmp = 0;
      if (typeof va === "number" && typeof vb === "number") {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), "id-ID");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filteredData, columns, sortCol, sortDir]);

  const toggleSort = (colId: string) => {
    if (sortCol !== colId) {
      setSortCol(colId);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortCol(null);
    }
  };

  const toggleColVisibility = (colId: string) => {
    setHiddenCols((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const handleCopy = (cellKey: string, val: unknown) => {
    if (!copyable || val === null || val === undefined || val === "") return;
    void navigator.clipboard?.writeText(String(val));
    setCopiedCell(cellKey);
    setTimeout(() => setCopiedCell((cur) => (cur === cellKey ? null : cur)), 1300);
  };

  if (!safeData.length) {
    return (
      <p
        className="text-[13px] text-muted py-6 border border-line bg-surface px-4"
        style={{ borderRadius: "var(--radius-md)" }}
      >
        {emptyText}
      </p>
    );
  }

  return (
    <div className="space-y-2.5 min-w-0">
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
            {searchable && (
              <>
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search
                    size={13}
                    strokeWidth={1.5}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pl-8 pr-7 py-1.5 text-[13px] bg-surface border border-line text-fg placeholder:text-muted focus:outline-none focus:border-line-strong transition-colors duration-[120ms] ease-out"
                    style={{ borderRadius: "var(--radius-sm)" }}
                    aria-label={searchPlaceholder}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-fg cursor-pointer"
                      aria-label="Hapus pencarian"
                    >
                      <X size={12} strokeWidth={1.5} />
                    </button>
                  )}
                </div>

                <div
                  className="inline-flex items-center gap-1.5 bg-surface border border-line px-2 py-1.5 text-xs text-muted"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Filter size={12} strokeWidth={1.5} />
                  <select
                    value={filterCol}
                    onChange={(e) => setFilterCol(e.target.value)}
                    className="bg-transparent text-fg text-xs focus:outline-none cursor-pointer"
                    aria-label="Filter berdasarkan kolom"
                  >
                    <option value="__all__">Semua kolom</option>
                    {columns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.header}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-muted tabular-nums">
              {sortedData.length.toLocaleString("id-ID")}
              {sortedData.length !== safeData.length
                ? ` / ${safeData.length.toLocaleString("id-ID")}`
                : ""}{" "}
              baris
            </span>

            {showColToggle && (
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-line-strong transition-colors duration-[120ms] ease-out cursor-pointer"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <Columns3 size={13} strokeWidth={1.5} className="text-muted" />
                    <span>Kolom</span>
                    <span className="text-[11px] font-mono tabular-nums text-muted">
                      ({visibleColumns.length}/{columns.length})
                    </span>
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-56 max-h-72 overflow-y-auto bg-surface border border-line p-2 dora-panel-enter"
                    style={{
                      borderRadius: "var(--radius-md)",
                      boxShadow: "var(--popover-shadow)",
                    }}
                  >
                    <div className="flex items-center justify-between px-2 py-1 mb-1 border-b border-line">
                      <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted">
                        Tampilkan kolom
                      </span>
                      {hiddenCols.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setHiddenCols([])}
                          className="text-xs text-fg underline underline-offset-4 cursor-pointer"
                        >
                          Semua
                        </button>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      {columns.map((col) => {
                        const visible = !hiddenCols.includes(col.id);
                        return (
                          <label
                            key={col.id}
                            className="flex items-center gap-2 px-2 py-1.5 text-xs text-fg-2 hover:bg-subtle cursor-pointer select-none"
                            style={{ borderRadius: "var(--radius-sm)" }}
                          >
                            <input
                              type="checkbox"
                              checked={visible}
                              disabled={visible && visibleColumns.length <= 1}
                              onChange={() => toggleColVisibility(col.id)}
                              className="accent-line-strong w-3.5 h-3.5"
                            />
                            <span className="truncate font-mono text-xs">
                              {col.header}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            )}
          </div>
        </div>
      )}

      <div
        className="border border-line bg-surface overflow-auto max-w-full"
        style={{ maxHeight, borderRadius: "var(--radius-md)" }}
      >
        <table className="w-full border-collapse text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-subtle border-b border-line">
            <tr>
              {inspectable && (
                <th className="w-9 px-2 py-2.5 text-center text-xs font-medium text-muted">
                  #
                </th>
              )}
              {visibleColumns.map((col) => {
                const canSort = col.sortable !== false;
                const isSorted = sortCol === col.id;
                return (
                  <th
                    key={col.id}
                    className={[
                      "px-3.5 py-2.5 text-xs font-medium text-fg-2 whitespace-nowrap select-none",
                      col.numeric ? "text-right" : "text-left",
                    ].join(" ")}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.id)}
                        className={[
                          "inline-flex items-center gap-1 transition-colors duration-[120ms] ease-out cursor-pointer",
                          isSorted ? "text-fg font-semibold" : "hover:text-fg",
                        ].join(" ")}
                      >
                        {col.header}
                        {isSorted ? (
                          sortDir === "asc" ? (
                            <ArrowUp size={11} strokeWidth={1.5} className="text-fg shrink-0" />
                          ) : (
                            <ArrowDown size={11} strokeWidth={1.5} className="text-fg shrink-0" />
                          )
                        ) : (
                          <ArrowUpDown size={11} strokeWidth={1.5} className="text-muted shrink-0" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-line">
            {sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + (inspectable ? 1 : 0)}
                  className="px-4 py-8 text-center text-[13px] text-muted"
                >
                  Tidak ada baris yang cocok dengan “{searchQuery}”.
                </td>
              </tr>
            ) : (
              sortedData.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  onClick={() => onRowClick?.(row)}
                  className={[
                    "transition-colors duration-[120ms] ease-out",
                    onRowClick
                      ? "cursor-pointer hover:bg-subtle"
                      : "hover:bg-subtle/70",
                  ].join(" ")}
                >
                  {inspectable && (
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedRow(row);
                        }}
                        className="text-muted hover:text-fg p-1 hover:bg-subtle transition-colors cursor-pointer"
                        style={{ borderRadius: "var(--radius-sm)" }}
                        title="Lihat detail baris"
                        aria-label="Lihat detail baris"
                      >
                        <Eye size={13} strokeWidth={1.5} />
                      </button>
                    </td>
                  )}
                  {visibleColumns.map((col) => {
                    const raw = getValue(row, col);
                    const cellKey = `${rIdx}-${col.id}`;
                    const isCopied = copiedCell === cellKey;
                    const canCopy =
                      copyable &&
                      !onRowClick &&
                      raw !== null &&
                      raw !== undefined &&
                      raw !== "";

                    return (
                      <td
                        key={col.id}
                        onClick={
                          canCopy
                            ? (e) => {
                                e.stopPropagation();
                                handleCopy(cellKey, raw);
                              }
                            : undefined
                        }
                        title={canCopy ? "Klik untuk menyalin nilai" : undefined}
                        className={[
                          "px-3.5 py-2.5 text-fg whitespace-nowrap",
                          col.numeric ? "text-right tabular-nums" : "text-left",
                          canCopy ? "cursor-copy group/cell" : "",
                        ].join(" ")}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>
                            {col.cell
                              ? col.cell(row)
                              : raw === null || raw === undefined
                                ? "—"
                                : String(raw)}
                          </span>
                          {canCopy && (
                            <span
                              className={[
                                "transition-opacity duration-[120ms]",
                                isCopied
                                  ? "opacity-100 text-fg"
                                  : "opacity-0 group-hover/cell:opacity-70 text-muted",
                              ].join(" ")}
                              aria-hidden
                            >
                              {isCopied ? (
                                <Check size={11} strokeWidth={1.5} />
                              ) : (
                                <Copy size={10} strokeWidth={1.5} />
                              )}
                            </span>
                          )}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog
        open={!!inspectedRow}
        onClose={() => setInspectedRow(null)}
        title="Detail baris data"
        description="Klik nilai mana pun untuk menyalin."
        size="md"
      >
        {inspectedRow && (
          <dl className="divide-y divide-line max-h-[60vh] overflow-y-auto text-[13px]">
            {columns.map((col) => {
              const raw = getValue(inspectedRow, col);
              const valStr =
                raw === null || raw === undefined || raw === "" ? "—" : String(raw);
              const key = `inspect-${col.id}`;
              const isCopied = copiedCell === key;
              return (
                <div
                  key={col.id}
                  className="py-2.5 flex items-start justify-between gap-4"
                >
                  <dt className="font-mono text-muted shrink-0">{col.header}</dt>
                  <dd className="text-right min-w-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(key, raw)}
                      className="inline-flex items-center gap-1.5 font-medium text-fg hover:underline break-all text-right cursor-pointer"
                    >
                      <span>{valStr}</span>
                      {isCopied ? (
                        <Check size={12} strokeWidth={1.5} className="text-good shrink-0" />
                      ) : (
                        <Copy size={11} strokeWidth={1.5} className="text-muted shrink-0" />
                      )}
                    </button>
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </Dialog>
    </div>
  );
}
