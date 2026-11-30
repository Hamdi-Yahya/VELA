import { useEffect, useMemo, useState } from "react";
import { BarChart2, Download, Play } from "lucide-react";
import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import EmptyState from "../../../components/ui/EmptyState";
import ErrorState from "../../../components/ui/ErrorState";
import { Select } from "../../../components/ui/Input";
import Term from "../../../components/ui/Term";
import {
  CorrelationHeatmap,
  MonochromeBarChart,
  MonochromeBoxPlotChart,
  MonochromeDensityChart,
  MonochromeLineChart,
  MonochromeScatterChart,
} from "../../../components/charts/MonochromeCharts";
import {
  fetchVisualization,
  type VisualizationResponse,
} from "../../../lib/api/analysis";
import { downloadVisualizationCsv } from "../../../lib/exportChart";
import { formatInt, formatNumber } from "../../../lib/format";
import type { DatasetAnalysis } from "../../../lib/types";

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

interface VisualCorrelationPillarProps {
  activeTab: "visualisasi" | "korelasi";
  analysis: DatasetAnalysis;
  sourceFile: File | null;
  numericColumns: string[];
  categoricalColumns: string[];
}

/** Pilar 3 Analisis VELA: Visualisasi Grafik (10 tipe) & Matriks Korelasi/Asosiasi */
export default function VisualCorrelationPillar({
  activeTab,
  analysis,
  sourceFile,
  numericColumns,
  categoricalColumns,
}: VisualCorrelationPillarProps) {
  const [chartType, setChartType] = useState("histogram");
  const [chartCol1, setChartCol1] = useState("");
  const [chartCol2, setChartCol2] = useState("");
  const [vizData, setVizData] = useState<VisualizationResponse | null>(null);
  const [vizLoading, setVizLoading] = useState(false);
  const [vizError, setVizError] = useState<string | null>(null);

  const [covMatrix, setCovMatrix] = useState<{
    columns: string[];
    values: (number | null)[][];
  } | null>(null);
  const [catAssocMatrix, setCatAssocMatrix] = useState<{
    columns: string[];
    values: (number | null)[][];
  } | null>(null);
  const [extraMatrixLoading, setExtraMatrixLoading] = useState(false);

  useEffect(() => {
    if (!chartCol1 || !analysis.column_names.includes(chartCol1)) {
      setChartCol1(numericColumns[0] || analysis.column_names[0] || "");
    }
    if (!chartCol2 || !analysis.column_names.includes(chartCol2)) {
      setChartCol2(
        categoricalColumns[0] ||
          numericColumns[1] ||
          analysis.column_names[1] ||
          ""
      );
    }
  }, [analysis.column_names, numericColumns, categoricalColumns, chartCol1, chartCol2]);

  useEffect(() => {
    setVizData(null);
    setVizError(null);
    setCovMatrix(null);
    setCatAssocMatrix(null);
  }, [
    analysis.filename,
    analysis.profile.rows,
    analysis.profile.missing_values,
    analysis.profile.duplicate_rows,
  ]);

  const resolveColumnsForChart = (
    nextChart: string,
    curCol1: string,
    curCol2: string
  ) => {
    const allCols = analysis.column_names;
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
    if (!sourceFile) return;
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
      setVizError(
        err instanceof Error ? err.message : "Gagal memuat visualisasi."
      );
    } finally {
      setVizLoading(false);
    }
  };

  useEffect(() => {
    if (
      activeTab === "visualisasi" &&
      sourceFile &&
      chartCol1 &&
      !vizData &&
      !vizLoading
    ) {
      void loadVisualization();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, sourceFile, chartCol1]);

  const handleLoadExtraMatrices = async () => {
    if (!sourceFile) return;
    setExtraMatrixLoading(true);
    try {
      const [covRes, assocRes] = await Promise.all([
        fetchVisualization({
          filename: analysis.filename,
          file: sourceFile,
          chartType: "covariance",
        }),
        fetchVisualization({
          filename: analysis.filename,
          file: sourceFile,
          chartType: "categorical_assoc",
        }),
      ]);
      if (covRes.matrix) setCovMatrix(covRes.matrix);
      if (assocRes.matrix) setCatAssocMatrix(assocRes.matrix);
    } catch {
      // Abaikan jika gagal memuat salah satu
    } finally {
      setExtraMatrixLoading(false);
    }
  };

  const topCorrelations = useMemo(() => {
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
  }, [analysis.correlations]);

  if (activeTab === "visualisasi") {
    const fallbackDist = analysis.distributions[0] ?? null;

    return (
      <div className="space-y-5 vela-panel-enter">
        <p className="text-sm text-fg-2">
          Eksplorasi bentuk sebaran, kuartil, normalitas, dan hubungan antar
          variabel secara visual.
        </p>

        {!sourceFile ? (
          <Card padding="md" className="space-y-4">
            <p className="text-xs text-fg-2">
              Mode pratinjau menampilkan visualisasi distribusi dasar. Unggah
              file CSV asli di Overview untuk seluruh 10 jenis grafik interaktif
              (Box Plot, KDE, ECDF, Q-Q Plot, Scatter, Covariance).
            </p>
            {fallbackDist && (
              <MonochromeBarChart
                data={fallbackDist.bins.map((b) => ({
                  label: b.label,
                  value: b.count,
                }))}
                valueLabel="Frekuensi"
                height={280}
              />
            )}
          </Card>
        ) : (
          <>
            <Card
              padding="md"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_auto] gap-3 items-end"
            >
              <Select
                label="Jenis grafik"
                value={chartType}
                onChange={(e) => {
                  const next = e.target.value;
                  const resolved = resolveColumnsForChart(
                    next,
                    chartCol1,
                    chartCol2
                  );
                  setChartType(next);
                  if (resolved.col1 !== chartCol1) setChartCol1(resolved.col1);
                  if (resolved.col2 !== chartCol2) setChartCol2(resolved.col2);
                  void loadVisualization(next, resolved.col1, resolved.col2);
                }}
                options={CHART_OPTIONS}
              />

              {chartType !== "covariance" &&
                chartType !== "categorical_assoc" && (
                  <Select
                    label={
                      chartType === "scatter"
                        ? "Kolom X (Numerik)"
                        : chartType === "grouped_box"
                          ? "Nilai (Numerik)"
                          : "Kolom"
                    }
                    value={chartCol1}
                    onChange={(e) => {
                      const next = e.target.value;
                      setChartCol1(next);
                      void loadVisualization(chartType, next, chartCol2);
                    }}
                    options={(chartType === "bar"
                      ? analysis.column_names
                      : numericColumns.length
                        ? numericColumns
                        : analysis.column_names
                    ).map((c) => ({
                      value: c,
                      label: c,
                    }))}
                  />
                )}

              {(chartType === "scatter" || chartType === "grouped_box") && (
                <Select
                  label={
                    chartType === "scatter"
                      ? "Kolom Y (Numerik)"
                      : "Kelompok (Kategori)"
                  }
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

            {vizError && (
              <ErrorState
                title="Visualisasi tidak dapat dirender"
                reason={vizError}
              />
            )}

            {vizData && (
              <Card padding="lg" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-fg">
                      {
                        CHART_OPTIONS.find(
                          (o) => o.value === vizData.chart_type
                        )?.label
                      }
                      {vizData.column ? ` — ${vizData.column}` : ""}
                      {vizData.x_column && vizData.y_column
                        ? ` — ${vizData.x_column} vs ${vizData.y_column}`
                        : ""}
                      {vizData.group_column
                        ? ` (per ${vizData.group_column})`
                        : ""}
                    </h3>
                    {vizData.summary && (
                      <p className="text-xs text-muted tabular-nums mt-0.5">
                        n = {formatInt(vizData.summary.count)} · Mean{" "}
                        {formatNumber(vizData.summary.mean)} · Median{" "}
                        {formatNumber(vizData.summary.median)} · Std{" "}
                        {formatNumber(vizData.summary.std)}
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
                    onClick={() =>
                      void downloadVisualizationCsv(vizData, analysis.filename)
                    }
                  >
                    Unduh Data CSV
                  </Button>
                </div>

                {(vizData.chart_type === "histogram" ||
                  vizData.chart_type === "bar") &&
                  vizData.bins && (
                    <MonochromeBarChart
                      data={vizData.bins.map((b) => ({
                        label: b.label,
                        value: b.count,
                      }))}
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
                    data={vizData.points.map((p) => ({
                      label: formatNumber(p.x, 2),
                      value: p.y,
                    }))}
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

                {(vizData.chart_type === "covariance" ||
                  vizData.chart_type === "categorical_assoc") &&
                  vizData.matrix && (
                    <CorrelationHeatmap
                      columns={vizData.matrix.columns}
                      values={vizData.matrix.values}
                      legendText={
                        vizData.chart_type === "covariance"
                          ? "Matriks Kovarians sampel antar kolom numerik"
                          : "Asosiasi kategori Cramér's V (0 = bebas, 1 = terkait kuat)"
                      }
                      directionHint={
                        vizData.chart_type === "categorical_assoc"
                          ? "0–1 tanpa arah"
                          : undefined
                      }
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
    );
  }

  /* activeTab === "korelasi" */
  if (analysis.correlations.columns.length < 2) {
    return (
      <EmptyState
        icon={<BarChart2 size={24} strokeWidth={1.5} />}
        title="Belum cukup kolom angka untuk matriks korelasi"
        description="Korelasi Pearson membutuhkan minimal 2 kolom angka. Dataset ini saat ini memiliki kurang dari 2 kolom numerik yang dapat dibandingkan."
      />
    );
  }

  return (
    <div className="space-y-6 vela-panel-enter">
      <p className="text-sm text-fg-2">
        <Term id="korelasi">Korelasi</Term> Pearson mengukur kekuatan hubungan
        linear antar kolom angka (−1 hingga +1).
      </p>

      {topCorrelations.length > 0 && (
        <Card padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">
              5 pasangan paling berkorelasi
            </h3>
            <span className="text-xs text-muted">
              Klik sel di matriks bawah untuk interpretasi
            </span>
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
                  r = {formatNumber(pair.r, 3)} (
                  {pair.r >= 0 ? "searah" : "berlawanan"})
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <CorrelationHeatmap
        columns={analysis.correlations.columns}
        values={analysis.correlations.values}
        exportName="matriks_korelasi_pearson"
        exportTitle="Matriks Korelasi Pearson"
      />

      {sourceFile && (
        <div className="space-y-4 pt-2 border-t border-line">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-fg">
                Kovarians &amp; Asosiasi Kategori (Cramér&apos;s V)
              </h3>
              <p className="text-xs text-muted">
                Hitung matriks hubungan tambahan untuk variabel numerik maupun
                kategorikal.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={extraMatrixLoading}
              onClick={handleLoadExtraMatrices}
            >
              Hitung Kovarians &amp; Cramér&apos;s V
            </Button>
          </div>

          {covMatrix && (
            <Card padding="md" className="space-y-3">
              <h4 className="text-xs font-semibold text-fg">
                Matriks Kovarians
              </h4>
              <CorrelationHeatmap
                columns={covMatrix.columns}
                values={covMatrix.values}
                legendText="Kovarians sampel antar kolom numerik"
                exportName="matriks_kovarians"
                exportTitle="Matriks Kovarians"
              />
            </Card>
          )}

          {catAssocMatrix && (
            <Card padding="md" className="space-y-3">
              <h4 className="text-xs font-semibold text-fg">
                Asosiasi Kategori (Cramér&apos;s V)
              </h4>
              <CorrelationHeatmap
                columns={catAssocMatrix.columns}
                values={catAssocMatrix.values}
                legendText="Cramér's V (0 = tidak terkait, 1 = terkait kuat)"
                directionHint="0–1"
                exportName="asosiasi_kategori_cramers_v"
                exportTitle="Asosiasi Kategori (Cramér's V)"
              />
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
