import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CopyX,
  Database,
  Download,
  GitCompare,
  History,
  RotateCcw,
  SlidersHorizontal,
  Table2,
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
import AdvancedCleanDialog from "./AdvancedCleanDialog";
import ServerVersionsPanel from "./ServerVersionsPanel";
import { analyzeDataset } from "../../lib/api/upload";
import { useQuickClean } from "../../lib/hooks/useQuickClean";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatInt, formatNumber, formatPercent } from "../../lib/format";
import { parseDelimitedText } from "../../lib/tabularImport";
import {
  localDb,
  useLiveQuery,
  type DatasetVersionEntry,
} from "../../lib/local/db";
import type { CleanReport, ColumnStat, DatasetAnalysis } from "../../lib/types";

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function friendlyDtype(stat: ColumnStat): "Angka" | "Kategori" | "Tanggal" | "Teks" {
  const d = (stat.dtype || "").toLowerCase();
  if (d.includes("date") || d.includes("time")) return "Tanggal";
  if (
    d.includes("int") ||
    d.includes("float") ||
    (stat.mean !== null && stat.mean !== undefined)
  )
    return "Angka";
  if (stat.unique_count > 0 && stat.unique_count <= 30) return "Kategori";
  return "Teks";
}

function TypeChip({ kind }: { kind: "Angka" | "Kategori" | "Tanggal" | "Teks" }) {
  const map = {
    Angka: { sym: "#", cls: "bg-empiris-bg text-empiris border-empiris-border" },
    Kategori: {
      sym: "◇",
      cls: "bg-literatur-bg text-literatur border-literatur-border",
    },
    Tanggal: { sym: "◷", cls: "bg-subtle text-fg-2 border-line" },
    Teks: { sym: "Aa", cls: "bg-subtle text-muted border-line" },
  }[kind];

  return (
    <span
      className={`inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono font-semibold border leading-none shrink-0 ${map.cls}`}
      style={{ borderRadius: 4 }}
      title={`Tipe kolom: ${kind}`}
    >
      {map.sym}
    </span>
  );
}

function strategyLabel(strategy: string): string {
  if (strategy.startsWith("impute")) {
    const sub = strategy.replace("impute_", "");
    return sub && sub !== "impute"
      ? `Imputasi (${sub})`
      : "Isi nilai kosong otomatis";
  }
  if (strategy === "drop_duplicates") return "Hapus baris duplikat";
  if (strategy === "drop_cols") return "Hapus kolom kosong berlebih";
  return "Hapus baris bernilai kosong";
}

/** Halaman Dataset VELA — Kamus Data, Spreadsheet Explorer Penuh, Studio Pembersihan Lanjutan, & Riwayat Versi */
export default function Dataset() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const cleanReport = useDatasetStore((s) => s.cleanReport);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const setCleanReport = useDatasetStore((s) => s.setCleanReport);
  const clearDataset = useDatasetStore((s) => s.clear);
  const addToast = useUiStore((s) => s.addToast);

  const [selectedColumn, setSelectedColumn] = useState<ColumnStat | null>(null);
  const [selectedCleanCols, setSelectedCleanCols] = useState<string[]>([]);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [comparingVersionId, setComparingVersionId] = useState<string | null>(
    null
  );
  const [confirmDropRows, setConfirmDropRows] = useState(false);
  const [confirmDeleteActive, setConfirmDeleteActive] = useState(false);
  const [pendingDeleteVer, setPendingDeleteVer] =
    useState<DatasetVersionEntry | null>(null);
  const [advancedCleanOpen, setAdvancedCleanOpen] = useState(false);

  // Mode Spreadsheet penuh (membaca semua baris dari sourceFile di memori)
  const [fullSpreadsheetMode, setFullSpreadsheetMode] = useState(false);
  const [fullRows, setFullRows] = useState<Record<string, unknown>[] | null>(
    null
  );
  const [loadingFullRows, setLoadingFullRows] = useState(false);

  const {
    runQuickClean,
    downloadActiveCsv,
    cleaningStrategy,
    isCleaning,
    phase: cleanPhase,
    cleanError,
  } = useQuickClean();

  const versions = useLiveQuery(
    () =>
      localDb.datasetVersions
        .orderBy("createdAt")
        .reverse()
        .limit(15)
        .toArray(),
    [],
    [] as DatasetVersionEntry[]
  );

  // Reset fullRows & filter kolom pembersihan saat dataset berganti
  useEffect(() => {
    setFullRows(null);
    setFullSpreadsheetMode(false);
    setSelectedCleanCols([]);
    setSelectedColumn(null);
  }, [analysis?.filename, analysis?.profile.rows, sourceFile]);

  useEffect(() => {
    if (!fullSpreadsheetMode || !sourceFile || fullRows) return;
    setLoadingFullRows(true);
    sourceFile
      .text()
      .then((txt) => {
        const matrix = parseDelimitedText(txt, ",");
        if (matrix.length < 2) {
          setFullRows([]);
          return;
        }
        const cols = matrix[0];
        const parsed = matrix.slice(1).map((r) => {
          const obj: Record<string, unknown> = {};
          cols.forEach((c, idx) => {
            obj[c] = r[idx] ?? "";
          });
          return obj;
        });
        setFullRows(parsed);
      })
      .finally(() => setLoadingFullRows(false));
  }, [fullSpreadsheetMode, sourceFile, fullRows]);

  const statMap = useMemo(() => {
    const m = new Map<string, ColumnStat>();
    analysis?.statistics.forEach((s) => m.set(s.column, s));
    return m;
  }, [analysis]);

  const columnTableCols = useMemo<DataColumn<ColumnStat>[]>(
    () => [
      {
        id: "column",
        accessorKey: "column",
        header: "Nama kolom",
        cell: (row) => (
          <span className="inline-flex items-center gap-2 font-mono text-[13px] font-medium text-fg">
            <TypeChip kind={friendlyDtype(row)} />
            <span>{row.column}</span>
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
              <div
                className="w-12 h-1.5 bg-subtle border border-line overflow-hidden"
                style={{ borderRadius: 999 }}
              >
                <div
                  className={pct > 20 ? "h-full bg-warning" : "h-full bg-empiris-vivid"}
                  style={{ width: `${pct}%` }}
                />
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
                rata-rata {formatNumber(s.mean)} · rentang {formatNumber(s.min)}
                –{formatNumber(s.max)}
              </span>
            );
          }
          const top = s.top_values?.[0];
          return (
            <span className="text-[13px] text-fg-2">
              {top
                ? `terbanyak: “${top.value}” (${formatInt(top.frequency)})`
                : "—"}
            </span>
          );
        },
      },
    ],
    []
  );

  const previewColumns = useMemo<DataColumn<Record<string, unknown>>[]>(() => {
    if (!analysis) return [];
    return analysis.column_names.map((col) => {
      const stat = statMap.get(col);
      const kind = stat ? friendlyDtype(stat) : "Teks";
      return {
        id: col,
        accessorKey: col,
        header: col,
        headerBadge: <TypeChip kind={kind} />,
        numeric: kind === "Angka",
        cell: (row) => {
          const val = row[col];
          if (val === null || val === undefined || val === "") {
            return (
              <span
                className="text-muted bg-subtle px-1.5 py-0.5 text-xs"
                style={{ borderRadius: 4 }}
              >
                —
              </span>
            );
          }
          return <span className="text-[13px]">{String(val)}</span>;
        },
      };
    });
  }, [analysis, statMap]);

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
      const missPct = Number.isFinite(s.missing_percentage)
        ? s.missing_percentage
        : 0;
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

  const handleApplyAdvancedClean = async (payload: {
    file: File;
    csvText: string;
    report: CleanReport;
  }) => {
    setReanalyzing(true);
    try {
      await localDb.datasetVersions.add({
        id: crypto.randomUUID(),
        sourceName: payload.file.name,
        strategy: payload.report.strategy,
        report: payload.report,
        csvText: payload.csvText,
        createdAt: new Date().toISOString(),
      });
      const updated = await analyzeDataset<DatasetAnalysis>(
        payload.file.name,
        payload.file
      );
      setDataset(updated, payload.file);
      setCleanReport(payload.report);
      addToast(
        "Pembersihan lanjutan berhasil diterapkan & dianalisis ulang.",
        "success"
      );
    } catch (err) {
      addToast(
        err instanceof Error
          ? err.message
          : "Gagal menganalisis ulang dataset hasil pembersihan.",
        "error"
      );
    } finally {
      setReanalyzing(false);
    }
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
      setCleanReport(entry.report);
      addToast("Versi dataset selesai dimuat dan dianalisis ulang.", "success");
    } catch (err) {
      addToast(
        err instanceof Error
          ? err.message
          : "Gagal memuat ulang versi dataset.",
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
      <div className="space-y-6 vela-panel-enter">
        <PageHeader
          overline="Eksplorasi Empiris · Dataset"
          compass="empiris"
          title="Kamus Data, Spreadsheet & Pembersihan"
          lead="Jelajahi struktur kolom, pratinjau seluruh baris bergaya spreadsheet, jalankan studio pembersihan lanjutan, dan kelola riwayat versi."
        />
        <EmptyState
          icon={<Database size={24} strokeWidth={1.5} />}
          title="Belum ada dataset aktif"
          description="Unggah file CSV, Excel, TSV, atau JSON di halaman Overview untuk memeriksa isi data."
          action={{ label: "Ke Overview", onClick: () => navigate("/workspace") }}
        />
      </div>
    );
  }

  const activeRows =
    fullSpreadsheetMode && fullRows
      ? fullRows
      : (analysis.preview as Record<string, unknown>[]);

  return (
    <div className="space-y-10 vela-panel-enter">
      <PageHeader
        overline="Eksplorasi Empiris · Dataset"
        compass="empiris"
        title={analysis.filename}
        lead="Periksa kamus kolom, jelajahi data bergaya spreadsheet, dan bersihkan nilai kosong atau duplikat tanpa mengubah file asli."
        meta={`${formatInt(analysis.profile.rows)} baris · ${formatInt(analysis.profile.columns)} kolom · ${formatInt(analysis.profile.missing_values)} sel kosong · ${formatInt(analysis.profile.duplicate_rows)} duplikat`}
        actions={
          <>
            {sourceFile && (
              <>
                <Button
                  variant="empiris"
                  size="sm"
                  icon={<SlidersHorizontal size={13} strokeWidth={1.6} />}
                  onClick={() => setAdvancedCleanOpen(true)}
                >
                  Studio Pembersihan Lanjutan
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download size={13} strokeWidth={1.5} />}
                  onClick={downloadActiveCsv}
                >
                  Unduh CSV aktif
                </Button>
              </>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/workspace?ganti=1")}
            >
              Ganti dataset
            </Button>
            <Button
              variant="danger-outline"
              size="sm"
              icon={<Trash2 size={13} strokeWidth={1.5} />}
              onClick={() => setConfirmDeleteActive(true)}
            >
              Hapus dataset
            </Button>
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
              Klik baris <Term id="kolom">kolom</Term> mana saja untuk membuka
              detail statistik kuartil dan frekuensi lengkapnya.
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
          maxHeight={380}
          searchable
          stickyFirstCol
          searchPlaceholder="Cari nama kolom…"
          onRowClick={(row) => setSelectedColumn(row)}
        />
      </section>

      {/* Seksi 2: Spreadsheet Explorer */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] leading-7 font-semibold font-display text-fg">
              Spreadsheet pratinjau data
            </h2>
            <p className="text-[13px] text-muted mt-0.5">
              {fullSpreadsheetMode && fullRows
                ? `Menampilkan seluruh ${formatInt(fullRows.length)} baris dengan paginasi 100 baris/halaman.`
                : `Menampilkan ${formatInt(analysis.preview.length)} baris pertama.`}{" "}
              Klik sel untuk menyalin atau gunakan <strong>Salin TSV</strong> untuk Excel.
            </p>
          </div>

          {sourceFile && analysis.profile.rows > analysis.preview.length && (
            <Button
              variant={fullSpreadsheetMode ? "empiris" : "secondary"}
              size="sm"
              loading={loadingFullRows}
              icon={<Table2 size={13} strokeWidth={1.6} />}
              onClick={() => setFullSpreadsheetMode((v) => !v)}
            >
              {fullSpreadsheetMode
                ? "Kembali ke 50 Baris Cepat"
                : `Muat Seluruh ${formatInt(analysis.profile.rows)} Baris`}
            </Button>
          )}
        </div>

        <DataTable
          data={activeRows}
          columns={previewColumns}
          maxHeight={460}
          searchable
          searchPlaceholder="Cari nilai di seluruh sel…"
          columnToggle
          inspectable
          copyable
          stickyFirstCol
          pageSize={100}
        />
      </section>

      {/* Seksi 3: Bersihkan data */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[20px] leading-7 font-semibold font-display text-fg">
              Bersihkan data
            </h2>
            <p className="text-[13px] text-fg-2 mt-1">
              Data asli kamu tidak berubah. Setelah pembersihan selesai, VELA
              otomatis menyimpan versi baru dan menganalisis ulang seluruh
              halaman.
            </p>
          </div>
          {sourceFile && (
            <Button
              variant="empiris"
              size="sm"
              icon={<SlidersHorizontal size={13} strokeWidth={1.6} />}
              onClick={() => setAdvancedCleanOpen(true)}
            >
              Opsi Lanjutan (Metode Imputasi &amp; Nilai 0)…
            </Button>
          )}
        </div>

        {!sourceFile ? (
          <Card padding="md" className="bg-subtle">
            <p className="text-[13px] text-fg-2">
              Mode pratinjau contoh tidak menyertakan file mentah. Unggah file
              dataset di halaman Overview untuk menjalankan pembersihan data.
            </p>
          </Card>
        ) : (
          <>
            <Disclosure
              expandLabel={`Filter cakupan kolom aksi cepat (${selectedCleanCols.length > 0 ? `${selectedCleanCols.length} dipilih` : "semua kolom"})`}
              collapseLabel="Tutup pilihan kolom"
            >
              <Card padding="md" className="space-y-3">
                <p className="text-xs text-muted">
                  Jika tidak ada kolom yang dicentang, aksi cepat diterapkan ke
                  seluruh kolom.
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
                      kind={
                        analysis.profile.missing_values === 0
                          ? "good"
                          : "warning"
                      }
                      label={
                        analysis.profile.missing_values === 0
                          ? "Bersih"
                          : `${formatInt(analysis.profile.missing_values)} sel`
                      }
                    />
                  </div>
                  <p className="text-[13px] text-fg-2 leading-relaxed">
                    Menggunakan <Term id="imputasi">imputasi</Term> median untuk
                    kolom angka dan modus untuk kategori agar jumlah baris tetap
                    utuh.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  loading={isCleaning && cleaningStrategy === "impute"}
                  disabled={isCleaning || reanalyzing}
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
                      Hapus baris bernilai kosong
                    </h3>
                    <StatusBadge
                      kind={
                        analysis.profile.missing_values === 0
                          ? "good"
                          : "warning"
                      }
                      label={
                        analysis.profile.missing_values === 0
                          ? "Bersih"
                          : `${formatInt(analysis.profile.missing_values)} sel`
                      }
                    />
                  </div>
                  <p className="text-[13px] text-fg-2 leading-relaxed">
                    Menghapus baris yang memiliki{" "}
                    <Term id="missing">nilai kosong</Term> pada kolom terpilih.
                    Cocok jika proporsi sel kosong kecil.
                  </p>
                </div>
                <Button
                  variant="danger-outline"
                  size="sm"
                  icon={<Trash2 size={13} strokeWidth={1.5} />}
                  loading={isCleaning && cleaningStrategy === "drop_rows"}
                  disabled={isCleaning || reanalyzing}
                  onClick={() => setConfirmDropRows(true)}
                >
                  {cleanPhase === "analyzing" &&
                  cleaningStrategy === "drop_rows"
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
                      kind={
                        analysis.profile.duplicate_rows === 0
                          ? "good"
                          : "warning"
                      }
                      label={
                        analysis.profile.duplicate_rows === 0
                          ? "Bersih"
                          : `${formatInt(analysis.profile.duplicate_rows)} baris`
                      }
                    />
                  </div>
                  <p className="text-[13px] text-fg-2 leading-relaxed">
                    Menghapus baris <Term id="duplikat">duplikat</Term> yang
                    isinya identik dengan mempertahankan kemunculan pertama.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<CopyX size={13} strokeWidth={1.5} />}
                  loading={isCleaning && cleaningStrategy === "drop_duplicates"}
                  disabled={isCleaning || reanalyzing}
                  onClick={() =>
                    void runQuickClean("drop_duplicates", {
                      columns: selectedCleanCols,
                    })
                  }
                >
                  {cleanPhase === "analyzing" &&
                  cleaningStrategy === "drop_duplicates"
                    ? "Menganalisis ulang…"
                    : "Hapus baris duplikat"}
                </Button>
              </Card>
            </div>
          </>
        )}

        {cleanError && (
          <ErrorState title="Pembersihan dataset gagal" reason={cleanError} />
        )}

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
                  {formatInt(cleanReport.rows_before)} →{" "}
                  {formatInt(cleanReport.rows_after)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">
                  Sel kosong sebelum → sesudah
                </p>
                <p className="font-semibold text-fg tabular-nums mt-0.5">
                  {formatInt(cleanReport.missing_before)} →{" "}
                  {formatInt(cleanReport.missing_after)}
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
                Kolom dibuang karena melewati ambang kosong:{" "}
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
            <History size={16} strokeWidth={1.5} className="text-empiris" />
            <h2 className="text-[20px] leading-7 font-semibold font-display text-fg">
              Riwayat versi
            </h2>
          </div>
          <span className="text-xs text-muted">
            Tersimpan lokal di browser ini.
          </span>
        </div>

        {versions.length === 0 ? (
          <Card padding="md">
            <p className="text-[13px] text-muted">
              Belum ada versi tersimpan. Setiap pembersihan dataset otomatis
              dicatat di sini agar mudah dibandingkan atau dipulihkan.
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
                          <StatusBadge
                            kind="info"
                            label={strategyLabel(ver.strategy)}
                          />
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
                          onClick={() => void handleRestoreVersion(ver)}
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
                          <p className="text-muted">
                            Sel kosong (versi ini vs aktif)
                          </p>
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

      {/* Versi Dataset Server SQLite (Paritas Desktop DatasetVersionManager) */}
      <ServerVersionsPanel
        datasetName={analysis.filename}
        sourceFile={sourceFile}
        onRestoreCsv={async (csvText, filename) => {
          setReanalyzing(true);
          try {
            const file = new File([csvText], filename, { type: "text/csv" });
            const updated = await analyzeDataset<DatasetAnalysis>(file.name, file);
            setDataset(updated, file);
          } finally {
            setReanalyzing(false);
          }
        }}
      />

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
          <Button variant="empiris" size="sm" onClick={() => navigate("/ml")}>
            Pilih metode ML →
          </Button>
        </div>
      </div>

      {/* Studio Pembersihan Lanjutan */}
      <AdvancedCleanDialog
        open={advancedCleanOpen}
        onClose={() => setAdvancedCleanOpen(false)}
        sourceFile={sourceFile}
        initialColumns={selectedCleanCols}
        onApplyCleaned={handleApplyAdvancedClean}
      />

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

            {selectedColumn.mean !== undefined &&
              selectedColumn.mean !== null && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border-t border-line pt-3 tabular-nums text-xs">
                  <div>
                    <p className="text-muted">Min</p>
                    <p className="font-semibold">
                      {formatNumber(selectedColumn.min)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Q1</p>
                    <p className="font-semibold">
                      {formatNumber(selectedColumn.q1)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Median</p>
                    <p className="font-semibold">
                      {formatNumber(selectedColumn.median)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Mean</p>
                    <p className="font-semibold">
                      {formatNumber(selectedColumn.mean)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Q3</p>
                    <p className="font-semibold">
                      {formatNumber(selectedColumn.q3)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Max</p>
                    <p className="font-semibold">
                      {formatNumber(selectedColumn.max)}
                    </p>
                  </div>
                </div>
              )}

            {selectedColumn.top_values &&
              selectedColumn.top_values.length > 0 && (
                <div className="border-t border-line pt-3 space-y-2">
                  <p className="font-medium text-fg">
                    Nilai paling sering muncul
                  </p>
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

      <ConfirmDialog
        open={confirmDeleteActive}
        onClose={() => setConfirmDeleteActive(false)}
        onConfirm={() => {
          const removedName = analysis.filename;
          setConfirmDeleteActive(false);
          clearDataset();
          addToast(`Dataset “${removedName}” dihapus dari sesi aktif.`, "info");
          navigate("/workspace");
        }}
        dangerous
        title="Hapus dataset yang sudah dianalisis?"
        description={`Dataset “${analysis.filename}” beserta hasil analisis dan evaluasi ML pada sesi aktif akan dihapus. Kamu dapat mengunggah atau mencari dataset baru kapan saja.`}
        confirmLabel="Ya, hapus dataset"
      />
    </div>
  );
}
