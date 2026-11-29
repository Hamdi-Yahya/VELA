import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BarChart2, CopyX, Download, Play, Trash2 } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Tabs from "../../components/ui/Tabs";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/ui/StatusBadge";
import Disclosure from "../../components/ui/Disclosure";
import DataTable, { type DataColumn } from "../../components/ui/DataTable";
import { ConfirmDialog } from "../../components/ui/Dialog";
import { Input, Select } from "../../components/ui/Input";
import ScoreBar from "../../components/ui/ScoreBar";
import ErrorState from "../../components/ui/ErrorState";
import Term from "../../components/ui/Term";
import {
  CorrelationHeatmap,
  MonochromeBarChart,
  MonochromeBoxPlotChart,
  MonochromeDensityChart,
  MonochromeLineChart,
  MonochromeScatterChart,
} from "../../components/charts/MonochromeCharts";
import {
  fetchVisualization,
  runInferentialTest,
  type InferentialResult,
  type VisualizationResponse,
} from "../../lib/api/analysis";
import { downloadVisualizationCsv } from "../../lib/exportChart";
import { useQuickClean } from "../../lib/hooks/useQuickClean";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { formatInt, formatNumber, formatPercent } from "../../lib/format";
import type { ColumnStat, MissingStat, OutlierStat } from "../../lib/types";

const VALID_TABS = [
  "diagnosis",
  "statistik",
  "visualisasi",
  "distribusi",
  "kosong",
  "outlier",
  "duplikat",
  "korelasi",
  "inferensial",
  "fingerprint",
] as const;

type TabKey = (typeof VALID_TABS)[number];

const CHART_OPTIONS = [
  { value: "histogram", label: "Histogram (Numerik)" },
  { value: "box", label: "Box Plot (Numerik)" },
  { value: "density", label: "Density / KDE Curve (Numerik)" },
  { value: "ecdf", label: "ECDF — Distribusi Kumulatif (Numerik)" },
  { value: "qq", label: "Normal Q-Q Plot (Numerik)" },
  { value: "scatter", label: "Scatter Plot (X vs Y Numerik)" },
  { value: "grouped_box", label: "Grouped Box Plot (Numerik per Kategori)" },
  { value: "bar", label: "Bar Chart Kategori" },
  { value: "covariance", label: "Covariance Heatmap" },
  { value: "categorical_assoc", label: "Asosiasi Kategori (Cramér's V)" },
];

const INFERENTIAL_TESTS = [
  { id: "shapiro", label: "Shapiro-Wilk (Uji Normalitas)", mode: "single_num" },
  { id: "anderson", label: "Anderson-Darling (Uji Normalitas)", mode: "single_num" },
  { id: "welch_t", label: "Welch Independent t-test (2 Kelompok)", mode: "group" },
  { id: "mann_whitney", label: "Mann-Whitney U (2 Kelompok Non-parametrik)", mode: "group" },
  { id: "anova", label: "One-way ANOVA (≥3 Kelompok)", mode: "group" },
  { id: "welch_anova", label: "Welch ANOVA (≥3 Kelompok)", mode: "group" },
  { id: "kruskal", label: "Kruskal-Wallis (≥3 Kelompok Non-parametrik)", mode: "group" },
  { id: "levene", label: "Levene Test (Kesamaan Varians)", mode: "group" },
  { id: "bartlett", label: "Bartlett Test (Kesamaan Varians)", mode: "group" },
  { id: "paired_t", label: "Paired t-test (2 Kolom Berpasangan)", mode: "pair_num" },
  { id: "wilcoxon", label: "Wilcoxon Signed-Rank (Berpasangan)", mode: "pair_num" },
  { id: "chi_square", label: "Chi-Square (Asosiasi 2 Kategori)", mode: "pair_cat" },
  { id: "fisher", label: "Fisher Exact Test (Tabel 2×2 Kategori)", mode: "pair_cat" },
  { id: "pearson", label: "Korelasi Pearson (Linear)", mode: "pair_num" },
  { id: "spearman", label: "Korelasi Spearman (Peringkat)", mode: "pair_num" },
  { id: "kendall", label: "Korelasi Kendall Tau-b", mode: "pair_num" },
] as const;

/** Halaman Analisis Rinci — 10 tab lengkap setara aplikasi desktop */
export default function Analysis() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const { runQuickClean, isCleaning, cleaningStrategy, phase: cleanPhase } = useQuickClean();

  const [statSearch, setStatSearch] = useState("");
  const [showAdvancedStats, setShowAdvancedStats] = useState(false);
  const [selectedDistCol, setSelectedDistCol] = useState<string>("");
  const [confirmDropRows, setConfirmDropRows] = useState(false);

  // State tab Visualisasi Data
  const [chartType, setChartType] = useState("histogram");
  const [chartCol1, setChartCol1] = useState("");
  const [chartCol2, setChartCol2] = useState("");
  const [vizData, setVizData] = useState<VisualizationResponse | null>(null);
  const [vizLoading, setVizLoading] = useState(false);
  const [vizError, setVizError] = useState<string | null>(null);

  // State tambahan tab Korelasi (Covariance & Cramér's V)
  const [covMatrix, setCovMatrix] = useState<{ columns: string[]; values: (number | null)[][] } | null>(null);
  const [catAssocMatrix, setCatAssocMatrix] = useState<{ columns: string[]; values: (number | null)[][] } | null>(null);
  const [extraMatrixLoading, setExtraMatrixLoading] = useState(false);

  // State tab Statistik Inferensial
  const [infTest, setInfTest] = useState<string>("shapiro");
  const [infCol1, setInfCol1] = useState("");
  const [infCol2, setInfCol2] = useState("");
  const [infGroupCol, setInfGroupCol] = useState("");
  const [infLoading, setInfLoading] = useState(false);
  const [infError, setInfError] = useState<string | null>(null);
  const [infResult, setInfResult] = useState<InferentialResult | null>(null);

  const activeTab: TabKey = VALID_TABS.includes(tab as TabKey) ? (tab as TabKey) : "diagnosis";

  const numericColumns = useMemo(() => {
    if (!analysis) return [];
    return analysis.statistics
      .filter((s) => s.mean !== undefined && s.mean !== null)
      .map((s) => s.column);
  }, [analysis]);

  const categoricalColumns = useMemo(() => {
    if (!analysis) return [];
    return analysis.statistics
      .filter((s) => s.mean === undefined || s.mean === null)
      .map((s) => s.column);
  }, [analysis]);

  useEffect(() => {
    if (!analysis) return;
    if (!chartCol1 || !analysis.column_names.includes(chartCol1)) {
      setChartCol1(numericColumns[0] || analysis.column_names[0] || "");
    }
    if (!chartCol2 || !analysis.column_names.includes(chartCol2)) {
      setChartCol2(
        categoricalColumns[0] || numericColumns[1] || analysis.column_names[1] || ""
      );
    }
    if (!infCol1 || !analysis.column_names.includes(infCol1)) {
      setInfCol1(numericColumns[0] || analysis.column_names[0] || "");
    }
    if (!infCol2 || !analysis.column_names.includes(infCol2)) {
      setInfCol2(numericColumns[1] || analysis.column_names[1] || "");
    }
    if (!infGroupCol || !analysis.column_names.includes(infGroupCol)) {
      setInfGroupCol(categoricalColumns[0] || analysis.column_names[0] || "");
    }
  }, [analysis, numericColumns, categoricalColumns, chartCol1, chartCol2, infCol1, infCol2, infGroupCol]);

  // Reset hasil chart / matriks / uji saat dataset berubah (misal setelah pembersihan otomatis)
  useEffect(() => {
    setVizData(null);
    setVizError(null);
    setCovMatrix(null);
    setCatAssocMatrix(null);
    setInfResult(null);
    setInfError(null);
  }, [
    analysis?.filename,
    analysis?.profile.rows,
    analysis?.profile.missing_values,
    analysis?.profile.duplicate_rows,
  ]);

  const resolveColumnsForChart = (nextChart: string, curCol1: string, curCol2: string) => {
    const allCols = analysis?.column_names ?? [];
    let col1 = curCol1;
    let col2 = curCol2;

    if (nextChart === "bar") {
      if (!col1 || !allCols.includes(col1)) {
        col1 = categoricalColumns[0] || allCols[0] || "";
      }
      return { col1, col2 };
    }

    if (nextChart === "covariance" || nextChart === "categorical_assoc") {
      return { col1, col2 };
    }

    // Grafik numerik
    if (!col1 || !numericColumns.includes(col1)) {
      col1 = numericColumns[0] || allCols[0] || "";
    }

    if (nextChart === "scatter") {
      if (!col2 || !numericColumns.includes(col2) || col2 === col1) {
        col2 = numericColumns.find((c) => c !== col1) || numericColumns[0] || "";
      }
    } else if (nextChart === "grouped_box") {
      const catPool = categoricalColumns.length ? categoricalColumns : allCols;
      if (!col2 || !catPool.includes(col2) || col2 === col1) {
        col2 = catPool.find((c) => c !== col1) || catPool[0] || "";
      }
    }

    return { col1, col2 };
  };

  const loadVisualization = async (
    nextChart = chartType,
    nextCol1 = chartCol1,
    nextCol2 = chartCol2
  ) => {
    if (!analysis || !sourceFile) return;
    setVizError(null);
    setVizLoading(true);
    try {
      const res = await fetchVisualization({
        filename: analysis.filename,
        file: sourceFile,
        chartType: nextChart,
        column: nextCol1,
        secondColumn: nextCol2,
      });
      setVizData(res);
    } catch (err) {
      setVizError(err instanceof Error ? err.message : "Gagal memuat visualisasi.");
    } finally {
      setVizLoading(false);
    }
  };

  // Auto-muat visualisasi saat tab visualisasi dibuka
  useEffect(() => {
    if (activeTab === "visualisasi" && sourceFile && chartCol1 && !vizData && !vizLoading) {
      void loadVisualization();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, sourceFile, chartCol1]);

  const handleLoadExtraMatrices = async () => {
    if (!analysis || !sourceFile) return;
    setExtraMatrixLoading(true);
    try {
      const [covRes, assocRes] = await Promise.all([
        fetchVisualization({ filename: analysis.filename, file: sourceFile, chartType: "covariance" }),
        fetchVisualization({ filename: analysis.filename, file: sourceFile, chartType: "categorical_assoc" }),
      ]);
      if (covRes.matrix) setCovMatrix(covRes.matrix);
      if (assocRes.matrix) setCatAssocMatrix(assocRes.matrix);
    } catch {
      // Abaikan jika gagal memuat salah satu
    } finally {
      setExtraMatrixLoading(false);
    }
  };

  const handleRunInferential = async () => {
    if (!analysis || !sourceFile) return;
    setInfError(null);
    setInfLoading(true);
    try {
      const meta = INFERENTIAL_TESTS.find((t) => t.id === infTest);
      const res = await runInferentialTest({
        filename: analysis.filename,
        file: sourceFile,
        test: infTest,
        column: infCol1,
        secondColumn: meta?.mode === "pair_num" || meta?.mode === "pair_cat" ? infCol2 : undefined,
        groupColumn: meta?.mode === "group" ? infGroupCol : undefined,
      });
      setInfResult(res);
    } catch (err) {
      setInfError(err instanceof Error ? err.message : "Uji inferensial gagal dijalankan.");
    } finally {
      setInfLoading(false);
    }
  };

  const filteredStats = useMemo(() => {
    if (!analysis) return [];
    const q = statSearch.trim().toLowerCase();
    return q
      ? analysis.statistics.filter((s) => s.column.toLowerCase().includes(q))
      : analysis.statistics;
  }, [analysis, statSearch]);

  const statColumns = useMemo<DataColumn<ColumnStat>[]>(() => {
    const base: DataColumn<ColumnStat>[] = [
      {
        id: "column",
        accessorKey: "column",
        header: "Kolom",
        cell: (row) => <span className="font-mono text-xs font-medium">{row.column}</span>,
      },
      { id: "dtype", accessorKey: "dtype", header: "Tipe" },
      {
        id: "unique_count",
        accessorKey: "unique_count",
        header: "Unik",
        numeric: true,
        cell: (row) => formatInt(row.unique_count),
      },
      {
        id: "missing_percentage",
        accessorKey: "missing_percentage",
        header: "Kosong",
        numeric: true,
        cell: (row) => formatPercent(row.missing_percentage),
      },
      {
        id: "mean",
        accessorKey: "mean",
        header: "Mean / Modus",
        numeric: true,
        cell: (row) =>
          row.mean !== undefined && row.mean !== null
            ? formatNumber(row.mean)
            : row.top_values?.[0]?.value ?? "—",
      },
      {
        id: "median",
        accessorKey: "median",
        header: "Median",
        numeric: true,
        cell: (row) => formatNumber(row.median),
      },
      {
        id: "min",
        accessorKey: "min",
        header: "Min",
        numeric: true,
        cell: (row) => formatNumber(row.min),
      },
      {
        id: "max",
        accessorKey: "max",
        header: "Max",
        numeric: true,
        cell: (row) => formatNumber(row.max),
      },
    ];

    if (showAdvancedStats) {
      base.push(
        {
          id: "std",
          accessorKey: "std",
          header: "Std",
          numeric: true,
          cell: (row) => formatNumber(row.std),
        },
        {
          id: "q1",
          accessorKey: "q1",
          header: "Q1",
          numeric: true,
          cell: (row) => formatNumber(row.q1),
        },
        {
          id: "q3",
          accessorKey: "q3",
          header: "Q3",
          numeric: true,
          cell: (row) => formatNumber(row.q3),
        },
        {
          id: "skewness",
          accessorKey: "skewness",
          header: "Skewness",
          numeric: true,
          cell: (row) => formatNumber(row.skewness, 3),
        }
      );
    }
    return base;
  }, [showAdvancedStats]);

  const missingColumns = useMemo<DataColumn<MissingStat>[]>(
    () => [
      {
        id: "column",
        accessorKey: "column",
        header: "Kolom",
        cell: (row) => <span className="font-mono text-xs font-medium">{row.column}</span>,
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
        cell: (row) => <span className="font-mono text-xs font-medium">{row.column}</span>,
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
          <span className={row.outlier_percentage > 5 ? "text-warning font-semibold" : ""}>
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

  const topCorrelations = useMemo(() => {
    if (!analysis) return [];
    const { columns, values } = analysis.correlations;
    const pairs: { a: string; b: string; r: number }[] = [];
    for (let i = 0; i < columns.length; i++) {
      for (let j = i + 1; j < columns.length; j++) {
        const val = values[i]?.[j];
        if (val !== null && val !== undefined && Number.isFinite(val)) {
          pairs.push({ a: columns[i], b: columns[j], r: val });
        }
      }
    }
    return pairs.sort((x, y) => Math.abs(y.r) - Math.abs(x.r)).slice(0, 5);
  }, [analysis]);

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Data"
          title="Analisis Data"
          lead="Diagnosis 4 pilar, statistik deskriptif, visualisasi data, distribusi, nilai kosong, outlier, duplikat, korelasi, uji inferensial, dan fingerprint."
        />
        <EmptyState
          icon={<BarChart2 size={28} />}
          title="Belum ada dataset"
          description="Unggah dataset CSV di halaman Overview untuk membuka analisis dan visualisasi data."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  const distList = analysis.distributions;
  const activeDist =
    distList.find((d) => d.column === selectedDistCol) ?? distList[0] ?? null;
  const distTotal = activeDist
    ? activeDist.bins.reduce((sum, b) => sum + b.count, 0)
    : 0;

  const sortedMissing = [...analysis.missing_values].sort(
    (a, b) => b.missing_percentage - a.missing_percentage
  );
  const affectedMissing = sortedMissing.filter((m) => m.missing_count > 0);
  const zeroCols = [...analysis.missing_values]
    .filter((m) => m.zero_count > 0)
    .sort((a, b) => b.zero_percentage - a.zero_percentage)
    .slice(0, 10);

  const duplicateRowCols: DataColumn<Record<string, unknown>>[] =
    analysis.column_names.map((col) => ({
      id: col,
      accessorKey: col,
      header: col,
      cell: (row) => {
        const val = row[col];
        return val === null || val === undefined || val === "" ? (
          <span className="text-muted bg-subtle px-1.5 py-0.5 rounded">—</span>
        ) : (
          <span className="text-xs">{String(val)}</span>
        );
      },
    }));

  const currentTestMeta = INFERENTIAL_TESTS.find((t) => t.id === infTest);
  const signature = analysis.fingerprint.representation.column_signature ?? [];
  const fpChars = Object.entries(
    analysis.fingerprint.representation.characteristics ?? {}
  ).filter(([, v]) => typeof v !== "object" || v === null);
  const fpCats = Object.entries(
    analysis.fingerprint.representation.categories ?? {}
  ).filter(([, v]) => typeof v !== "object" || v === null);

  const tabItems = [
    {
      value: "diagnosis",
      label: `Ringkasan masalah (${analysis.quality.length})`,
      content: (
        <div className="space-y-4">
          <p className="text-sm text-fg-2">
            Setiap temuan dijelaskan lewat 4 pilar: masalah, besarnya dampak, konsekuensi, dan opsi penanganan.
          </p>
          {analysis.quality.length === 0 ? (
            <Card padding="md" tone="good">
              <p className="text-sm text-fg">
                Semua pemeriksaan otomatis (duplikat, nilai kosong, outlier, identifier, kolom konstan) lolos.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {analysis.quality.map((item, idx) => (
                <Card
                  key={idx}
                  padding="lg"
                  tone={item.severity === "critical" ? "critical" : item.severity === "warning" ? "warning" : "default"}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-muted">
                        {item.category.replaceAll("_", " ")}
                      </span>
                      <h3 className="text-sm font-semibold text-fg">{item.title}</h3>
                    </div>
                    <StatusBadge
                      kind={item.severity === "critical" ? "critical" : item.severity === "warning" ? "warning" : "info"}
                      label={item.severity === "critical" ? "Kritis" : item.severity === "warning" ? "Peringatan" : "Info"}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">1 · Masalah</p>
                      <p className="text-fg-2 leading-relaxed">{item.problem}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">2 · Besar Masalah</p>
                      <p className="text-fg-2 leading-relaxed">{item.magnitude || "—"}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">3 · Dampak</p>
                      <p className="text-fg-2 leading-relaxed">{item.impact}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">4 · Opsi Penanganan</p>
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
                          onClick={() => {
                            setStatSearch(col);
                            navigate("/analisis/statistik");
                          }}
                          className="px-2 py-0.5 bg-subtle border border-line font-mono text-[11px] hover:border-line-strong hover:text-fg transition-colors cursor-pointer"
                          style={{ borderRadius: "var(--radius-sm)" }}
                        >
                          {col}
                        </button>
                      ))}
                    </div>
                  )}

                  {sourceFile && item.category === "missing_values" && analysis.profile.missing_values > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-xs">
                      <span className="text-muted">
                        Perbaikan cepat: isi {formatInt(analysis.profile.missing_values)} sel kosong tanpa mengurangi baris.
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isCleaning && cleaningStrategy === "impute"}
                        disabled={isCleaning}
                        onClick={() => void runQuickClean("impute")}
                      >
                        {cleanPhase === "analyzing" && cleaningStrategy === "impute"
                          ? "Menganalisis ulang…"
                          : "Isi nilai kosong otomatis"}
                      </Button>
                    </div>
                  )}

                  {sourceFile && item.category === "duplicates" && analysis.profile.duplicate_rows > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-xs">
                      <span className="text-muted">
                        Perbaikan cepat: hapus {formatInt(analysis.profile.duplicate_rows)} baris ganda.
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<CopyX size={12} />}
                        loading={isCleaning && cleaningStrategy === "drop_duplicates"}
                        disabled={isCleaning}
                        onClick={() => void runQuickClean("drop_duplicates")}
                      >
                        {cleanPhase === "analyzing" && cleaningStrategy === "drop_duplicates"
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
      ),
    },
    {
      value: "visualisasi",
      label: "Visualisasi Data",
      content: (
        <div className="space-y-5">
          <p className="text-sm text-fg-2">
            Eksplorasi bentuk sebaran, sebaran kuartil, normalitas, dan hubungan antar variabel secara visual.
          </p>

          {!sourceFile ? (
            <Card padding="md" className="space-y-4">
              <p className="text-xs text-fg-2">
                Mode pratinjau menampilkan visualisasi distribusi dasar. Unggah file CSV asli di Overview untuk seluruh grafik lanjutan (Box Plot, KDE, ECDF, Q-Q Plot, Scatter, Covariance).
              </p>
              {activeDist && (
                <MonochromeBarChart
                  data={activeDist.bins.map((b) => ({ label: b.label, value: b.count }))}
                  valueLabel="Frekuensi"
                  height={280}
                />
              )}
            </Card>
          ) : (
            <>
              <Card padding="md" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_auto] gap-3 items-end">
                <Select
                  label="Jenis grafik"
                  value={chartType}
                  onChange={(e) => {
                    const next = e.target.value;
                    const resolved = resolveColumnsForChart(next, chartCol1, chartCol2);
                    setChartType(next);
                    if (resolved.col1 !== chartCol1) setChartCol1(resolved.col1);
                    if (resolved.col2 !== chartCol2) setChartCol2(resolved.col2);
                    void loadVisualization(next, resolved.col1, resolved.col2);
                  }}
                  options={CHART_OPTIONS}
                />

                {chartType !== "covariance" && chartType !== "categorical_assoc" && (
                  <Select
                    label={chartType === "scatter" ? "Kolom X (Numerik)" : chartType === "grouped_box" ? "Nilai (Numerik)" : "Kolom"}
                    value={chartCol1}
                    onChange={(e) => {
                      const next = e.target.value;
                      setChartCol1(next);
                      void loadVisualization(chartType, next, chartCol2);
                    }}
                    options={(chartType === "bar" ? analysis.column_names : numericColumns.length ? numericColumns : analysis.column_names).map((c) => ({
                      value: c,
                      label: c,
                    }))}
                  />
                )}

                {(chartType === "scatter" || chartType === "grouped_box") && (
                  <Select
                    label={chartType === "scatter" ? "Kolom Y (Numerik)" : "Kelompok (Kategori)"}
                    value={chartCol2}
                    onChange={(e) => {
                      const next = e.target.value;
                      setChartCol2(next);
                      void loadVisualization(chartType, chartCol1, next);
                    }}
                    options={(chartType === "scatter"
                      ? numericColumns
                      : categoricalColumns.length
                        ? categoricalColumns
                        : analysis.column_names
                    ).map((c) => ({ value: c, label: c }))}
                  />
                )}

                <Button
                  variant="primary"
                  size="md"
                  icon={<Play size={13} />}
                  loading={vizLoading}
                  onClick={() => void loadVisualization()}
                >
                  Render
                </Button>
              </Card>

              {vizError && <ErrorState title="Visualisasi tidak dapat dirender" reason={vizError} />}

              {vizData && (
                <Card padding="lg" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-fg">
                        {CHART_OPTIONS.find((o) => o.value === vizData.chart_type)?.label}
                        {vizData.column ? ` — ${vizData.column}` : ""}
                        {vizData.x_column && vizData.y_column ? ` — ${vizData.x_column} vs ${vizData.y_column}` : ""}
                        {vizData.group_column ? ` (per ${vizData.group_column})` : ""}
                      </h3>
                      {vizData.summary && (
                        <p className="text-xs text-muted tabular-nums mt-0.5">
                          n = {formatInt(vizData.summary.count)} · Mean {formatNumber(vizData.summary.mean)} · Median {formatNumber(vizData.summary.median)} · Std {formatNumber(vizData.summary.std)}
                        </p>
                      )}
                      {vizData.fit && (
                        <p className="text-xs text-muted tabular-nums mt-0.5">
                          R = {formatNumber(vizData.fit.r, 4)}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Download size={13} />}
                      onClick={() => void downloadVisualizationCsv(vizData, analysis.filename)}
                    >
                      Unduh Data CSV
                    </Button>
                  </div>

                  {(vizData.chart_type === "histogram" || vizData.chart_type === "bar") && vizData.bins && (
                    <MonochromeBarChart
                      data={vizData.bins.map((b) => ({ label: b.label, value: b.count }))}
                      valueLabel="Frekuensi"
                      height={300}
                      exportName={`${vizData.chart_type}_${vizData.column ?? "data"}`}
                      exportTitle={`${vizData.chart_type === "histogram" ? "Histogram" : "Bar Chart"} — ${vizData.column ?? ""}`}
                    />
                  )}

                  {vizData.chart_type === "box" && vizData.box && (
                    <MonochromeBoxPlotChart
                      boxes={[vizData.box]}
                      exportName={`boxplot_${vizData.column ?? "data"}`}
                      exportTitle={`Box Plot — ${vizData.column ?? ""}`}
                    />
                  )}

                  {vizData.chart_type === "grouped_box" && vizData.boxes && (
                    <MonochromeBoxPlotChart
                      boxes={vizData.boxes}
                      exportName={`grouped_boxplot_${vizData.column ?? "data"}`}
                      exportTitle={`Grouped Box Plot — ${vizData.column ?? ""} per ${vizData.group_column ?? ""}`}
                    />
                  )}

                  {vizData.chart_type === "density" && vizData.points && (
                    <MonochromeDensityChart
                      points={vizData.points}
                      xLabel={vizData.column}
                      height={300}
                      exportName={`density_${vizData.column ?? "data"}`}
                      exportTitle={`Density / KDE — ${vizData.column ?? ""}`}
                    />
                  )}

                  {vizData.chart_type === "ecdf" && vizData.points && (
                    <MonochromeLineChart
                      data={vizData.points.map((p) => ({ label: formatNumber(p.x, 2), value: p.y }))}
                      valueLabel="Proporsi Kumulatif"
                      height={300}
                      exportName={`ecdf_${vizData.column ?? "data"}`}
                      exportTitle={`ECDF — ${vizData.column ?? ""}`}
                    />
                  )}

                  {vizData.chart_type === "qq" && vizData.points && (
                    <MonochromeScatterChart
                      points={vizData.points}
                      xLabel="Kuantil Teoretis (Normal)"
                      yLabel={`Kuantil Sampel (${vizData.column})`}
                      referenceFit={vizData.fit}
                      height={300}
                      exportName={`qq_plot_${vizData.column ?? "data"}`}
                      exportTitle={`Normal Q-Q Plot — ${vizData.column ?? ""}`}
                    />
                  )}

                  {vizData.chart_type === "scatter" && vizData.points && (
                    <MonochromeScatterChart
                      points={vizData.points}
                      xLabel={vizData.x_column}
                      yLabel={vizData.y_column}
                      height={300}
                      exportName={`scatter_${vizData.x_column ?? "x"}_${vizData.y_column ?? "y"}`}
                      exportTitle={`Scatter Plot — ${vizData.x_column ?? ""} vs ${vizData.y_column ?? ""}`}
                    />
                  )}

                  {(vizData.chart_type === "covariance" || vizData.chart_type === "categorical_assoc") &&
                    vizData.matrix && (
                      <CorrelationHeatmap
                        columns={vizData.matrix.columns}
                        values={vizData.matrix.values}
                        legendText={
                          vizData.chart_type === "covariance"
                            ? "Matriks Kovarians sampel antar kolom numerik"
                            : "Asosiasi kategori Cramér's V (0 = bebas, 1 = terkait kuat)"
                        }
                        directionHint={vizData.chart_type === "categorical_assoc" ? "0–1 tanpa arah" : undefined}
                        exportName={vizData.chart_type}
                        exportTitle={
                          vizData.chart_type === "covariance"
                            ? "Matriks Kovarians"
                            : "Asosiasi Kategori (Cramér's V)"
                        }
                      />
                    )}
                </Card>
              )}
            </>
          )}
        </div>
      ),
    },
    {
      value: "statistik",
      label: "Statistik",
      content: (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="w-full sm:w-72">
              <Input
                value={statSearch}
                onChange={(e) => setStatSearch(e.target.value)}
                placeholder="Cari kolom statistik…"
                aria-label="Cari kolom statistik"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-fg-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showAdvancedStats}
                onChange={(e) => setShowAdvancedStats(e.target.checked)}
                className="accent-line-strong"
              />
              Tampilkan Std, Q1, Q3, <Term id="skewness">Skewness</Term>
            </label>
          </div>
          <DataTable data={filteredStats} columns={statColumns} maxHeight={460} />
        </div>
      ),
    },
    {
      value: "distribusi",
      label: "Sebaran nilai",
      content: distList.length === 0 ? (
        <EmptyState
          icon={<BarChart2 size={24} strokeWidth={1.5} />}
          title="Belum ada sebaran nilai yang bisa ditampilkan"
          description="Semua kolom pada dataset ini kosong atau tidak memiliki nilai valid untuk dihitung sebarannya."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
          <Card padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-fg font-mono">{activeDist?.column ?? "—"}</h3>
                <p className="text-xs text-muted">
                  {activeDist?.kind === "numeric" ? "Numerik (10 rentang)" : "Kategori (teratas)"} ·{" "}
                  {formatInt(distTotal)} nilai · {formatInt(activeDist?.missing ?? 0)} kosong
                </p>
              </div>
              {distList.length > 0 && (
                <div className="w-56">
                  <Select
                    aria-label="Pilih kolom sebaran nilai"
                    value={activeDist?.column ?? ""}
                    onChange={(e) => setSelectedDistCol(e.target.value)}
                    options={distList.map((d) => ({ value: d.column, label: d.column }))}
                  />
                </div>
              )}
            </div>

            {activeDist ? (
              <>
                {(() => {
                  const colStat = analysis.statistics.find((s) => s.column === activeDist.column);
                  const topBin = [...activeDist.bins].sort((a, b) => b.count - a.count)[0];
                  return (
                    <div
                      className="p-3 bg-subtle border border-line text-[13px] text-fg-2 leading-relaxed"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <strong className="text-fg">Ringkasan ({activeDist.column}):</strong>{" "}
                      {activeDist.kind === "numeric" && colStat?.mean !== undefined && colStat.mean !== null ? (
                        <>
                          Sebagian besar nilai berada di rentang <strong className="text-fg">{topBin?.label ?? "—"}</strong>{" "}
                          ({formatInt(topBin?.count ?? 0)} data). Rata-rata{" "}
                          <strong className="text-fg tabular-nums">{formatNumber(colStat.mean)}</strong> dan median{" "}
                          <strong className="text-fg tabular-nums">{formatNumber(colStat.median)}</strong>.
                          {colStat.skewness !== undefined && colStat.skewness !== null && Math.abs(colStat.skewness) >= 0.75
                            ? colStat.skewness > 0
                              ? " Sebaran miring ke kanan."
                              : " Sebaran miring ke kiri."
                            : " Sebaran cukup seimbang."}
                        </>
                      ) : (
                        <>
                          Kategori terbanyak adalah <strong className="text-fg">{topBin?.label ?? "—"}</strong>{" "}
                          ({formatInt(topBin?.count ?? 0)} data,{" "}
                          {distTotal ? formatPercent(((topBin?.count ?? 0) / distTotal) * 100) : "0%"}).
                        </>
                      )}
                    </div>
                  );
                })()}

                <MonochromeBarChart
                  data={activeDist.bins.map((b) => ({ label: b.label, value: b.count }))}
                  valueLabel="Frekuensi"
                  height={260}
                  exportName={`distribusi_${activeDist.column}`}
                  exportTitle={`Sebaran Nilai — ${activeDist.column}`}
                />

                <Disclosure expandLabel="Lihat rincian proporsi per rentang" collapseLabel="Sembunyikan rincian" storageKey="analysis-dist">
                  <div className="space-y-2 border-t border-line pt-3">
                    {activeDist.bins.map((bin) => (
                      <div key={bin.label} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-fg truncate max-w-[65%]">{bin.label}</span>
                          <span className="tabular-nums text-muted">
                            {formatInt(bin.count)} ({distTotal ? formatPercent((bin.count / distTotal) * 100) : "0%"})
                          </span>
                        </div>
                        <ScoreBar
                          value={distTotal ? (bin.count / distTotal) * 100 : 0}
                          showValue={false}
                        />
                      </div>
                    ))}
                  </div>
                </Disclosure>
              </>
            ) : (
              <p className="text-sm text-muted">Tidak ada sebaran nilai yang bisa dihitung.</p>
            )}
          </Card>

          <Card padding="md" className="space-y-3 max-h-[600px] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg">Semua kolom</h3>
              <span className="text-xs text-muted">{formatInt(distList.length)} kolom</span>
            </div>
            <div className="divide-y divide-line">
              {distList.map((item) => {
                const isSelected = item.column === activeDist?.column;
                const topBin = [...item.bins].sort((a, b) => b.count - a.count)[0];
                return (
                  <button
                    key={item.column}
                    type="button"
                    onClick={() => setSelectedDistCol(item.column)}
                    className={[
                      "w-full text-left py-2.5 px-2 transition-colors flex items-center justify-between gap-2 cursor-pointer",
                      isSelected ? "bg-subtle font-semibold" : "hover:bg-subtle/60",
                    ].join(" ")}
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-fg truncate">{item.column}</p>
                      <p className="text-[11px] text-muted">
                        {item.kind === "numeric" ? "10 bin" : `${item.bins.length} kategori`}
                        {topBin ? ` · puncak: ${topBin.label}` : ""}
                      </p>
                    </div>
                    <span className="text-[11px] text-muted tabular-nums shrink-0">
                      {item.missing > 0 ? `${formatInt(item.missing)} kosong` : "lengkap"}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      ),
    },
    {
      value: "kosong",
      label: "Nilai kosong",
      content: (
        <div className="space-y-6">
          {sourceFile && (
            <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[13px] font-semibold text-fg">
                  Pembersihan cepat nilai kosong ({formatInt(analysis.profile.missing_values)} sel kosong terdeteksi)
                </p>
                <p className="text-xs text-muted">
                  Data asli kamu tetap aman; hasil pembersihan langsung dianalisis ulang.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  loading={isCleaning && cleaningStrategy === "impute"}
                  disabled={isCleaning}
                  onClick={() => void runQuickClean("impute")}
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
                  onClick={() => setConfirmDropRows(true)}
                >
                  {cleanPhase === "analyzing" && cleaningStrategy === "drop_rows"
                    ? "Menganalisis ulang…"
                    : "Hapus baris yang ada nilai kosongnya"}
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
                <span className="text-xs text-muted">{affectedMissing.length} kolom terdampak · ambang 5% & 20%</span>
              </div>
              {affectedMissing.length > 0 ? (
                <MonochromeBarChart
                  data={affectedMissing
                    .slice(0, 10)
                    .map((m) => ({ label: m.column, value: m.missing_percentage }))}
                  valueLabel="% Kosong"
                  height={Math.max(220, Math.min(10, affectedMissing.length) * 30)}
                  horizontal
                  thresholds={[5, 20]}
                  exportName="nilai_kosong_per_kolom"
                  exportTitle="Persentase Nilai Kosong per Kolom"
                />
              ) : (
                <p className="text-[13px] text-muted py-4">Tidak ada nilai kosong pada kolom yang dianalisis.</p>
              )}
            </Card>

            <Card padding="lg" className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-fg">Nilai nol (0)</h3>
                <span className="text-xs text-muted">Perlu dicek apakah 0 berarti data atau kosong</span>
              </div>
              {zeroCols.length > 0 ? (
                <MonochromeBarChart
                  data={zeroCols.map((m) => ({ label: m.column, value: m.zero_percentage }))}
                  valueLabel="% Nilai Nol"
                  height={Math.max(200, zeroCols.length * 28)}
                  horizontal
                />
              ) : (
                <p className="text-xs text-muted py-4">Tidak ada kolom dengan nilai nol yang menonjol.</p>
              )}
            </Card>
          </div>

          <Disclosure expandLabel="Lihat tabel lengkap nilai kosong & nol" collapseLabel="Tutup tabel">
            <DataTable data={sortedMissing} columns={missingColumns} maxHeight={380} />
          </Disclosure>
        </div>
      ),
    },
    {
      value: "outlier",
      label: "Outlier",
      content: analysis.outliers.length === 0 ? (
        <EmptyState
          icon={<BarChart2 size={24} strokeWidth={1.5} />}
          title="Tidak ada kolom angka untuk pemeriksaan outlier"
          description="Deteksi outlier (1,5×IQR) hanya berlaku pada kolom angka. Dataset kamu tidak memiliki kolom numerik yang dapat dihitung."
        />
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-fg-2">
            <Term id="outlier">Outlier</Term> dideteksi memakai rentang antarkuartil (1,5×IQR). Periksa konteks domain sebelum menghapus nilai ekstrem.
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
          <DataTable data={analysis.outliers} columns={outlierColumns} maxHeight={420} />
        </div>
      ),
    },
    {
      value: "duplikat",
      label: "Duplikat",
      content: (
        <div className="space-y-4">
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-fg">
              Ditemukan{" "}
              <strong className="tabular-nums">{formatInt(analysis.duplicates.duplicate_count)}</strong>{" "}
              baris <Term id="duplikat">duplikat</Term> (
              <span className="tabular-nums">{formatPercent(analysis.duplicates.duplicate_percentage)}</span>{" "}
              dari {formatInt(analysis.profile.rows)} baris).
            </p>
            {sourceFile && (
              <Button
                variant="primary"
                size="sm"
                icon={<CopyX size={13} />}
                loading={isCleaning && cleaningStrategy === "drop_duplicates"}
                disabled={isCleaning}
                onClick={() => void runQuickClean("drop_duplicates")}
              >
                {cleanPhase === "analyzing" && cleaningStrategy === "drop_duplicates"
                  ? "Menganalisis ulang…"
                  : "Hapus Duplikat & Analisis Ulang"}
              </Button>
            )}
          </Card>
          {analysis.duplicates_detail.rows.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-muted">Contoh baris duplikat (maks. 6 baris)</p>
              <DataTable
                data={analysis.duplicates_detail.rows as Record<string, unknown>[]}
                columns={duplicateRowCols}
                maxHeight={340}
              />
            </div>
          ) : (
            <Card padding="md">
              <p className="text-xs text-muted">Tidak ada baris duplikat identik pada seluruh kolom.</p>
            </Card>
          )}
        </div>
      ),
    },
    {
      value: "korelasi",
      label: "Hubungan antar kolom",
      content: analysis.correlations.columns.length < 2 ? (
        <EmptyState
          icon={<BarChart2 size={24} strokeWidth={1.5} />}
          title="Belum cukup kolom angka untuk matriks korelasi"
          description="Korelasi Pearson membutuhkan minimal 2 kolom angka. Dataset ini saat ini memiliki kurang dari 2 kolom numerik yang dapat dibandingkan."
        />
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-fg-2">
            <Term id="korelasi">Korelasi</Term> Pearson mengukur kekuatan hubungan linear antar kolom angka (−1 hingga +1).
          </p>

          {topCorrelations.length > 0 && (
            <Card padding="md" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-medium uppercase tracking-[0.04em] text-muted">
                  5 pasangan paling berhubungan
                </h3>
                <span className="text-xs text-muted">Klik sel di matriks bawah untuk penjelasan awam</span>
              </div>
              <ul className="divide-y divide-line text-[13px]">
                {topCorrelations.map((pair) => (
                  <li
                    key={`${pair.a}-${pair.b}`}
                    className="py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-mono text-fg">
                      {pair.a} ↔ {pair.b}
                    </span>
                    <span className="tabular-nums font-medium text-fg-2">
                      r = {formatNumber(pair.r, 3)} ({pair.r >= 0 ? "searah" : "berlawanan"})
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <CorrelationHeatmap
            columns={analysis.correlations.columns}
            values={analysis.correlations.values}
          />

          {sourceFile && (
            <div className="space-y-4 pt-2 border-t border-line">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-fg">Kovarians & Asosiasi Kategori (Cramér's V)</h3>
                  <p className="text-xs text-muted">Hitung matriks hubungan tambahan seperti di aplikasi desktop.</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={extraMatrixLoading}
                  onClick={handleLoadExtraMatrices}
                >
                  Hitung Kovarians & Cramér's V
                </Button>
              </div>

              {covMatrix && (
                <Card padding="md" className="space-y-3">
                  <h4 className="text-xs font-semibold text-fg">Matriks Kovarians</h4>
                  <CorrelationHeatmap
                    columns={covMatrix.columns}
                    values={covMatrix.values}
                    legendText="Kovarians sampel antar kolom numerik"
                  />
                </Card>
              )}

              {catAssocMatrix && (
                <Card padding="md" className="space-y-3">
                  <h4 className="text-xs font-semibold text-fg">Asosiasi Kategori (Cramér's V)</h4>
                  <CorrelationHeatmap
                    columns={catAssocMatrix.columns}
                    values={catAssocMatrix.values}
                    legendText="Cramér's V (0 = tidak terkait, 1 = terkait kuat)"
                    directionHint="0–1"
                  />
                </Card>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      value: "inferensial",
      label: "Uji Inferensial",
      content: (
        <div className="space-y-5">
          <p className="text-sm text-fg-2">
            Jalankan 16 uji hipotesis statistik (normalitas, uji beda 2 kelompok, ANOVA/Kruskal, varians, berpasangan, Chi-square/Fisher, korelasi) beserta audit asumsi.
          </p>

          {!sourceFile ? (
            <Card padding="md">
              <p className="text-xs text-fg-2">
                Unggah file CSV asli di Overview untuk menjalankan uji statistik inferensial pada dataset.
              </p>
            </Card>
          ) : (
            <Card padding="md" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] gap-3 items-end">
              <Select
                label="Pilih uji statistik"
                value={infTest}
                onChange={(e) => setInfTest(e.target.value)}
                options={INFERENTIAL_TESTS.map((t) => ({ value: t.id, label: t.label }))}
              />

              <Select
                label={currentTestMeta?.mode === "pair_cat" ? "Kolom Kategori 1" : "Kolom Utama"}
                value={infCol1}
                onChange={(e) => setInfCol1(e.target.value)}
                options={(currentTestMeta?.mode === "pair_cat"
                  ? categoricalColumns.length ? categoricalColumns : analysis.column_names
                  : numericColumns.length ? numericColumns : analysis.column_names
                ).map((c) => ({ value: c, label: c }))}
              />

              {currentTestMeta?.mode === "group" && (
                <Select
                  label="Kolom Kelompok"
                  value={infGroupCol}
                  onChange={(e) => setInfGroupCol(e.target.value)}
                  options={(categoricalColumns.length ? categoricalColumns : analysis.column_names).map((c) => ({
                    value: c,
                    label: c,
                  }))}
                />
              )}

              {(currentTestMeta?.mode === "pair_num" || currentTestMeta?.mode === "pair_cat") && (
                <Select
                  label={currentTestMeta.mode === "pair_cat" ? "Kolom Kategori 2" : "Kolom Kedua"}
                  value={infCol2}
                  onChange={(e) => setInfCol2(e.target.value)}
                  options={(currentTestMeta.mode === "pair_cat"
                    ? categoricalColumns.length ? categoricalColumns : analysis.column_names
                    : numericColumns.length ? numericColumns : analysis.column_names
                  ).map((c) => ({ value: c, label: c }))}
                />
              )}

              <Button
                variant="primary"
                icon={<Play size={13} />}
                loading={infLoading}
                onClick={handleRunInferential}
              >
                Jalankan Uji
              </Button>
            </Card>
          )}

          {infError && <ErrorState title="Uji inferensial gagal" reason={infError} />}

          {infResult && (
            <Card padding="lg" tone={infResult.status === "ERROR" ? "critical" : "default"} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h3 className="text-base font-semibold text-fg">{infResult.test_name}</h3>
                  <p className="text-xs text-muted">
                    Variabel: {infResult.variables.join(", ") || "—"} · n = {formatInt(infResult.sample_size)}
                  </p>
                </div>
                {infResult.decision && (
                  <StatusBadge
                    kind={infResult.decision === "TOLAK_H0" ? "good" : "info"}
                    label={infResult.decision === "TOLAK_H0" ? "Tolak H0 (p < 0,05)" : "Gagal Menolak H0"}
                  />
                )}
              </div>

              {infResult.status === "ERROR" ? (
                <p className="text-xs text-critical">{infResult.message}</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                    <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                      <p className="text-muted">Statistik Uji</p>
                      <p className="font-semibold text-fg mt-0.5">{formatNumber(infResult.statistic, 4)}</p>
                    </div>
                    <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                      <p className="text-muted">p-value</p>
                      <p className="font-semibold text-fg mt-0.5">
                        {infResult.p_value !== null && infResult.p_value !== undefined
                          ? infResult.p_value < 0.0001
                            ? infResult.p_value.toExponential(2)
                            : formatNumber(infResult.p_value, 4)
                          : "—"}
                      </p>
                    </div>
                    {infResult.effect_size && (
                      <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                        <p className="text-muted">{infResult.effect_size.name}</p>
                        <p className="font-semibold text-fg mt-0.5">{formatNumber(infResult.effect_size.value, 4)}</p>
                      </div>
                    )}
                    {infResult.confidence_interval && (
                      <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                        <p className="text-muted">CI 95%</p>
                        <p className="font-semibold text-fg mt-0.5">
                          [{formatNumber(infResult.confidence_interval[0], 3)}, {formatNumber(infResult.confidence_interval[1], 3)}]
                        </p>
                      </div>
                    )}
                  </div>

                  {infResult.hypotheses && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="border border-line p-3" style={{ borderRadius: "var(--radius-sm)" }}>
                        <p className="text-muted font-medium">Hipotesis Nol (H0)</p>
                        <p className="text-fg mt-0.5">{infResult.hypotheses.null}</p>
                      </div>
                      <div className="border border-line p-3" style={{ borderRadius: "var(--radius-sm)" }}>
                        <p className="text-muted font-medium">Hipotesis Alternatif (H1)</p>
                        <p className="text-fg mt-0.5">{infResult.hypotheses.alternative}</p>
                      </div>
                    </div>
                  )}

                  {infResult.interpretation && (
                    <p className="text-xs text-fg-2 leading-relaxed">{infResult.interpretation}</p>
                  )}

                  {infResult.assumptions.length > 0 && (
                    <div className="border-t border-line pt-3 space-y-2">
                      <p className="text-xs font-semibold text-fg">Audit Asumsi Uji</p>
                      <ul className="space-y-1.5 text-xs">
                        {infResult.assumptions.map((a, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <StatusBadge
                              kind={a.status === "WARNING" ? "warning" : "info"}
                              label={a.name}
                            />
                            <span className="text-fg-2">{a.detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </Card>
          )}
        </div>
      ),
    },
    {
      value: "fingerprint",
      label: "Fingerprint",
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <Card padding="lg" className="space-y-4 text-xs">
            <h3 className="text-sm font-semibold text-fg">Identitas Dataset</h3>
            <div>
              <p className="text-muted">Hash SHA-256</p>
              <p className="font-mono text-fg break-all mt-0.5">{analysis.fingerprint.hash || "—"}</p>
            </div>
            {analysis.fingerprint.representation.target_candidates?.length ? (
              <div>
                <p className="text-muted mb-1">Kandidat kolom target</p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.fingerprint.representation.target_candidates.map((t) => (
                    <span key={t} className="px-2 py-0.5 bg-subtle border border-line font-mono" style={{ borderRadius: "var(--radius-sm)" }}>
                      target: {t}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {analysis.fingerprint.representation.keywords?.length ? (
              <div>
                <p className="text-muted mb-1">Kata kunci topik</p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.fingerprint.representation.keywords.map((kw) => (
                    <span key={kw} className="px-2 py-0.5 bg-subtle border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {fpChars.length > 0 && (
              <div className="border-t border-line pt-3 space-y-1.5">
                <p className="text-muted font-medium">Karakteristik</p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
                  {fpChars.slice(0, 12).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="text-muted">{k.replaceAll("_", " ")}</dt>
                      <dd className="font-medium text-fg">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {fpCats.length > 0 && (
              <div className="border-t border-line pt-3 space-y-1.5">
                <p className="text-muted font-medium">Kategori</p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
                  {fpCats.slice(0, 10).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="text-muted">{k.replaceAll("_", " ")}</dt>
                      <dd className="font-medium text-fg">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </Card>

          <Card padding="lg" className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg">Kolom Bertanda</h3>
              <span className="text-muted">Identifier & kandidat target</span>
            </div>
            {signature.length > 0 ? (
              <ul className="divide-y divide-line">
                {signature.slice(0, 40).map((col) => (
                  <li key={col.name} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-medium text-fg">{col.name}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {col.semantic_type && <StatusBadge kind="info" label={col.semantic_type} />}
                      {col.potential_id && <StatusBadge kind="warning" label="identifier" />}
                      {col.target_candidate && <StatusBadge kind="good" label="target" />}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">Tidak ada kolom bertanda khusus.</p>
            )}
          </Card>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        overline="Data"
        title="Analisis & Visualisasi Data"
        lead={`Diagnosis kualitas 4 pilar, statistik deskriptif, grafik visualisasi, uji inferensial, dan fingerprint untuk ${analysis.filename}.`}
        meta={`${formatInt(analysis.limits.rows_total)} baris · ${formatInt(analysis.limits.columns_analyzed)} dari ${formatInt(analysis.limits.columns_total)} kolom dianalisis`}
      />

      {analysis.limits.truncated && (
        <Card padding="sm" className="text-xs text-fg-2 bg-subtle">
          Dataset memiliki {formatInt(analysis.limits.columns_total)} kolom. DORA menganalisis {formatInt(analysis.limits.columns_analyzed)} kolom pertama dan korelasi memakai maksimal 24 kolom numerik.
        </Card>
      )}

      <Tabs
        items={tabItems}
        value={activeTab}
        onValueChange={(next) => navigate(`/analisis/${next}`)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
        <p className="text-[13px] text-muted">
          Langkah berikutnya setelah meninjau kualitas dan pola data:
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate("/dataset")}>
            Bersihkan di Dataset →
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate("/ml")}>
            Pilih metode di ML Intelligence →
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDropRows}
        onClose={() => setConfirmDropRows(false)}
        onConfirm={() => {
          setConfirmDropRows(false);
          void runQuickClean("drop_rows");
        }}
        dangerous
        title="Hapus baris yang ada nilai kosongnya?"
        description={`Tindakan ini akan menghapus baris yang memiliki nilai kosong (${formatInt(analysis.profile.missing_values)} sel kosong terdeteksi). Data asli kamu tidak berubah.`}
        confirmLabel="Ya, hapus baris kosong"
      />
    </div>
  );
}
