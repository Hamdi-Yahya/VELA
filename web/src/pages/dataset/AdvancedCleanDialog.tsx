import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { Dialog } from "../../components/ui/Dialog";
import Button from "../../components/ui/Button";
import { Checkbox, Input, Select } from "../../components/ui/Input";
import StatusBadge from "../../components/ui/StatusBadge";
import { formatInt, formatPercent } from "../../lib/format";
import {
  buildCleanedCsvFile,
  parseCsvForCleaning,
  runAdvancedCleanOnTable,
  type AdvancedCleanConfig,
  type AdvancedStrategy,
  type ImputeMethod,
  type ParsedCsvTable,
  type ZeroMode,
} from "../../lib/localCleaner";
import type { CleanReport } from "../../lib/types";

interface AdvancedCleanDialogProps {
  open: boolean;
  onClose: () => void;
  sourceFile: File | null;
  initialStrategy?: AdvancedStrategy;
  initialColumns?: string[];
  onApplyCleaned: (payload: {
    file: File;
    csvText: string;
    report: CleanReport;
  }) => Promise<void>;
}

const EMPTY_COLUMNS: string[] = [];

/** Studio Pembersihan Lanjutan VELA — setara DropMissingOptionsDialog + Preview di Desktop */
export default function AdvancedCleanDialog({
  open,
  onClose,
  sourceFile,
  initialStrategy = "impute",
  initialColumns = EMPTY_COLUMNS,
  onApplyCleaned,
}: AdvancedCleanDialogProps) {
  const [parsedTable, setParsedTable] = useState<ParsedCsvTable | null>(null);
  const [loadingTable, setLoadingTable] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [strategy, setStrategy] = useState<AdvancedStrategy>(initialStrategy);
  const [selectedCols, setSelectedCols] = useState<string[]>(initialColumns);
  const [how, setHow] = useState<"any" | "all">("any");
  const [colThreshold, setColThreshold] = useState<string>("0.5");
  const [imputeMethod, setImputeMethod] = useState<ImputeMethod>("median");
  const [constantValue, setConstantValue] = useState<string>("0");
  const [zeroMode, setZeroMode] = useState<ZeroMode>("off");
  const [zeroCols, setZeroCols] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !sourceFile) return;
    let active = true;
    setStrategy(initialStrategy);
    setSelectedCols(initialColumns);
    setZeroMode("off");
    setZeroCols([]);
    setLoadingTable(true);
    sourceFile
      .text()
      .then((txt) => {
        if (!active) return;
        const tbl = parseCsvForCleaning(txt);
        setParsedTable(tbl);
        setSelectedCols((prev) => prev.filter((c) => tbl.columns.includes(c)));
      })
      .finally(() => {
        if (active) setLoadingTable(false);
      });
    return () => {
      active = false;
    };
  }, [open, sourceFile, initialStrategy, initialColumns]);

  const config = useMemo<AdvancedCleanConfig>(
    () => ({
      strategy,
      columns: selectedCols,
      how,
      colThreshold: Math.min(
        0.95,
        Math.max(0.05, Number.parseFloat(colThreshold) || 0.5)
      ),
      imputeMethod,
      constantValue,
      zeroMode,
      zeroColumns: zeroCols,
    }),
    [
      strategy,
      selectedCols,
      how,
      colThreshold,
      imputeMethod,
      constantValue,
      zeroMode,
      zeroCols,
    ]
  );

  const previewResult = useMemo(() => {
    if (!parsedTable || parsedTable.columns.length === 0) return null;
    return runAdvancedCleanOnTable(parsedTable, config);
  }, [parsedTable, config]);

  const numericColsList = useMemo(
    () => (parsedTable ? Array.from(parsedTable.numericCols) : []),
    [parsedTable]
  );

  const handleConfirm = async () => {
    if (!sourceFile || !previewResult) return;
    setSubmitting(true);
    try {
      const { csvText, file } = buildCleanedCsvFile(
        sourceFile.name,
        previewResult
      );
      await onApplyCleaned({
        file,
        csvText,
        report: previewResult.report,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Studio Pembersihan Data Lanjutan"
      description="Atur strategi pembersihan, metode imputasi, perlakuan nilai 0, dan tinjau dampaknya secara real-time sebelum diterapkan."
      size="lg"
    >
      {loadingTable || !parsedTable ? (
        <div className="py-10 text-center text-xs text-muted">
          Memuat struktur tabel untuk kalkulasi pratinjau…
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          {/* Panel Pratinjau Dampak Real-Time */}
          {previewResult && (
            <div
              className="p-3.5 bg-empiris-bg/70 border border-empiris-border space-y-2.5"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-empiris">
                  <Sparkles size={13} strokeWidth={1.75} />
                  Simulasi Dampak Pembersihan
                </span>
                <StatusBadge
                  kind={
                    previewResult.report.percent_dropped > 25
                      ? "warning"
                      : "good"
                  }
                  label={
                    previewResult.report.percent_dropped > 25
                      ? `Hati-hati: −${formatPercent(previewResult.report.percent_dropped)} baris`
                      : "Aman diterapkan"
                  }
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="bg-surface border border-line p-2.5 rounded-md">
                  <p className="text-[11px] text-muted">Baris</p>
                  <p className="text-sm font-semibold text-fg mt-0.5">
                    {formatInt(previewResult.report.rows_before)} →{" "}
                    {formatInt(previewResult.report.rows_after)}
                  </p>
                </div>
                <div className="bg-surface border border-line p-2.5 rounded-md">
                  <p className="text-[11px] text-muted">Kolom</p>
                  <p className="text-sm font-semibold text-fg mt-0.5">
                    {formatInt(parsedTable.columns.length)} →{" "}
                    {formatInt(previewResult.report.columns_after)}
                  </p>
                </div>
                <div className="bg-surface border border-line p-2.5 rounded-md">
                  <p className="text-[11px] text-muted">Sel Kosong</p>
                  <p className="text-sm font-semibold text-fg mt-0.5">
                    {formatInt(previewResult.report.missing_before)} →{" "}
                    {formatInt(previewResult.report.missing_after)}
                  </p>
                </div>
                <div className="bg-surface border border-line p-2.5 rounded-md">
                  <p className="text-[11px] text-muted">Sel Terisi</p>
                  <p className="text-sm font-semibold text-fg mt-0.5">
                    +{formatInt(previewResult.report.cells_imputed)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Pilihan Strategi & Opsi Spesifik */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="Strategi utama"
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as AdvancedStrategy)}
              options={[
                { value: "impute", label: "Imputasi (Isi nilai kosong)" },
                { value: "drop_rows", label: "Hapus baris bernilai kosong" },
                {
                  value: "drop_cols",
                  label: "Hapus kolom yang terlalu banyak kosong",
                },
                {
                  value: "drop_duplicates",
                  label: "Hapus baris duplikat identik",
                },
              ]}
            />

            {strategy === "impute" && (
              <Select
                label="Metode imputasi"
                value={imputeMethod}
                onChange={(e) =>
                  setImputeMethod(e.target.value as ImputeMethod)
                }
                options={[
                  {
                    value: "median",
                    label: "Median (angka) + Modus (kategori)",
                  },
                  {
                    value: "mean",
                    label: "Mean / Rata-rata (angka) + Modus",
                  },
                  { value: "mode", label: "Modus (nilai terbanyak)" },
                  { value: "ffill", label: "Forward Fill (nilai sebelumnya)" },
                  {
                    value: "bfill",
                    label: "Backward Fill (nilai sesudahnya)",
                  },
                  { value: "constant", label: "Nilai konstanta kustom" },
                ]}
              />
            )}

            {strategy === "drop_rows" && (
              <Select
                label="Aturan penghapusan baris"
                value={how}
                onChange={(e) => setHow(e.target.value as "any" | "all")}
                options={[
                  {
                    value: "any",
                    label: "Hapus jika minimal 1 kolom terpilih kosong",
                  },
                  {
                    value: "all",
                    label: "Hapus hanya jika SEMUA kolom terpilih kosong",
                  },
                ]}
              />
            )}

            {strategy === "drop_cols" && (
              <Input
                label="Ambang batas proporsi kosong (0.05 – 0.95)"
                type="number"
                step="0.05"
                min="0.05"
                max="0.95"
                value={colThreshold}
                onChange={(e) => setColThreshold(e.target.value)}
              />
            )}
          </div>

          {strategy === "impute" && imputeMethod === "constant" && (
            <Input
              label="Nilai pengisi konstanta"
              value={constantValue}
              onChange={(e) => setConstantValue(e.target.value)}
              placeholder="Mis. 0 atau Tidak Diketahui"
            />
          )}

          {/* Perlakuan Nilai 0 (Fitur Khas Desktop DORA) */}
          <div className="space-y-2.5 pt-2 border-t border-line">
            <Select
              label="Perlakuan nilai angka 0 (Zero-as-Missing)"
              value={zeroMode}
              onChange={(e) => setZeroMode(e.target.value as ZeroMode)}
              options={[
                {
                  value: "off",
                  label: "Standar — jangan anggap angka 0 sebagai kosong",
                },
                {
                  value: "selective",
                  label: "Selektif — pilih kolom numerik yang 0-nya berarti kosong",
                },
                {
                  value: "strict",
                  label: "Ketat — anggap semua angka 0 sebagai nilai kosong",
                },
              ]}
            />

            {zeroMode === "selective" && (
              <div
                className="p-3 bg-subtle/60 border border-line max-h-32 overflow-y-auto space-y-2"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-[11px] font-medium text-fg-2">
                  Pilih kolom numerik yang nilai 0-nya adalah data hilang (misal tekanan darah = 0):
                </p>
                {numericColsList.length === 0 ? (
                  <p className="text-muted">Tidak ada kolom numerik.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {numericColsList.map((col) => (
                      <Checkbox
                        key={col}
                        label={`${col} (${formatInt(parsedTable.zeroCounts[col] ?? 0)} nilai 0)`}
                        checked={zeroCols.includes(col)}
                        onChange={(e) =>
                          setZeroCols((prev) =>
                            e.target.checked
                              ? [...prev, col]
                              : prev.filter((c) => c !== col)
                          )
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {zeroMode === "strict" && (
              <div
                className="flex items-start gap-2 p-2.5 bg-warning-bg text-warning border border-warning/25"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>
                  Peringatan: seluruh nilai 0 pada kolom numerik akan dianggap kosong. Pastikan kolom biner (0/1) tidak ikut terdampak.
                </span>
              </div>
            )}
          </div>

          {/* Cakupan Kolom */}
          <div className="space-y-2 pt-2 border-t border-line">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-fg">
                Cakupan kolom (
                {selectedCols.length === 0
                  ? `Semua ${parsedTable.columns.length} kolom`
                  : `${selectedCols.length} dipilih`}
                )
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCols(parsedTable.columns)}
                  className="text-empiris hover:underline cursor-pointer"
                >
                  Pilih semua
                </button>
                <span className="text-muted">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedCols([])}
                  className="text-muted hover:text-fg cursor-pointer"
                >
                  Reset (semua)
                </button>
              </div>
            </div>

            <div
              className="p-3 bg-subtle/40 border border-line max-h-36 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {parsedTable.columns.map((col) => {
                const isChecked =
                  selectedCols.length === 0 || selectedCols.includes(col);
                const isLastSelected =
                  selectedCols.length === 1 && selectedCols[0] === col;
                return (
                  <Checkbox
                    key={col}
                    label={col}
                    checked={isChecked}
                    disabled={isLastSelected}
                    onChange={(e) => {
                      const base =
                        selectedCols.length === 0
                          ? parsedTable.columns
                          : selectedCols;
                      const next = e.target.checked
                        ? Array.from(new Set([...base, col]))
                        : base.filter((c) => c !== col);
                      if (next.length === 0) return;
                      setSelectedCols(
                        next.length === parsedTable.columns.length ? [] : next
                      );
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Tombol Eksekusi */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
            <span className="inline-flex items-center gap-1.5 text-muted">
              <CheckCircle2 size={13} className="text-good shrink-0" />
              Otomatis disimpan ke riwayat versi lokal
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onClose}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={submitting}
                onClick={() => void handleConfirm()}
              >
                Terapkan &amp; Analisis Ulang
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
