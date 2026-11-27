import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CopyX, Database, Download, History, Sparkles, Trash2 } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import DataTable, { type DataColumn } from "../../components/ui/DataTable";
import Disclosure from "../../components/ui/Disclosure";
import { Checkbox, Input } from "../../components/ui/Input";
import { Dialog } from "../../components/ui/Dialog";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import Term from "../../components/ui/Term";
import { analyzeDataset } from "../../lib/api/upload";
import { useQuickClean } from "../../lib/hooks/useQuickClean";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatInt, formatNumber, formatPercent } from "../../lib/format";
import { localDb, useLiveQuery, type DatasetVersionEntry } from "../../lib/local/db";
import type { ColumnStat, DatasetAnalysis } from "../../lib/types";

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Halaman Dataset — kamus kolom, pratinjau 50 baris, pembersihan, dan riwayat versi lokal */
export default function Dataset() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const cleanReport = useDatasetStore((s) => s.cleanReport);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const addToast = useUiStore((s) => s.addToast);

  const [columnSearch, setColumnSearch] = useState("");
  const [rowSearch, setRowSearch] = useState("");
  const [selectedColumn, setSelectedColumn] = useState<ColumnStat | null>(null);
  const [selectedCleanCols, setSelectedCleanCols] = useState<string[]>([]);
  const [reanalyzing, setReanalyzing] = useState(false);

  const {
    runQuickClean,
    downloadActiveCsv,
    cleaningStrategy,
    isCleaning,
    phase: cleanPhase,
    cleanError,
  } = useQuickClean();

  const versions = useLiveQuery(
    () => localDb.datasetVersions.orderBy("createdAt").reverse().limit(15).toArray(),
    [],
    [] as DatasetVersionEntry[]
  );

  const filteredColumns = useMemo(() => {
    if (!analysis) return [];
    const q = columnSearch.trim().toLowerCase();
    return q
      ? analysis.statistics.filter((s) => s.column.toLowerCase().includes(q))
      : analysis.statistics;
  }, [analysis, columnSearch]);

  const filteredPreviewRows = useMemo(() => {
    if (!analysis) return [];
    const q = rowSearch.trim().toLowerCase();
    const rows = analysis.preview as Record<string, unknown>[];
    if (!q) return rows;
    return rows.filter((row) =>
      analysis.column_names.some((col) => String(row[col] ?? "").toLowerCase().includes(q))
    );
  }, [analysis, rowSearch]);

  const columnTableCols = useMemo<DataColumn<ColumnStat>[]>(
    () => [
      {
        id: "column",
        accessorKey: "column",
        header: "Nama Kolom",
        cell: (row) => <span className="font-mono text-xs font-medium">{row.column}</span>,
      },
      {
        id: "dtype",
        accessorKey: "dtype",
        header: "Tipe",
        cell: (row) => <span className="text-xs text-muted">{row.dtype}</span>,
      },
      {
        id: "missing_percentage",
        accessorKey: "missing_percentage",
        header: "Kosong",
        numeric: true,
        cell: (row) => formatPercent(row.missing_percentage),
      },
      {
        id: "unique_count",
        accessorKey: "unique_count",
        header: "Nilai Unik",
        numeric: true,
        cell: (row) => formatInt(row.unique_count),
      },
      {
        id: "summary",
        header: "Ringkasan",
        sortable: false,
        cell: (s) => {
          if (s.mean !== undefined && s.mean !== null) {
            return (
              <span className="text-xs text-fg-2 tabular-nums">
                rata-rata {formatNumber(s.mean)} · rentang {formatNumber(s.min)}–{formatNumber(s.max)}
              </span>
            );
          }
          const top = s.top_values?.[0];
          return (
            <span className="text-xs text-fg-2">
              {top ? `terbanyak: "${top.value}" (${formatInt(top.frequency)})` : "—"}
            </span>
          );
        },
      },
    ],
    []
  );

  const previewColumns = useMemo<DataColumn<Record<string, unknown>>[]>(() => {
    if (!analysis) return [];
    return analysis.column_names.map((col) => ({
      id: col,
      accessorKey: col,
      header: col,
      cell: (row) => {
        const val = row[col];
        if (val === null || val === undefined || val === "") {
          return <span className="text-muted bg-subtle px-1.5 py-0.5 rounded">—</span>;
        }
        return <span className="text-xs">{String(val)}</span>;
      },
    }));
  }, [analysis]);

  const downloadDictionaryCsv = () => {
    if (!analysis) return;
    const header = ["column", "dtype", "unique_count", "missing_percentage", "sample_or_mean"];
    const lines = [header.join(",")];
    for (const s of analysis.statistics) {
      const sample =
        s.top_values?.[0]?.value ??
        (s.mean !== undefined && s.mean !== null ? formatNumber(s.mean) : "");
      lines.push(
        [s.column, s.dtype, s.unique_count, s.missing_percentage.toFixed(2), sample]
          .map(csvCell)
          .join(",")
      );
    }
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${analysis.filename.replace(/\.[^.]+$/, "")}_kamus_data.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReanalyze = async (fileToAnalyze: File) => {
    setReanalyzing(true);
    try {
      const updated = await analyzeDataset<DatasetAnalysis>(fileToAnalyze.name, fileToAnalyze);
      setDataset(updated, fileToAnalyze);
      addToast("Versi dataset selesai dimuat dan dianalisis.", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Gagal menganalisis ulang.", "error");
    } finally {
      setReanalyzing(false);
    }
  };

  const handleRestoreVersion = async (entry: DatasetVersionEntry) => {
    const file = new File(
      [entry.csvText],
      `${entry.sourceName.replace(/\.csv$/i, "")}_bersih.csv`,
      { type: "text/csv" }
    );
    await handleReanalyze(file);
  };

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Data"
          title="Dataset"
          lead="Lihat kamus kolom, pratinjau baris, dan bersihkan nilai kosong pada dataset aktif."
        />
        <EmptyState
          icon={<Database size={28} />}
          title="Belum ada dataset aktif"
          description="Unggah file CSV di halaman Overview terlebih dahulu untuk membuka kamus kolom dan pembersihan."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Data"
        title={analysis.filename}
        lead="Cari dan periksa kamus kolom, pratinjau 50 baris pertama, atau bersihkan nilai kosong."
        meta={`${formatInt(analysis.profile.rows)} baris · ${formatInt(analysis.profile.columns)} kolom · ${formatInt(analysis.profile.missing_values)} sel kosong`}
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate("/analisis")}>
            Buka Analisis Rinci
          </Button>
        }
      />

      {/* Seksi 1: Kamus kolom */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-fg">Kamus kolom</h2>
            <p className="text-xs text-muted">Klik baris kolom untuk detail statistik lengkap</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <Input
                value={columnSearch}
                onChange={(e) => setColumnSearch(e.target.value)}
                placeholder="Cari kolom…"
                aria-label="Cari kolom di kamus"
              />
            </div>
            <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={downloadDictionaryCsv}>
              Unduh Kamus CSV
            </Button>
          </div>
        </div>
        <DataTable
          data={filteredColumns}
          columns={columnTableCols}
          maxHeight={360}
          onRowClick={(row) => setSelectedColumn(row)}
        />
      </section>

      {/* Seksi 2: Pratinjau 50 baris */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-fg">Pratinjau data</h2>
            <p className="text-xs text-muted">
              Menampilkan {formatInt(filteredPreviewRows.length)} dari {formatInt(analysis.preview.length)} baris pertama
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Input
              value={rowSearch}
              onChange={(e) => setRowSearch(e.target.value)}
              placeholder="Cari isi baris…"
              aria-label="Cari isi baris pratinjau"
            />
          </div>
        </div>
        <DataTable data={filteredPreviewRows} columns={previewColumns} maxHeight={380} />
      </section>

      {/* Seksi 3: Pembersihan 1-Klik & Analisis Ulang Otomatis */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-fg">Bersihkan missing value & duplikat</h2>
            <p className="text-xs text-fg-2 mt-1">
              Klik satu tombol untuk membersihkan data dan otomatis menganalisis ulang seluruh tab. Data asli tetap aman.
            </p>
          </div>
          {sourceFile && (
            <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={downloadActiveCsv}>
              Unduh CSV Aktif
            </Button>
          )}
        </div>

        {!sourceFile ? (
          <Card padding="md">
            <p className="text-sm text-fg-2">
              Mode pratinjau tidak menyertakan file CSV mentah. Unggah file CSV asli di Overview untuk menjalankan pembersihan di server.
            </p>
          </Card>
        ) : (
          <>
            <Disclosure expandLabel="Pilih kolom tertentu (opsional)" collapseLabel="Tutup pilihan kolom">
              <Card padding="md" className="space-y-3">
                <p className="text-xs text-muted">
                  Jika tidak ada kolom yang dicentang, pembersihan diterapkan ke seluruh kolom.
                </p>
                <div className="flex flex-wrap gap-3">
                  {analysis.column_names.map((col) => (
                    <Checkbox
                      key={col}
                      label={col}
                      checked={selectedCleanCols.includes(col)}
                      onChange={(e) =>
                        setSelectedCleanCols((prev) =>
                          e.target.checked ? [...prev, col] : prev.filter((c) => c !== col)
                        )
                      }
                    />
                  ))}
                </div>
              </Card>
            </Disclosure>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-fg">
                      Isi nilai kosong (<Term id="imputasi">imputasi</Term>)
                    </h3>
                    <span className="text-xs text-muted tabular-nums">
                      {formatInt(analysis.profile.missing_values)} sel
                    </span>
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    Mengisi angka kosong dengan median dan kategori dengan modus, lalu menganalisis ulang otomatis.
                  </p>
                </div>
                <div>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Sparkles size={13} />}
                    loading={isCleaning && cleaningStrategy === "impute"}
                    disabled={isCleaning}
                    onClick={() =>
                      void runQuickClean("impute", { columns: selectedCleanCols })
                    }
                  >
                    {cleanPhase === "analyzing" && cleaningStrategy === "impute"
                      ? "Menganalisis ulang…"
                      : "Isi & Analisis Ulang"}
                  </Button>
                </div>
              </Card>

              <Card padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-fg">Hapus baris kosong</h3>
                    <span className="text-xs text-muted tabular-nums">
                      {formatInt(analysis.profile.missing_values)} sel
                    </span>
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    Menghapus baris yang mengandung sel kosong pada kolom target dan menganalisis ulang otomatis.
                  </p>
                </div>
                <div>
                  <Button
                    variant="danger-outline"
                    size="sm"
                    icon={<Trash2 size={13} />}
                    loading={isCleaning && cleaningStrategy === "drop_rows"}
                    disabled={isCleaning}
                    onClick={() =>
                      void runQuickClean("drop_rows", { columns: selectedCleanCols })
                    }
                  >
                    {cleanPhase === "analyzing" && cleaningStrategy === "drop_rows"
                      ? "Menganalisis ulang…"
                      : "Hapus Baris & Analisis"}
                  </Button>
                </div>
              </Card>

              <Card padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-fg">Hapus baris duplikat</h3>
                    <span className="text-xs text-muted tabular-nums">
                      {formatInt(analysis.profile.duplicate_rows)} baris
                    </span>
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    Menghapus baris identik berulang (mempertahankan data pertama) dan menganalisis ulang otomatis.
                  </p>
                </div>
                <div>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<CopyX size={13} />}
                    loading={isCleaning && cleaningStrategy === "drop_duplicates"}
                    disabled={isCleaning}
                    onClick={() =>
                      void runQuickClean("drop_duplicates", { columns: selectedCleanCols })
                    }
                  >
                    {cleanPhase === "analyzing" && cleaningStrategy === "drop_duplicates"
                      ? "Menganalisis ulang…"
                      : "Hapus Duplikat & Analisis"}
                  </Button>
                </div>
              </Card>
            </div>
          </>
        )}

        {cleanError && <ErrorState title="Pembersihan dataset gagal" reason={cleanError} />}

        {cleanReport && (
          <Card padding="md" tone="good" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-fg">Hasil pembersihan terakhir (sudah dianalisis ulang)</h3>
              <StatusBadge
                kind="good"
                label={
                  cleanReport.strategy === "impute"
                    ? "Imputasi selesai"
                    : cleanReport.strategy === "drop_duplicates"
                      ? "Duplikat dihapus"
                      : "Baris kosong dihapus"
                }
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-muted">Baris sebelum → sesudah</p>
                <p className="font-semibold text-fg tabular-nums">
                  {formatInt(cleanReport.rows_before)} → {formatInt(cleanReport.rows_after)}
                </p>
              </div>
              <div>
                <p className="text-muted">Sel kosong tersisa</p>
                <p className="font-semibold text-fg tabular-nums">
                  {formatInt(cleanReport.missing_before)} → {formatInt(cleanReport.missing_after)}
                </p>
              </div>
              <div>
                <p className="text-muted">Sel terisi</p>
                <p className="font-semibold text-fg tabular-nums">{formatInt(cleanReport.cells_imputed)}</p>
              </div>
              <div>
                <p className="text-muted">Baris terhapus</p>
                <p className="font-semibold text-fg tabular-nums">
                  {formatInt(cleanReport.rows_dropped)} ({formatPercent(cleanReport.percent_dropped)})
                </p>
              </div>
            </div>

            {cleanReport.imputed_columns?.length > 0 && (
              <div className="text-xs space-y-1.5">
                <p className="text-muted">Kolom yang diisi ({cleanReport.imputed_columns.length}):</p>
                <div className="flex flex-wrap gap-1.5">
                  {cleanReport.imputed_columns.slice(0, 12).map((col) => (
                    <span key={col} className="px-2 py-0.5 bg-surface border border-line font-mono text-[11px]" style={{ borderRadius: "var(--radius-sm)" }}>
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {cleanReport.dropped_empty_columns?.length > 0 && (
              <p className="text-xs text-warning">
                Kolom tanpa isi sama sekali dibuang: {cleanReport.dropped_empty_columns.join(", ")}.
              </p>
            )}

            {cleanReport.warnings?.map((w, idx) => (
              <p key={idx} className="text-xs text-fg-2">• {w}</p>
            ))}

            {sourceFile && (
              <div className="pt-2 border-t border-line">
                <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={downloadActiveCsv}>
                  Unduh CSV Bersih ({analysis.filename})
                </Button>
              </div>
            )}
          </Card>
        )}
      </section>

      {/* Seksi 4: Riwayat versi lokal */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History size={15} className="text-muted" />
            <h2 className="text-base font-semibold text-fg">Riwayat versi lokal</h2>
          </div>
          <span className="text-xs text-muted">Tersimpan di browser ini</span>
        </div>

        {versions.length === 0 ? (
          <Card padding="md">
            <p className="text-xs text-muted">
              Belum ada versi tersimpan. Setiap kali kamu membersihkan dataset, hasilnya otomatis disimpan di browser ini.
            </p>
          </Card>
        ) : (
          <Card padding="sm">
            <div className="divide-y divide-line">
              {versions.map((ver) => (
                <div key={ver.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg truncate">{ver.sourceName}</p>
                    <p className="text-xs text-muted tabular-nums">
                      {ver.strategy === "impute"
                        ? "Imputasi"
                        : ver.strategy === "drop_duplicates"
                          ? "Hapus duplikat"
                          : "Hapus baris"}{" "}
                      · {formatInt(ver.report.rows_after)} baris ·{" "}
                      {new Date(ver.createdAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={reanalyzing}
                      onClick={() => handleRestoreVersion(ver)}
                    >
                      Muat versi ini
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={13} />}
                      aria-label="Hapus versi"
                      onClick={() => void localDb.datasetVersions.delete(ver.id)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </section>

      {/* Detail statistik kolom */}
      <Dialog
        open={!!selectedColumn}
        onClose={() => setSelectedColumn(null)}
        title={selectedColumn ? `Detail kolom: ${selectedColumn.column}` : ""}
        description={selectedColumn ? `Tipe data: ${selectedColumn.dtype}` : undefined}
      >
        {selectedColumn && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-2.5 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                <p className="text-muted">Kosong</p>
                <p className="font-semibold text-fg tabular-nums">
                  {formatInt(selectedColumn.missing_count)} ({formatPercent(selectedColumn.missing_percentage)})
                </p>
              </div>
              <div className="p-2.5 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                <p className="text-muted">Nilai Unik</p>
                <p className="font-semibold text-fg tabular-nums">
                  {formatInt(selectedColumn.unique_count)} ({formatPercent(selectedColumn.unique_percentage)})
                </p>
              </div>
              {selectedColumn.skewness !== undefined && selectedColumn.skewness !== null && (
                <div className="p-2.5 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                  <p className="text-muted">Skewness</p>
                  <p className="font-semibold text-fg tabular-nums">{formatNumber(selectedColumn.skewness, 3)}</p>
                </div>
              )}
            </div>

            {selectedColumn.mean !== undefined && selectedColumn.mean !== null && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border-t border-line pt-3 tabular-nums">
                <div><p className="text-muted">Min</p><p className="font-medium">{formatNumber(selectedColumn.min)}</p></div>
                <div><p className="text-muted">Q1</p><p className="font-medium">{formatNumber(selectedColumn.q1)}</p></div>
                <div><p className="text-muted">Median</p><p className="font-medium">{formatNumber(selectedColumn.median)}</p></div>
                <div><p className="text-muted">Mean</p><p className="font-medium">{formatNumber(selectedColumn.mean)}</p></div>
                <div><p className="text-muted">Q3</p><p className="font-medium">{formatNumber(selectedColumn.q3)}</p></div>
                <div><p className="text-muted">Max</p><p className="font-medium">{formatNumber(selectedColumn.max)}</p></div>
              </div>
            )}

            {selectedColumn.top_values && selectedColumn.top_values.length > 0 && (
              <div className="border-t border-line pt-3 space-y-2">
                <p className="font-medium text-fg">Nilai paling sering muncul</p>
                <ul className="divide-y divide-line border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
                  {selectedColumn.top_values.slice(0, 6).map((tv) => (
                    <li key={tv.value} className="px-3 py-1.5 flex justify-between gap-2">
                      <span className="truncate">{tv.value}</span>
                      <span className="tabular-nums text-muted">{formatInt(tv.frequency)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
