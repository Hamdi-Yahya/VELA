import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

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
}

/** Tabel data dengan sort kolom, header sticky, angka rata kanan, dan scroll internal */
export default function DataTable<TData extends object>({
  data,
  columns,
  maxHeight = 420,
  onRowClick,
  emptyText = "Tidak ada data untuk ditampilkan.",
}: DataTableProps<TData>) {
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const getValue = (row: TData, col: DataColumn<TData>): unknown => {
    if (col.accessorFn) return col.accessorFn(row);
    if (col.accessorKey) return (row as Record<string, unknown>)[col.accessorKey];
    return undefined;
  };

  const sortedData = useMemo(() => {
    if (!sortCol) return data;
    const col = columns.find((c) => c.id === sortCol);
    if (!col) return data;

    return [...data].sort((a, b) => {
      const va = getValue(a, col);
      const vb = getValue(b, col);
      if (va === vb) return 0;
      if (va === null || va === undefined || va === "") return 1;
      if (vb === null || vb === undefined || vb === "") return -1;

      let cmp = 0;
      if (typeof va === "number" && typeof vb === "number") {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), "id");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [data, columns, sortCol, sortDir]);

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

  if (!data.length) {
    return (
      <p
        className="text-sm text-muted py-6 border border-line px-4"
        style={{ borderRadius: "var(--radius-md)" }}
      >
        {emptyText}
      </p>
    );
  }

  return (
    <div
      className="border border-line bg-surface overflow-auto"
      style={{ maxHeight, borderRadius: "var(--radius-md)" }}
    >
      <table className="w-full border-collapse text-left text-[13px]">
        <thead className="sticky top-0 z-10 bg-subtle border-b border-line">
          <tr>
            {columns.map((col) => {
              const canSort = col.sortable !== false;
              const isSorted = sortCol === col.id;
              return (
                <th
                  key={col.id}
                  className={[
                    "px-3.5 py-2.5 font-medium text-fg-2 whitespace-nowrap select-none",
                    col.numeric ? "text-right" : "text-left",
                  ].join(" ")}
                >
                  {canSort ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.id)}
                      className="inline-flex items-center gap-1 hover:text-fg cursor-pointer"
                    >
                      {col.header}
                      {isSorted ? (
                        sortDir === "asc" ? (
                          <ArrowUp size={11} className="text-fg shrink-0" />
                        ) : (
                          <ArrowDown size={11} className="text-fg shrink-0" />
                        )
                      ) : (
                        <ArrowUpDown size={11} className="text-muted shrink-0" />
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
          {sortedData.map((row, rIdx) => (
            <tr
              key={rIdx}
              onClick={() => onRowClick?.(row)}
              className={[
                "transition-colors",
                onRowClick ? "cursor-pointer hover:bg-subtle" : "hover:bg-subtle/60",
              ].join(" ")}
            >
              {columns.map((col) => {
                const raw = getValue(row, col);
                return (
                  <td
                    key={col.id}
                    className={[
                      "px-3.5 py-2.5 text-fg whitespace-nowrap",
                      col.numeric ? "text-right tabular-nums" : "text-left",
                    ].join(" ")}
                  >
                    {col.cell ? col.cell(row) : raw === null || raw === undefined ? "—" : String(raw)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
