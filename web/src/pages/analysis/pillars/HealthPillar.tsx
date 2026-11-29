import { useMemo } from "react";
import { BarChart2, CopyX, Trash2 } from "lucide-react";
import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import StatusBadge from "../../../components/ui/StatusBadge";
import Disclosure from "../../../components/ui/Disclosure";
import DataTable, { type DataColumn } from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import Term from "../../../components/ui/Term";
import { MonochromeBarChart } from "../../../components/charts/MonochromeCharts";
import { formatInt, formatNumber, formatPercent } from "../../../lib/format";
import type {
  DatasetAnalysis,
  MissingStat,
  OutlierStat,
} from "../../../lib/types";
import type { CleanStrategy } from "../../../lib/types.extra";

interface HealthPillarProps {
  activeTab: "diagnosis" | "kosong" | "duplikat" | "outlier";
  analysis: DatasetAnalysis;
  sourceFile: File | null;
  isCleaning: boolean;
  cleaningStrategy: CleanStrategy | null;
  cleanPhase: string;
  onRunQuickClean: (strategy: CleanStrategy) => Promise<unknown>;
  onRequestDropRows: () => void;
  onJumpToColumnStat: (column: string) => void;
}

/** Pilar 1 Analisis VELA: Kesehatan Data (Diagnosis, Nilai Kosong, Duplikat, Outlier) */
export default function HealthPillar({
  activeTab,
  analysis,
  sourceFile,
  isCleaning,
  cleaningStrategy,
  cleanPhase,
  onRunQuickClean,
  onRequestDropRows,
  onJumpToColumnStat,
}: HealthPillarProps) {
  const missingColumns = useMemo<DataColumn<MissingStat>[]>(
    () => [
      {
        id: "column",
        accessorKey: "column",
        header: "Kolom",
        cell: (row) => (
          <span className="font-mono text-xs font-medium">{row.column}</span>
        ),
      },
      {
        id: "missing_count",
        accessorKey: "missing_count",
        header: "Sel Kosong",
        numeric: true,
        cell: (row) => formatInt(row.missing_count),
      },
      {
        id: "missing_percentage",
        accessorKey: "missing_percentage",
        header: "% Kosong",
        numeric: true,
        cell: (row) => formatPercent(row.missing_percentage),
      },
      {
        id: "zero_count",
        accessorKey: "zero_count",
        header: "Nilai Nol",
        numeric: true,
        cell: (row) => formatInt(row.zero_count),
      },
      {
        id: "zero_percentage",
        accessorKey: "zero_percentage",
        header: "% Nol",
        numeric: true,
        cell: (row) => formatPercent(row.zero_percentage),
      },
    ],
    []
  );

  const outlierColumns = useMemo<DataColumn<OutlierStat>[]>(
    () => [
      {
        id: "column",
        accessorKey: "column",
        header: "Kolom",
        cell: (row) => (
          <span className="font-mono text-xs font-medium">{row.column}</span>
        ),
      },
      {
        id: "outlier_count",
        accessorKey: "outlier_count",
        header: "Jumlah Outlier",
        numeric: true,
        cell: (row) => formatInt(row.outlier_count),
      },
      {
        id: "outlier_percentage",
        accessorKey: "outlier_percentage",
        header: "% Outlier",
        numeric: true,
        cell: (row) => (
          <span
            className={
              row.outlier_percentage > 5 ? "text-warning font-semibold" : ""
            }
          >
            {formatPercent(row.outlier_percentage)}
          </span>
        ),
      },
      {
        id: "lower_bound",
        accessorKey: "lower_bound",
        header: "Batas Bawah",
        numeric: true,
        cell: (row) => formatNumber(row.lower_bound),
      },
      {
        id: "upper_bound",
        accessorKey: "upper_bound",
        header: "Batas Atas",
        numeric: true,
        cell: (row) => formatNumber(row.upper_bound),
      },
    ],
    []
  );

  const duplicateRowCols = useMemo<DataColumn<Record<string, unknown>>[]>(
    () =>
      analysis.column_names.map((col) => ({
        id: col,
        accessorKey: col,
        header: col,
        cell: (row) => {
          const val = row[col];
          return val === null || val === undefined || val === "" ? (
            <span className="text-muted bg-subtle px-1.5 py-0.5 rounded">
              —
            </span>
          ) : (
            <span className="text-xs">{String(val)}</span>
          );
        },
      })),
    [analysis.column_names]
  );

  if (activeTab === "diagnosis") {
    return (
      <div className="space-y-4 vela-panel-enter">
        <p className="text-sm text-fg-2">
          Setiap temuan diuraikan lewat 4 pilar diagnostik: masalah, besaran
          dampak, konsekuensi pemodelan, dan opsi penanganan.
        </p>
        {analysis.quality.length === 0 ? (
          <Card padding="md" tone="good">
            <p className="text-sm text-fg">
              Seluruh pemeriksaan otomatis (duplikat, nilai kosong, outlier,
              identifier, dan kolom konstan) lolos tanpa kendala.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {analysis.quality.map((item, idx) => (
              <Card
                key={idx}
                padding="lg"
                tone={
                  item.severity === "critical"
                    ? "critical"
                    : item.severity === "warning"
                      ? "warning"
                      : "default"
                }
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-muted">
                      {item.category.replaceAll("_", " ")}
                    </span>
                    <h3 className="text-sm font-semibold text-fg">
                      {item.title}
                    </h3>
                  </div>
                  <StatusBadge
                    kind={
                      item.severity === "critical"
                        ? "critical"
                        : item.severity === "warning"
                          ? "warning"
                          : "info"
                    }
                    label={
                      item.severity === "critical"
                        ? "Kritis"
                        : item.severity === "warning"
                          ? "Peringatan"
                          : "Info"
                    }
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      1 · Masalah
                    </p>
                    <p className="text-fg-2 leading-relaxed">{item.problem}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      2 · Besaran
                    </p>
                    <p className="text-fg-2 leading-relaxed">
                      {item.magnitude || "—"}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      3 · Dampak
                    </p>
                    <p className="text-fg-2 leading-relaxed">{item.impact}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      4 · Opsi Penanganan
                    </p>
                    <ul className="list-disc list-inside text-fg-2 space-y-0.5">
                      {item.options.map((opt, i) => (
                        <li key={i}>{opt}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {item.affected_columns.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-line text-xs">
                    <span className="text-muted mr-1">Kolom terkait:</span>
                    {item.affected_columns.slice(0, 10).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => onJumpToColumnStat(col)}
                        className="px-2 py-0.5 bg-subtle border border-line font-mono text-[11px] hover:border-empiris hover:text-empiris transition-colors cursor-pointer"
                        style={{ borderRadius: "var(--radius-sm)" }}
                      >
                        {col}
                      </button>
                    ))}
                  </div>
                )}

                {sourceFile &&
                  item.category === "missing_values" &&
                  analysis.profile.missing_values > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-xs">
                      <span className="text-muted">
                        Perbaikan cepat: isi{" "}
                        {formatInt(analysis.profile.missing_values)} sel kosong
                        tanpa mengurangi baris.
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isCleaning && cleaningStrategy === "impute"}
                        disabled={isCleaning}
                        onClick={() => void onRunQuickClean("impute")}
                      >
                        {cleanPhase === "analyzing" &&
                        cleaningStrategy === "impute"
                          ? "Menganalisis ulang…"
                          : "Isi nilai kosong otomatis"}
                      </Button>
                    </div>
                  )}

                {sourceFile &&
                  item.category === "duplicates" &&
                  analysis.profile.duplicate_rows > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-xs">
                      <span className="text-muted">
                        Perbaikan cepat: hapus{" "}
                        {formatInt(analysis.profile.duplicate_rows)} baris ganda.
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<CopyX size={12} />}
                        loading={
                          isCleaning && cleaningStrategy === "drop_duplicates"
                        }
                        disabled={isCleaning}
                        onClick={() => void onRunQuickClean("drop_duplicates")}
                      >
                        {cleanPhase === "analyzing" &&
                        cleaningStrategy === "drop_duplicates"
                          ? "Menganalisis ulang…"
                          : "Hapus Duplikat Otomatis"}
                      </Button>
                    </div>
                  )}
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === "kosong") {
    const sortedMissing = [...analysis.missing_values].sort(
      (a, b) => b.missing_percentage - a.missing_percentage
    );
    const affectedMissing = sortedMissing.filter((m) => m.missing_count > 0);
    const zeroCols = [...analysis.missing_values]
      .filter((m) => m.zero_count > 0)
      .sort((a, b) => b.zero_percentage - a.zero_percentage)
      .slice(0, 10);

    return (
      <div className="space-y-6 vela-panel-enter">
        {sourceFile && (
          <Card
            padding="md"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="text-[13px] font-semibold text-fg">
                Pembersihan cepat nilai kosong (
                {formatInt(analysis.profile.missing_values)} sel kosong
                terdeteksi)
              </p>
              <p className="text-xs text-muted">
                Data asli kamu tetap aman; hasil pembersihan langsung dianalisis
                ulang.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                loading={isCleaning && cleaningStrategy === "impute"}
                disabled={isCleaning}
                onClick={() => void onRunQuickClean("impute")}
              >
                {cleanPhase === "analyzing" && cleaningStrategy === "impute"
                  ? "Menganalisis ulang…"
                  : "Isi nilai kosong otomatis"}
              </Button>
              <Button
                variant="danger-outline"
                size="sm"
                icon={<Trash2 size={13} strokeWidth={1.5} />}
                loading={isCleaning && cleaningStrategy === "drop_rows"}
                disabled={isCleaning}
                onClick={onRequestDropRows}
              >
                {cleanPhase === "analyzing" && cleaningStrategy === "drop_rows"
                  ? "Menganalisis ulang…"
                  : "Hapus baris kosong"}
              </Button>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg">
                <Term id="missing">Nilai kosong</Term> per kolom
              </h3>
              <span className="text-xs text-muted">
                {affectedMissing.length} kolom terdampak · ambang 5% &amp; 20%
              </span>
            </div>
            {affectedMissing.length > 0 ? (
              <MonochromeBarChart
                data={affectedMissing
                  .slice(0, 10)
                  .map((m) => ({ label: m.column, value: m.missing_percentage }))}
                valueLabel="% Kosong"
                height={Math.max(
                  220,
                  Math.min(10, affectedMissing.length) * 30
                )}
                horizontal
                thresholds={[5, 20]}
                exportName="nilai_kosong_per_kolom"
                exportTitle="Persentase Nilai Kosong per Kolom"
              />
            ) : (
              <p className="text-[13px] text-muted py-4">
                Tidak ada nilai kosong pada kolom yang dianalisis.
              </p>
            )}
          </Card>

          <Card padding="lg" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg">Nilai nol (0)</h3>
              <span className="text-xs text-muted">
                Perlu dicek apakah 0 berarti data valid atau kosong
              </span>
            </div>
            {zeroCols.length > 0 ? (
              <MonochromeBarChart
                data={zeroCols.map((m) => ({
                  label: m.column,
                  value: m.zero_percentage,
                }))}
                valueLabel="% Nilai Nol"
                height={Math.max(200, zeroCols.length * 28)}
                horizontal
              />
            ) : (
              <p className="text-xs text-muted py-4">
                Tidak ada kolom dengan nilai nol yang menonjol.
              </p>
            )}
          </Card>
        </div>

        <Disclosure
          expandLabel="Lihat tabel lengkap nilai kosong & nol"
          collapseLabel="Tutup tabel"
        >
          <DataTable
            data={sortedMissing}
            columns={missingColumns}
            maxHeight={380}
          />
        </Disclosure>
      </div>
    );
  }

  if (activeTab === "duplikat") {
    return (
      <div className="space-y-4 vela-panel-enter">
        <Card
          padding="md"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-fg">
            Ditemukan{" "}
            <strong className="tabular-nums">
              {formatInt(analysis.duplicates.duplicate_count)}
            </strong>{" "}
            baris <Term id="duplikat">duplikat</Term> (
            <span className="tabular-nums">
              {formatPercent(analysis.duplicates.duplicate_percentage)}
            </span>{" "}
            dari {formatInt(analysis.profile.rows)} baris).
          </p>
          {sourceFile && analysis.duplicates.duplicate_count > 0 && (
            <Button
              variant="primary"
              size="sm"
              icon={<CopyX size={13} />}
              loading={isCleaning && cleaningStrategy === "drop_duplicates"}
              disabled={isCleaning}
              onClick={() => void onRunQuickClean("drop_duplicates")}
            >
              {cleanPhase === "analyzing" &&
              cleaningStrategy === "drop_duplicates"
                ? "Menganalisis ulang…"
                : "Hapus Duplikat & Analisis Ulang"}
            </Button>
          )}
        </Card>
        {analysis.duplicates_detail.rows.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs text-muted">
              Contoh baris duplikat (maks. 6 baris)
            </p>
            <DataTable
              data={
                analysis.duplicates_detail.rows as Record<string, unknown>[]
              }
              columns={duplicateRowCols}
              maxHeight={340}
            />
          </div>
        ) : (
          <Card padding="md" tone="good">
            <p className="text-xs text-fg">
              Tidak ada baris duplikat identik pada seluruh kolom.
            </p>
          </Card>
        )}
      </div>
    );
  }

  /* activeTab === "outlier" */
  if (analysis.outliers.length === 0) {
    return (
      <EmptyState
        icon={<BarChart2 size={24} strokeWidth={1.5} />}
        title="Tidak ada kolom angka untuk pemeriksaan outlier"
        description="Deteksi outlier (1,5×IQR) hanya berlaku pada kolom angka. Dataset kamu tidak memiliki kolom numerik yang dapat dihitung."
      />
    );
  }

  return (
    <div className="space-y-5 vela-panel-enter">
      <p className="text-sm text-fg-2">
        <Term id="outlier">Outlier</Term> dideteksi memakai rentang antarkuartil
        (1,5×IQR). Periksa konteks domain sebelum menghapus nilai ekstrem.
      </p>
      {analysis.outliers.some((o) => o.outlier_count > 0) && (
        <Card padding="lg">
          <MonochromeBarChart
            data={[...analysis.outliers]
              .filter((o) => o.outlier_count > 0)
              .sort((a, b) => b.outlier_percentage - a.outlier_percentage)
              .slice(0, 12)
              .map((o) => ({ label: o.column, value: o.outlier_percentage }))}
            valueLabel="% Outlier"
            height={240}
            horizontal
            exportName="outlier_per_kolom"
            exportTitle="Persentase Outlier per Kolom"
          />
        </Card>
      )}
      <DataTable
        data={analysis.outliers}
        columns={outlierColumns}
        maxHeight={420}
      />
    </div>
  );
}
