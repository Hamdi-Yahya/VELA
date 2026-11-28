import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CopyX,
  Database,
  Download,
  GitCompare,
  History,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import DataTable, { type DataColumn } from "../../components/ui/DataTable";
import Disclosure from "../../components/ui/Disclosure";
import { Checkbox } from "../../components/ui/Input";
import { Dialog } from "../../components/ui/Dialog";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import Term from "../../components/ui/Term";
import ScoreBar from "../../components/ui/ScoreBar";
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

function estimateQualityScore(
  rows: number,
  cols: number,
  missing: number,
  duplicates: number
): number {
  const totalCells = Math.max(1, rows * Math.max(1, cols));
  const missingPct = (missing / totalCells) * 100;
  const dupPct = (duplicates / Math.max(1, rows)) * 100;
  return Math.max(0, Math.min(100, (100 - missingPct) * 0.65 + (100 - dupPct) * 0.35));
}

function strategyLabel(strategy: string): string {
  if (strategy === "impute") return "Imputasi (Isi Kosong)";
  if (strategy === "drop_duplicates") return "Hapus Duplikat";
  return "Hapus Baris Kosong";
}

/** Halaman Dataset — kamus kolom, pratinjau interaktif, perbandingan Before vs After, dan timeline versi */
export default function Dataset() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const cleanReport = useDatasetStore((s) => s.cleanReport);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const addToast = useUiStore((s) => s.addToast);

  const [selectedColumn, setSelectedColumn] = useState<ColumnStat | null>(null);
  const [selectedCleanCols, setSelectedCleanCols] = useState<string[]>([]);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [comparingVersionId, setComparingVersionId] = useState<string | null>(null);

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

  const columnTableCols = useMemo<DataColumn<ColumnStat>[]>(
    () => [
      {
        id: "column",
        accessorKey: "column",
        header: "Nama Kolom",
        cell: (row) => (
          <span className="font-mono text-xs font-semibold text-fg">{row.column}</span>
        ),
      },
      {
        id: "dtype",
        accessorKey: "dtype",
        header: "Tipe",
        cell: (row) => (
          <span className="text-[11px] font-mono px-1.5 py-0.5 bg-subtle border border-line text-fg-2 rounded">
            {row.dtype}
          </span>
        ),
      },
      {
        id: "missing_percentage",
        accessorKey: "missing_percentage",
        header: "Kosong",
        numeric: true,
        cell: (row) => (
          <span
            className={
              row.missing_percentage > 5
                ? "text-warning font-semibold"
                : row.missing_percentage > 0
                  ? "text-fg"
                  : "text-good"
            }
          >
            {formatPercent(row.missing_percentage)}
          </span>
        ),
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
                rata-rata {formatNumber(s.mean)} · rentang {formatNumber(s.min)}–
                {formatNumber(s.max)}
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
          return (
            <span className="text-muted bg-subtle border border-line/70 px-1.5 py-0.5 text-[11px] rounded">
              kosong
            </span>
          );
        }
        return <span className="text-xs">{String(val)}</span>;
      },
    }));
  }, [analysis]);

  const downloadDictionaryCsv = () => {
    if (!analysis) return;
    const header = [
      "column",
      "dtype",
      "unique_count",
      "missing_percentage",
      "sample_or_mean",
    ];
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
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${analysis.filename.replace(/\.[^.]+$/, "")}_kamus_data.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast("Kamus kolom berhasil diunduh sebagai CSV.", "success");
  };

  const handleReanalyze = async (fileToAnalyze: File) => {
    setReanalyzing(true);
    try {
      const updated = await analyzeDataset<DatasetAnalysis>(
        fileToAnalyze.name,
        fileToAnalyze
      );
      setDataset(updated, fileToAnalyze);
      addToast("Versi dataset selesai dipulihkan dan dianalisis ulang.", "success");
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal menganalisis ulang.",
        "error"
      );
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
          title="Dataset & Pembersihan"
          lead="Lihat kamus kolom, pratinjau baris interaktif, perbandingan sebelum vs sesudah cleaning, dan timeline versi."
        />
        <EmptyState
          icon={<Database size={26} />}
          title="Belum ada dataset aktif"
          description="Unggah file CSV di halaman Overview terlebih dahulu untuk membuka kamus kolom dan pembersihan."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  const scoreBefore = cleanReport
    ? estimateQualityScore(
        cleanReport.rows_before,
        Math.max(1, cleanReport.columns_after),
        cleanReport.missing_before,
        cleanReport.duplicates_before ?? analysis.profile.duplicate_rows
      )
    : null;
  const scoreAfter = cleanReport
    ? estimateQualityScore(
        cleanReport.rows_after,
        Math.max(1, cleanReport.columns_after),
        cleanReport.missing_after,
        cleanReport.duplicates_after ?? analysis.profile.duplicate_rows
      )
    : null;

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Data & Pembersihan"
        title={analysis.filename}
        lead="Eksplorasi kamus kolom, cari/salin isi tabel, bersihkan anomali 1-klik, dan bandingkan versi lokal."
        meta={`${formatInt(analysis.profile.rows)} baris · ${formatInt(analysis.profile.columns)} kolom · ${formatInt(analysis.profile.missing_values)} sel kosong · ${formatInt(analysis.profile.duplicate_rows)} duplikat`}
        actions={
          <>
            {sourceFile && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={13} />}
                onClick={downloadActiveCsv}
              >
                Unduh CSV Aktif
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowRight size={13} />}
              onClick={() => navigate("/analisis")}
            >
              Analisis Rinci
            </Button>
          </>
        }
      />

      {/* Before vs After Cleaning Interactive Comparison */}
      {cleanReport && scoreBefore !== null && scoreAfter !== null && (
        <Card padding="lg" tone="good" className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 flex items-center justify-center bg-good-bg border border-good-border text-good shrink-0"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <GitCompare size={16} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  Perbandingan Sebelum vs Sesudah Pembersihan
                </h2>
                <p className="text-xs text-muted">
                  Strategi: {strategyLabel(cleanReport.strategy)} · Dataset sudah otomatis dianalisis ulang
                </p>
              </div>
            </div>
            <StatusBadge
              kind="good"
              label={`Skor ${Math.round(scoreBefore)} → ${Math.round(scoreAfter)}/100`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                label: "Jumlah Baris",
                before: formatInt(cleanReport.rows_before),
                after: formatInt(cleanReport.rows_after),
                delta:
                  cleanReport.rows_dropped > 0
                    ? `−${formatInt(cleanReport.rows_dropped)} (${formatPercent(cleanReport.percent_dropped)})`
                    : "Utuh 100%",
                good: cleanReport.rows_dropped === 0,
              },
              {
                label: "Sel Kosong (Missing)",
                before: formatInt(cleanReport.missing_before),
                after: formatInt(cleanReport.missing_after),
                delta:
                  cleanReport.missing_before > cleanReport.missing_after
                    ? `−${formatInt(cleanReport.missing_before - cleanReport.missing_after)} terselesaikan`
                    : "Tetap",
                good: cleanReport.missing_after < cleanReport.missing_before,
              },
              {
                label: "Baris Duplikat",
                before: formatInt(cleanReport.duplicates_before ?? analysis.profile.duplicate_rows),
                after: formatInt(cleanReport.duplicates_after ?? analysis.profile.duplicate_rows),
                delta:
                  (cleanReport.duplicates_before ?? 0) > (cleanReport.duplicates_after ?? 0)
                    ? `−${formatInt((cleanReport.duplicates_before ?? 0) - (cleanReport.duplicates_after ?? 0))} dihapus`
                    : "Tetap",
                good: (cleanReport.duplicates_after ?? 0) < (cleanReport.duplicates_before ?? 0),
              },
              {
                label: "Skor Kualitas",
                before: `${Math.round(scoreBefore)}/100`,
                after: `${Math.round(scoreAfter)}/100`,
                delta:
                  scoreAfter >= scoreBefore
                    ? `+${(scoreAfter - scoreBefore).toFixed(1)} poin`
                    : `${(scoreAfter - scoreBefore).toFixed(1)} poin`,
                good: scoreAfter >= scoreBefore,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3.5 bg-surface border border-line space-y-2"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {item.label}
                </p>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-xs text-muted line-through">{item.before}</span>
                  <ArrowRight size={11} className="text-muted shrink-0" />
                  <span className="text-base font-bold text-fg">{item.after}</span>
                </div>
                <span
                  className={[
                    "inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full",
                    item.good
                      ? "bg-good-bg text-good"
                      : "bg-subtle text-fg-2",
                  ].join(" ")}
                >
                  {item.delta}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <ScoreBar label="Skor Sebelum" value={scoreBefore} tone="warning" />
            <ScoreBar label="Skor Sesudah" value={scoreAfter} tone="good" />
          </div>

          {cleanReport.imputed_columns?.length > 0 && (
            <div className="text-xs space-y-1.5 pt-2 border-t border-line">
              <p className="text-muted">
                Kolom yang diisi ({cleanReport.imputed_columns.length}):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {cleanReport.imputed_columns.slice(0, 12).map((col) => (
                  <span
                    key={col}
                    className="px-2 py-0.5 bg-surface border border-line font-mono text-[11px]"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    {col}
                  </span>
                ))}
              </div>
            </div>
          )}

          {cleanReport.dropped_empty_columns?.length > 0 && (
            <p className="text-xs text-warning">
              Kolom tanpa isi sama sekali dibuang:{" "}
              {cleanReport.dropped_empty_columns.join(", ")}.
            </p>
          )}
        </Card>
      )}

      {/* Seksi 1: Pembersihan 1-Klik */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-fg">
              Studio Pembersihan 1-Klik
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Setiap pembersihan otomatis menyimpan versi baru ke timeline lokal dan memperbarui seluruh analisis.
            </p>
          </div>
        </div>

        {!sourceFile ? (
          <Card padding="md" tone="accent">
            <p className="text-sm text-fg-2">
              Mode pratinjau instan tidak menyertakan file CSV mentah. Unggah file CSV asli di Overview untuk menjalankan pembersihan di server.
            </p>
          </Card>
        ) : (
          <>
            <Disclosure
              expandLabel={`Pilih kolom target tertentu (${selectedCleanCols.length > 0 ? `${selectedCleanCols.length} dipilih` : "opsional"})`}
              collapseLabel="Tutup pilihan kolom"
            >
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
                          e.target.checked
                            ? [...prev, col]
                            : prev.filter((c) => c !== col)
                        )
                      }
                    />
                  ))}
                </div>
              </Card>
            </Disclosure>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger-children">
              <Card padding="lg" interactive className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-fg">
                      Isi nilai kosong (<Term id="imputasi">imputasi</Term>)
                    </h3>
                    <StatusBadge
                      kind={analysis.profile.missing_values === 0 ? "good" : "warning"}
                      label={`${formatInt(analysis.profile.missing_values)} sel`}
                    />
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    Mengisi angka kosong dengan median dan kategori dengan modus tanpa mengurangi jumlah baris.
                  </p>
                </div>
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
              </Card>

              <Card padding="lg" interactive className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-fg">Hapus baris kosong</h3>
                    <StatusBadge
                      kind={analysis.profile.missing_values === 0 ? "good" : "warning"}
                      label={`${formatInt(analysis.profile.missing_values)} sel`}
                    />
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    Menghapus baris yang masih mengandung sel kosong pada kolom target lalu menganalisis ulang.
                  </p>
                </div>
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
              </Card>

              <Card padding="lg" interactive className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-fg">Hapus baris duplikat</h3>
                    <StatusBadge
                      kind={analysis.profile.duplicate_rows === 0 ? "good" : "warning"}
                      label={`${formatInt(analysis.profile.duplicate_rows)} baris`}
                    />
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    Menghapus baris identik berulang (mempertahankan kemunculan pertama) untuk mencegah leakage.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<CopyX size={13} />}
                  loading={isCleaning && cleaningStrategy === "drop_duplicates"}
                  disabled={isCleaning}
                  onClick={() =>
                    void runQuickClean("drop_duplicates", {
                      columns: selectedCleanCols,
                    })
                  }
                >
                  {cleanPhase === "analyzing" && cleaningStrategy === "drop_duplicates"
                    ? "Menganalisis ulang…"
                    : "Hapus Duplikat & Analisis"}
                </Button>
              </Card>
            </div>
          </>
        )}

        {cleanError && <ErrorState title="Pembersihan dataset gagal" reason={cleanError} />}
      </section>

      {/* Seksi 2: Kamus kolom */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-fg">Kamus kolom</h2>
            <p className="text-xs text-muted">
              Klik baris kolom mana saja untuk melihat kuartil, skewness, dan frekuensi terbanyak.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={13} />}
            onClick={downloadDictionaryCsv}
          >
            Unduh Kamus CSV
          </Button>
        </div>
        <DataTable
          data={analysis.statistics}
          columns={columnTableCols}
          maxHeight={360}
          searchable
          searchPlaceholder="Cari nama kolom atau tipe…"
          onRowClick={(row) => setSelectedColumn(row)}
        />
      </section>

      {/* Seksi 3: Pratinjau data interaktif */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-fg">Pratinjau data interaktif</h2>
          <p className="text-xs text-muted">
            Menampilkan {formatInt(analysis.preview.length)} baris pertama · Klik nilai sel untuk menyalin, atau ikon mata untuk detail baris.
          </p>
        </div>
        <DataTable
          data={analysis.preview as Record<string, unknown>[]}
          columns={previewColumns}
          maxHeight={400}
          searchable
          searchPlaceholder="Cari nilai pada baris…"
          columnToggle
          inspectable
          copyable
        />
      </section>

      {/* Seksi 4: Interactive Timeline Riwayat Versi Lokal (IndexedDB) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History size={16} className="text-accent" />
            <h2 className="text-base font-semibold text-fg">
              Timeline Riwayat Versi Lokal
            </h2>
          </div>
          <span className="text-xs text-muted">
            {versions.length} versi tersimpan di IndexedDB browser
          </span>
        </div>

        {versions.length === 0 ? (
          <Card padding="md">
            <p className="text-xs text-muted">
              Belum ada versi tersimpan. Setiap kali kamu menjalankan pembersihan 1-klik, snapshot versi otomatis muncul di timeline ini agar mudah dipulihkan atau dibandingkan.
            </p>
          </Card>
        ) : (
          <Card padding="lg">
            <ol className="relative border-l-2 border-line ml-2.5 space-y-5">
              {versions.map((ver, idx) => {
                const isComparing = comparingVersionId === ver.id;
                const verScore = estimateQualityScore(
                  ver.report.rows_after,
                  Math.max(1, ver.report.columns_after),
                  ver.report.missing_after,
                  ver.report.duplicates_after ?? 0
                );
                const currentScore = estimateQualityScore(
                  analysis.profile.rows,
                  analysis.profile.columns,
                  analysis.profile.missing_values,
                  analysis.profile.duplicate_rows
                );

                return (
                  <li key={ver.id} className="pl-6 relative">
                    <span
                      aria-hidden
                      className={[
                        "absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2 border-surface",
                        idx === 0 ? "bg-accent" : "bg-muted/60",
                      ].join(" ")}
                    />

                    <div
                      className="p-3.5 border border-line bg-subtle/35 space-y-3"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-fg truncate">
                              {ver.sourceName}
                            </p>
                            <StatusBadge kind="info" label={strategyLabel(ver.strategy)} />
                          </div>
                          <p className="text-xs text-muted tabular-nums">
                            {new Date(ver.createdAt).toLocaleString("id-ID")} ·{" "}
                            {formatInt(ver.report.rows_after)} baris ·{" "}
                            {formatInt(ver.report.missing_after)} sel kosong · Skor{" "}
                            <strong className="text-fg">{Math.round(verScore)}/100</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<GitCompare size={13} />}
                            onClick={() =>
                              setComparingVersionId(isComparing ? null : ver.id)
                            }
                          >
                            {isComparing ? "Tutup Banding" : "Bandingkan"}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<RotateCcw size={13} />}
                            loading={reanalyzing}
                            onClick={() => handleRestoreVersion(ver)}
                          >
                            Pulihkan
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

                      {isComparing && (
                        <div
                          className="p-3 bg-surface border border-accent-border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs animate-fade-in"
                          style={{ borderRadius: "var(--radius-sm)" }}
                        >
                          <div>
                            <p className="text-muted">Baris (Versi ini vs Aktif)</p>
                            <p className="font-semibold text-fg tabular-nums mt-0.5">
                              {formatInt(ver.report.rows_after)} vs{" "}
                              {formatInt(analysis.profile.rows)}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted">Sel Kosong (Versi ini vs Aktif)</p>
                            <p className="font-semibold text-fg tabular-nums mt-0.5">
                              {formatInt(ver.report.missing_after)} vs{" "}
                              {formatInt(analysis.profile.missing_values)}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted">Skor Kualitas</p>
                            <p className="font-semibold text-accent tabular-nums mt-0.5">
                              {Math.round(verScore)}/100 vs {Math.round(currentScore)}/100
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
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
              <div
                className="p-3 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-muted">Kosong</p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(selectedColumn.missing_count)} (
                  {formatPercent(selectedColumn.missing_percentage)})
                </p>
              </div>
              <div
                className="p-3 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-muted">Nilai Unik</p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(selectedColumn.unique_count)} (
                  {formatPercent(selectedColumn.unique_percentage)})
                </p>
              </div>
              {selectedColumn.skewness !== undefined &&
                selectedColumn.skewness !== null && (
                  <div
                    className="p-3 bg-subtle border border-line"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="text-muted">Skewness</p>
                    <p className="font-semibold text-fg tabular-nums mt-0.5">
                      {formatNumber(selectedColumn.skewness, 3)}
                    </p>
                  </div>
                )}
            </div>

            {selectedColumn.mean !== undefined && selectedColumn.mean !== null && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border-t border-line pt-3 tabular-nums">
                <div>
                  <p className="text-muted">Min</p>
                  <p className="font-semibold">{formatNumber(selectedColumn.min)}</p>
                </div>
                <div>
                  <p className="text-muted">Q1</p>
                  <p className="font-semibold">{formatNumber(selectedColumn.q1)}</p>
                </div>
                <div>
                  <p className="text-muted">Median</p>
                  <p className="font-semibold text-accent">
                    {formatNumber(selectedColumn.median)}
                  </p>
                </div>
                <div>
                  <p className="text-muted">Mean</p>
                  <p className="font-semibold">{formatNumber(selectedColumn.mean)}</p>
                </div>
                <div>
                  <p className="text-muted">Q3</p>
                  <p className="font-semibold">{formatNumber(selectedColumn.q3)}</p>
                </div>
                <div>
                  <p className="text-muted">Max</p>
                  <p className="font-semibold">{formatNumber(selectedColumn.max)}</p>
                </div>
              </div>
            )}

            {selectedColumn.top_values && selectedColumn.top_values.length > 0 && (
              <div className="border-t border-line pt-3 space-y-2">
                <p className="font-semibold text-fg">Nilai paling sering muncul</p>
                <ul
                  className="divide-y divide-line border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  {selectedColumn.top_values.slice(0, 6).map((tv) => (
                    <li
                      key={tv.value}
                      className="px-3 py-2 flex justify-between gap-2 hover:bg-subtle/50"
                    >
                      <span className="truncate font-medium">{tv.value}</span>
                      <span className="tabular-nums text-muted">
                        {formatInt(tv.frequency)}
                      </span>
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
