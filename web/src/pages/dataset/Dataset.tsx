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
  Trash2,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import DataTable, { type DataColumn } from "../../components/ui/DataTable";
import Disclosure from "../../components/ui/Disclosure";
import { Checkbox } from "../../components/ui/Input";
import { ConfirmDialog, Dialog } from "../../components/ui/Dialog";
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

function friendlyDtype(stat: ColumnStat): string {
  const d = (stat.dtype || "").toLowerCase();
  if (d.includes("date") || d.includes("time")) return "Tanggal";
  if (d.includes("int") || d.includes("float") || stat.mean !== null && stat.mean !== undefined)
    return "Angka";
  if (stat.unique_count > 0 && stat.unique_count <= 30) return "Kategori";
  return "Teks";
}

function strategyLabel(strategy: string): string {
  if (strategy === "impute") return "Isi nilai kosong otomatis";
  if (strategy === "drop_duplicates") return "Hapus baris duplikat";
  return "Hapus baris yang ada nilai kosongnya";
}

/** Halaman Dataset sesuai design.md §8.3 — Kamus data, Pratinjau, Pembersihan + dialog pratinjau, & Riwayat versi */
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
  const [confirmDropRows, setConfirmDropRows] = useState(false);
  const [pendingDeleteVer, setPendingDeleteVer] = useState<DatasetVersionEntry | null>(null);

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
        header: "Nama kolom",
        cell: (row) => (
          <span className="font-mono text-[13px] font-medium text-fg">
            {row.column}
          </span>
        ),
      },
      {
        id: "dtype",
        accessorKey: "dtype",
        header: "Jenis",
        cell: (row) => (
          <span className="text-[13px] text-fg-2">
            {friendlyDtype(row)}{" "}
            <span className="text-muted font-mono text-xs">({row.dtype})</span>
          </span>
        ),
      },
      {
        id: "missing_percentage",
        accessorKey: "missing_percentage",
        header: "% Kosong",
        numeric: true,
        cell: (row) => {
          const pct = Number.isFinite(row.missing_percentage)
            ? Math.min(100, Math.max(0, row.missing_percentage))
            : 0;
          return (
            <div className="inline-flex items-center justify-end gap-2 min-w-[100px]">
              <div className="w-12 h-1.5 bg-subtle border border-line overflow-hidden" style={{ borderRadius: 2 }}>
                <div className="h-full bg-fg" style={{ width: `${pct}%` }} />
              </div>
              <span className="tabular-nums text-[13px] text-fg">
                {formatPercent(pct)}
              </span>
            </div>
          );
        },
      },
      {
        id: "unique_count",
        accessorKey: "unique_count",
        header: "Nilai unik",
        numeric: true,
        cell: (row) => formatInt(row.unique_count),
      },
      {
        id: "summary",
        header: "Contoh / ringkasan",
        sortable: false,
        cell: (s) => {
          if (s.mean !== undefined && s.mean !== null) {
            return (
              <span className="text-[13px] text-fg-2 tabular-nums">
                rata-rata {formatNumber(s.mean)} · rentang {formatNumber(s.min)}–
                {formatNumber(s.max)}
              </span>
            );
          }
          const top = s.top_values?.[0];
          return (
            <span className="text-[13px] text-fg-2">
              {top ? `terbanyak: “${top.value}” (${formatInt(top.frequency)})` : "—"}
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
            <span
              className="text-muted bg-subtle px-1.5 py-0.5 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              —
            </span>
          );
        }
        return <span className="text-[13px]">{String(val)}</span>;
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
      const missPct = Number.isFinite(s.missing_percentage) ? s.missing_percentage : 0;
      lines.push(
        [s.column, s.dtype, s.unique_count, missPct.toFixed(2), sample]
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
    addToast("Kamus data berhasil diunduh.", "success");
  };

  const handleRestoreVersion = async (entry: DatasetVersionEntry) => {
    setReanalyzing(true);
    try {
      const file = new File(
        [entry.csvText],
        `${entry.sourceName.replace(/\.csv$/i, "")}_bersih.csv`,
        { type: "text/csv" }
      );
      const updated = await analyzeDataset<DatasetAnalysis>(file.name, file);
      setDataset(updated, file);
      addToast("Versi dataset selesai dimuat dan dianalisis ulang.", "success");
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal memuat ulang versi dataset.",
        "error"
      );
    } finally {
      setReanalyzing(false);
    }
  };

  const handleConfirmDeleteVersion = async () => {
    if (!pendingDeleteVer) return;
    const deleted = pendingDeleteVer;
    setPendingDeleteVer(null);
    await localDb.datasetVersions.delete(deleted.id);
    addToast(`Versi “${deleted.sourceName}” dihapus.`, "info", {
      durationMs: 6000,
      action: {
        label: "Batalkan",
        onClick: () => {
          void localDb.datasetVersions.put(deleted);
        },
      },
    });
  };

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Data"
          title="Apa isi data saya, dan bagaimana membersihkannya?"
          lead="Periksa kamus kolom, pratinjau 50 baris pertama, bersihkan nilai kosong atau duplikat, dan kelola riwayat versi."
        />
        <EmptyState
          icon={<Database size={24} strokeWidth={1.5} />}
          title="Belum ada dataset"
          description="Unggah file CSV di halaman Overview untuk mulai memeriksa isi data dan membersihkannya."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <PageHeader
        overline="Data"
        title={analysis.filename}
        lead="Periksa kamus kolom, pratinjau 50 baris pertama, dan bersihkan nilai kosong atau duplikat tanpa mengubah file asli."
        meta={`${formatInt(analysis.profile.rows)} baris · ${formatInt(analysis.profile.columns)} kolom · ${formatInt(analysis.profile.missing_values)} sel kosong · ${formatInt(analysis.profile.duplicate_rows)} duplikat`}
        actions={
          <>
            {sourceFile && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={13} strokeWidth={1.5} />}
                onClick={downloadActiveCsv}
              >
                Unduh CSV aktif
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowRight size={13} strokeWidth={1.5} />}
              onClick={() => navigate("/analisis")}
            >
              Lanjut ke Analisis
            </Button>
          </>
        }
      />

      {/* Seksi 1: Kamus data */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] leading-7 font-semibold font-display text-fg">
              Kamus data
            </h2>
            <p className="text-[13px] text-muted mt-0.5">
              Klik baris <Term id="kolom">kolom</Term> mana saja untuk membuka detail statistik lengkapnya.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={13} strokeWidth={1.5} />}
            onClick={downloadDictionaryCsv}
          >
            Unduh kamus CSV
          </Button>
        </div>

        <DataTable
          data={analysis.statistics}
          columns={columnTableCols}
          maxHeight={360}
          searchable
          searchPlaceholder="Cari nama kolom…"
          onRowClick={(row) => setSelectedColumn(row)}
        />
      </section>

      {/* Seksi 2: Pratinjau 50 baris */}
      <section className="space-y-3">
        <div>
          <h2 className="text-[20px] leading-7 font-semibold font-display text-fg">
            Pratinjau data
          </h2>
          <p className="text-[13px] text-muted mt-0.5">
            Menampilkan {formatInt(analysis.preview.length)} <Term id="baris">baris</Term> pertama. Klik nilai sel untuk menyalin.
          </p>
        </div>

        <DataTable
          data={analysis.preview as Record<string, unknown>[]}
          columns={previewColumns}
          maxHeight={380}
          searchable
          searchPlaceholder="Cari isi baris…"
          columnToggle
          inspectable
          copyable
        />
      </section>

      {/* Seksi 3: Bersihkan data */}
      <section className="space-y-4">
        <div>
          <h2 className="text-[20px] leading-7 font-semibold font-display text-fg">
            Bersihkan data
          </h2>
          <p className="text-[13px] text-fg-2 mt-1">
            Data asli kamu tidak berubah. Setelah pembersihan selesai, VELA otomatis menyimpan versi baru dan menganalisis ulang seluruh halaman.
          </p>
        </div>

        {!sourceFile ? (
          <Card padding="md" className="bg-subtle">
            <p className="text-[13px] text-fg-2">
              Mode pratinjau tidak menyertakan file CSV mentah. Unggah file CSV asli di Overview untuk menjalankan pembersihan data.
            </p>
          </Card>
        ) : (
          <>
            <Disclosure
              expandLabel={`Pilih kolom tertentu (${selectedCleanCols.length > 0 ? `${selectedCleanCols.length} dipilih` : "opsional"})`}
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-fg">
                      Isi nilai kosong otomatis
                    </h3>
                    <StatusBadge
                      kind={analysis.profile.missing_values === 0 ? "good" : "warning"}
                      label={
                        analysis.profile.missing_values === 0
                          ? "Bersih"
                          : `${formatInt(analysis.profile.missing_values)} sel`
                      }
                    />
                  </div>
                  <p className="text-[13px] text-fg-2 leading-relaxed">
                    Menggunakan <Term id="imputasi">imputasi</Term> median untuk kolom angka dan nilai terbanyak untuk kategori agar jumlah baris tetap utuh.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  loading={isCleaning && cleaningStrategy === "impute"}
                  disabled={isCleaning}
                  onClick={() =>
                    void runQuickClean("impute", { columns: selectedCleanCols })
                  }
                >
                  {cleanPhase === "analyzing" && cleaningStrategy === "impute"
                    ? "Menganalisis ulang…"
                    : "Isi nilai kosong otomatis"}
                </Button>
              </Card>

              <Card padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-fg">
                      Hapus baris yang ada nilai kosongnya
                    </h3>
                    <StatusBadge
                      kind={analysis.profile.missing_values === 0 ? "good" : "warning"}
                      label={
                        analysis.profile.missing_values === 0
                          ? "Bersih"
                          : `${formatInt(analysis.profile.missing_values)} sel`
                      }
                    />
                  </div>
                  <p className="text-[13px] text-fg-2 leading-relaxed">
                    Menghapus baris yang memiliki <Term id="missing">nilai kosong</Term> pada kolom terpilih. Cocok jika jumlah sel kosong sedikit.
                  </p>
                </div>
                <Button
                  variant="danger-outline"
                  size="sm"
                  icon={<Trash2 size={13} strokeWidth={1.5} />}
                  loading={isCleaning && cleaningStrategy === "drop_rows"}
                  disabled={isCleaning}
                  onClick={() => setConfirmDropRows(true)}
                >
                  {cleanPhase === "analyzing" && cleaningStrategy === "drop_rows"
                    ? "Menganalisis ulang…"
                    : "Pratinjau & hapus baris"}
                </Button>
              </Card>

              <Card padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-fg">
                      Hapus baris duplikat
                    </h3>
                    <StatusBadge
                      kind={analysis.profile.duplicate_rows === 0 ? "good" : "warning"}
                      label={
                        analysis.profile.duplicate_rows === 0
                          ? "Bersih"
                          : `${formatInt(analysis.profile.duplicate_rows)} baris`
                      }
                    />
                  </div>
                  <p className="text-[13px] text-fg-2 leading-relaxed">
                    Menghapus baris <Term id="duplikat">duplikat</Term> yang isinya identik dengan mempertahankan kemunculan pertama.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<CopyX size={13} strokeWidth={1.5} />}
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
                    : "Hapus baris duplikat"}
                </Button>
              </Card>
            </div>
          </>
        )}

        {cleanError && <ErrorState title="Pembersihan dataset gagal" reason={cleanError} />}

        {/* Hasil pembersihan (Sebelum vs Sesudah) */}
        {cleanReport && (
          <Card padding="md" tone="good" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h3 className="text-base font-semibold text-fg">
                  Hasil pembersihan (sudah dianalisis ulang)
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Strategi: {strategyLabel(cleanReport.strategy)}
                </p>
              </div>
              <StatusBadge kind="good" label="Selesai" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[13px]">
              <div>
                <p className="text-xs text-muted">Baris sebelum → sesudah</p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(cleanReport.rows_before)} → {formatInt(cleanReport.rows_after)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Sel kosong sebelum → sesudah</p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(cleanReport.missing_before)} → {formatInt(cleanReport.missing_after)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Sel terisi</p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(cleanReport.cells_imputed)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Baris terhapus</p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(cleanReport.rows_dropped)} (
                  {formatPercent(cleanReport.percent_dropped)})
                </p>
              </div>
            </div>

            {cleanReport.imputed_columns.length > 0 && (
              <div className="text-xs space-y-1.5 border-t border-line pt-3">
                <p className="text-muted">
                  Kolom yang diisi ({cleanReport.imputed_columns.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {cleanReport.imputed_columns.slice(0, 12).map((col) => (
                    <span
                      key={col}
                      className="px-2 py-0.5 bg-subtle border border-line font-mono"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {cleanReport.dropped_empty_columns.length > 0 && (
              <p className="text-xs text-fg-2">
                Kolom tanpa isi sama sekali dibuang:{" "}
                {cleanReport.dropped_empty_columns.join(", ")}.
              </p>
            )}

            {cleanReport.warnings.map((w, idx) => (
              <p key={idx} className="text-xs text-fg-2">
                • {w}
              </p>
            ))}

            {sourceFile && (
              <div className="pt-2 border-t border-line">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download size={13} strokeWidth={1.5} />}
                  onClick={downloadActiveCsv}
                >
                  Unduh CSV bersih ({analysis.filename})
                </Button>
              </div>
            )}
          </Card>
        )}
      </section>

      {/* Seksi 4: Riwayat versi lokal (IndexedDB) */}
      <section id="riwayat-versi" className="space-y-3 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History size={16} strokeWidth={1.5} className="text-muted" />
            <h2 className="text-[20px] leading-7 font-semibold font-display text-fg">
              Riwayat versi
            </h2>
          </div>
          <span className="text-xs text-muted">
            Riwayat ini hanya tersimpan di browser ini.
          </span>
        </div>

        {versions.length === 0 ? (
          <Card padding="md">
            <p className="text-[13px] text-muted">
              Belum ada versi tersimpan. Setiap pembersihan dataset otomatis dicatat di sini agar mudah dipulihkan.
            </p>
          </Card>
        ) : (
          <Card padding="sm">
            <div className="divide-y divide-line">
              {versions.map((ver) => {
                const isComparing = comparingVersionId === ver.id;
                return (
                  <div key={ver.id} className="p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-fg truncate">
                            {ver.sourceName}
                          </p>
                          <StatusBadge kind="info" label={strategyLabel(ver.strategy)} />
                        </div>
                        <p className="text-xs text-muted tabular-nums mt-0.5">
                          {formatInt(ver.report?.rows_after)} baris ·{" "}
                          {formatInt(ver.report?.missing_after)} sel kosong ·{" "}
                          {new Date(ver.createdAt).toLocaleString("id-ID")}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<GitCompare size={13} strokeWidth={1.5} />}
                          onClick={() =>
                            setComparingVersionId(isComparing ? null : ver.id)
                          }
                        >
                          {isComparing ? "Tutup banding" : "Bandingkan"}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<RotateCcw size={13} strokeWidth={1.5} />}
                          loading={reanalyzing}
                          onClick={() => handleRestoreVersion(ver)}
                        >
                          Muat versi ini
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Trash2 size={13} strokeWidth={1.5} />}
                          aria-label={`Hapus versi ${ver.sourceName}`}
                          onClick={() => setPendingDeleteVer(ver)}
                        />
                      </div>
                    </div>

                    {isComparing && (
                      <div
                        className="p-3 bg-subtle border border-line grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums"
                        style={{ borderRadius: "var(--radius-sm)" }}
                      >
                        <div>
                          <p className="text-muted">Baris (versi ini vs aktif)</p>
                          <p className="font-semibold text-fg mt-0.5">
                            {formatInt(ver.report?.rows_after)} vs{" "}
                            {formatInt(analysis.profile.rows)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">Sel kosong (versi ini vs aktif)</p>
                          <p className="font-semibold text-fg mt-0.5">
                            {formatInt(ver.report?.missing_after)} vs{" "}
                            {formatInt(analysis.profile.missing_values)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">Baris terhapus saat dibuat</p>
                          <p className="font-semibold text-fg mt-0.5">
                            {formatInt(ver.report?.rows_dropped)} (
                            {formatPercent(ver.report?.percent_dropped)})
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </section>

      {/* Langkah berikutnya */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
        <p className="text-[13px] text-muted">
          Sudah selesai memeriksa atau membersihkan data?
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/analisis")}
          >
            Lanjut ke Analisis →
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/ml")}
          >
            Pilih metode ML →
          </Button>
        </div>
      </div>

      {/* Detail statistik kolom */}
      <Dialog
        open={!!selectedColumn}
        onClose={() => setSelectedColumn(null)}
        title={selectedColumn ? `Detail kolom: ${selectedColumn.column}` : ""}
        description={
          selectedColumn
            ? `${friendlyDtype(selectedColumn)} (${selectedColumn.dtype})`
            : undefined
        }
      >
        {selectedColumn && (
          <div className="space-y-4 text-[13px]">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div
                className="p-3 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-xs text-muted">Nilai kosong</p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(selectedColumn.missing_count)} (
                  {formatPercent(selectedColumn.missing_percentage)})
                </p>
              </div>
              <div
                className="p-3 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-xs text-muted">Nilai unik</p>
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
                    <p className="text-xs text-muted">
                      <Term id="skewness">Skewness</Term>
                    </p>
                    <p className="font-semibold text-fg tabular-nums mt-0.5">
                      {formatNumber(selectedColumn.skewness, 3)}
                    </p>
                  </div>
                )}
            </div>

            {selectedColumn.mean !== undefined && selectedColumn.mean !== null && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border-t border-line pt-3 tabular-nums text-xs">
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
                  <p className="font-semibold">{formatNumber(selectedColumn.median)}</p>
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
                <p className="font-medium text-fg">Nilai paling sering muncul</p>
                <ul
                  className="divide-y divide-line border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  {selectedColumn.top_values.slice(0, 6).map((tv) => (
                    <li
                      key={tv.value}
                      className="px-3 py-1.5 flex justify-between gap-2 text-xs"
                    >
                      <span className="truncate">{tv.value}</span>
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

      {/* Dialog pratinjau hapus baris kosong (design.md §7.6) */}
      <ConfirmDialog
        open={confirmDropRows}
        onClose={() => setConfirmDropRows(false)}
        onConfirm={() => {
          setConfirmDropRows(false);
          void runQuickClean("drop_rows", { columns: selectedCleanCols });
        }}
        dangerous
        title="Hapus baris yang ada nilai kosongnya?"
        description={`Akan menghapus baris yang mengandung nilai kosong${
          selectedCleanCols.length > 0
            ? ` pada ${selectedCleanCols.length} kolom terpilih`
            : " di seluruh kolom"
        } (saat ini terdeteksi ${formatInt(analysis.profile.missing_values)} sel kosong). Data asli kamu tidak berubah, dan hasil bersih langsung dianalisis ulang.`}
        confirmLabel="Ya, hapus baris kosong"
      />

      {/* Dialog konfirmasi hapus versi lokal (design.md §7.6) */}
      <ConfirmDialog
        open={!!pendingDeleteVer}
        onClose={() => setPendingDeleteVer(null)}
        onConfirm={() => void handleConfirmDeleteVersion()}
        dangerous
        title="Hapus versi dataset ini?"
        description={
          pendingDeleteVer
            ? `Versi “${pendingDeleteVer.sourceName}” (${strategyLabel(pendingDeleteVer.strategy)}) akan dihapus dari riwayat browser ini.`
            : ""
        }
        confirmLabel="Hapus versi"
      />
    </div>
  );
}
