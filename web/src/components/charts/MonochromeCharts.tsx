import { useMemo, useRef, useState } from "react";
import { Download, Image as ImageIcon, Info, Table as TableIcon, BarChart3, X } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { downloadChartAsPng, downloadChartAsSvg } from "../../lib/exportChart";
import { formatInt, formatNumber, formatPercent } from "../../lib/format";
import type { BoxStats } from "../../lib/api/analysis";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];

interface BarPoint {
  label: string;
  value: number;
}

interface MonochromeBarChartProps {
  data: BarPoint[];
  valueLabel?: string;
  height?: number;
  horizontal?: boolean;
  exportName?: string;
  exportTitle?: string;
  /** Izinkan toggle Persentase vs Jumlah dan filter Top-N */
  interactiveControls?: boolean;
  /** Pakai palet multi-warna per batang (cocok untuk kategori) */
  multiColor?: boolean;
  onBarClick?: (point: BarPoint) => void;
}

function ChartExportButtons({
  chartRef,
  filename,
  title,
  allowSvg = true,
  disabled = false,
}: {
  chartRef: React.RefObject<HTMLDivElement | null>;
  filename: string;
  title?: string;
  allowSvg?: boolean;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const handlePng = async () => {
    setBusy(true);
    try {
      await downloadChartAsPng(chartRef.current, filename, title);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => void handlePng()}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-fg-2 hover:text-fg bg-subtle/70 hover:bg-subtle border border-line transition-colors disabled:opacity-40 cursor-pointer"
        style={{ borderRadius: "var(--radius-sm)" }}
        title="Unduh grafik sebagai PNG (2x HD)"
      >
        <ImageIcon size={12} />
        <span>{busy ? "Menyiapkan…" : "PNG"}</span>
      </button>
      {allowSvg && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => downloadChartAsSvg(chartRef.current, filename)}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-fg-2 hover:text-fg bg-subtle/70 hover:bg-subtle border border-line transition-colors disabled:opacity-40 cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          title="Unduh grafik vektor sebagai SVG"
        >
          <Download size={12} />
          <span>SVG</span>
        </button>
      )}
    </div>
  );
}

/** Grafik batang interaktif dengan palet warna data, filter Top-N, toggle %, klik bar insight, dan ekspor PNG/SVG */
export function MonochromeBarChart({
  data,
  valueLabel = "Jumlah",
  height = 260,
  horizontal = false,
  exportName = "grafik_batang",
  exportTitle,
  interactiveControls = true,
  multiColor = false,
  onBarClick,
}: MonochromeBarChartProps) {
  const [asTable, setAsTable] = useState(false);
  const [asPercent, setAsPercent] = useState(false);
  const [topN, setTopN] = useState<"all" | 5 | 10>("all");
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const totalSum = useMemo(
    () => data.reduce((acc, d) => acc + (Number.isFinite(d.value) ? d.value : 0), 0),
    [data]
  );

  const isAlreadyPercent = valueLabel.includes("%");

  const displayData = useMemo(() => {
    const sliced = topN === "all" ? data : data.slice(0, topN);
    if (!asPercent || isAlreadyPercent || totalSum <= 0) return sliced;
    return sliced.map((d) => ({
      ...d,
      rawValue: d.value,
      value: Number(((d.value / totalSum) * 100).toFixed(2)),
    }));
  }, [data, topN, asPercent, isAlreadyPercent, totalSum]);

  const selectedItem = useMemo(
    () => data.find((d) => d.label === selectedLabel) ?? null,
    [data, selectedLabel]
  );

  if (!data.length) {
    return <p className="text-xs text-muted">Tidak ada data grafik.</p>;
  }

  const activeUnitLabel = asPercent && !isAlreadyPercent ? "Persentase (%)" : valueLabel;

  return (
    <div className="flex flex-col gap-3">
      {/* Interactive chart controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {interactiveControls && data.length > 5 && (
            <div className="inline-flex items-center bg-subtle border border-line p-0.5 text-[11px]" style={{ borderRadius: "var(--radius-sm)" }}>
              {(["all", 5, 10] as const).map((n) => {
                if (n === 10 && data.length <= 10) return null;
                const active = topN === n;
                return (
                  <button
                    key={String(n)}
                    type="button"
                    onClick={() => setTopN(n)}
                    className={[
                      "px-2 py-0.5 font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-surface text-accent shadow-[var(--shadow-xs)]"
                        : "text-muted hover:text-fg",
                    ].join(" ")}
                    style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                  >
                    {n === "all" ? `Semua (${data.length})` : `Top ${n}`}
                  </button>
                );
              })}
            </div>
          )}

          {interactiveControls && !isAlreadyPercent && totalSum > 0 && (
            <div className="inline-flex items-center bg-subtle border border-line p-0.5 text-[11px]" style={{ borderRadius: "var(--radius-sm)" }}>
              <button
                type="button"
                onClick={() => setAsPercent(false)}
                className={[
                  "px-2 py-0.5 font-medium transition-colors cursor-pointer",
                  !asPercent ? "bg-surface text-accent shadow-[var(--shadow-xs)]" : "text-muted hover:text-fg",
                ].join(" ")}
                style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
              >
                Jumlah
              </button>
              <button
                type="button"
                onClick={() => setAsPercent(true)}
                className={[
                  "px-2 py-0.5 font-medium transition-colors cursor-pointer",
                  asPercent ? "bg-surface text-accent shadow-[var(--shadow-xs)]" : "text-muted hover:text-fg",
                ].join(" ")}
                style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
              >
                Persen (%)
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {!asTable && (
            <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
          )}
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-fg-2 hover:text-fg bg-subtle/70 hover:bg-subtle border border-line transition-colors cursor-pointer"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {asTable ? <BarChart3 size={12} /> : <TableIcon size={12} />}
            <span>{asTable ? "Grafik" : "Tabel"}</span>
          </button>
        </div>
      </div>

      {asTable ? (
        <div className="border border-line overflow-x-auto bg-surface" style={{ borderRadius: "var(--radius-sm)" }}>
          <table className="w-full text-xs border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-fg-2">Label</th>
                <th className="px-3 py-2 text-right font-semibold text-fg-2">{activeUnitLabel}</th>
                {!isAlreadyPercent && totalSum > 0 && (
                  <th className="px-3 py-2 text-right font-semibold text-fg-2">Porsi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {displayData.map((row) => {
                const orig = data.find((d) => d.label === row.label)?.value ?? row.value;
                return (
                  <tr key={row.label} className="hover:bg-subtle/60">
                    <td className="px-3 py-2 text-fg font-medium">{row.label}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-fg">
                      {asPercent && !isAlreadyPercent
                        ? `${formatNumber(row.value, 1)}%`
                        : formatNumber(row.value, 2)}
                    </td>
                    {!isAlreadyPercent && totalSum > 0 && (
                      <td className="px-3 py-2 text-right tabular-nums text-muted">
                        {formatPercent((orig / totalSum) * 100)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={displayData}
              layout={horizontal ? "vertical" : "horizontal"}
              margin={{ top: 8, right: 14, left: horizontal ? 12 : 0, bottom: 8 }}
            >
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={horizontal} horizontal={!horizontal} />
              {horizontal ? (
                <>
                  <XAxis
                    type="number"
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (asPercent || isAlreadyPercent ? `${v}%` : formatNumber(Number(v), 1))}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={126}
                    tick={{ fill: "var(--fg-2)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                </>
              ) : (
                <>
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    angle={displayData.length > 6 ? -22 : 0}
                    textAnchor={displayData.length > 6 ? "end" : "middle"}
                    height={displayData.length > 6 ? 54 : 28}
                  />
                  <YAxis
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (asPercent || isAlreadyPercent ? `${v}%` : formatNumber(Number(v), 1))}
                  />
                </>
              )}
              <Tooltip
                cursor={{ fill: "var(--accent-soft)", opacity: 0.65 }}
                contentStyle={{
                  background: "var(--surface-elevated)",
                  border: "1px solid var(--line)",
                  borderRadius: "10px",
                  boxShadow: "var(--shadow-md)",
                  fontSize: "12px",
                  color: "var(--fg)",
                }}
                formatter={(v) => [
                  asPercent || isAlreadyPercent
                    ? `${formatNumber(Number(v), 2)}%`
                    : formatNumber(Number(v), 2),
                  activeUnitLabel,
                ]}
              />
              <Bar
                dataKey="value"
                radius={horizontal ? [0, 5, 5, 0] : [5, 5, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const lbl = String((entry as { label?: string })?.label ?? "");
                  if (!lbl) return;
                  setSelectedLabel((cur) => (cur === lbl ? null : lbl));
                  const orig = data.find((d) => d.label === lbl);
                  if (orig && onBarClick) onBarClick(orig);
                }}
              >
                {displayData.map((entry, idx) => {
                  const isPicked = selectedLabel === entry.label;
                  const baseFill = multiColor
                    ? CHART_COLORS[idx % CHART_COLORS.length]
                    : "var(--chart-1)";
                  return (
                    <Cell
                      key={entry.label}
                      fill={isPicked ? "var(--chart-2)" : baseFill}
                      fillOpacity={selectedLabel && !isPicked ? 0.45 : 0.92}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Penjelasan awam saat batang diklik */}
      {selectedItem && !asTable && (
        <div
          className="flex items-start justify-between gap-3 px-3.5 py-2.5 bg-accent-soft/60 border border-accent-border text-xs animate-fade-in"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <div className="flex items-start gap-2 min-w-0">
            <Info size={14} className="text-accent shrink-0 mt-0.5" />
            <p className="text-fg leading-relaxed">
              <strong className="font-semibold">{selectedItem.label}</strong> memiliki nilai{" "}
              <strong className="tabular-nums">
                {isAlreadyPercent
                  ? `${formatNumber(selectedItem.value, 2)}%`
                  : formatNumber(selectedItem.value, 2)}
              </strong>
              {!isAlreadyPercent && totalSum > 0 && (
                <>
                  {" "}
                  (setara{" "}
                  <strong className="tabular-nums">
                    {formatPercent((selectedItem.value / totalSum) * 100)}
                  </strong>{" "}
                  dari total keseluruhan).
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedLabel(null)}
            className="text-muted hover:text-fg p-0.5 cursor-pointer shrink-0"
            aria-label="Tutup ringkasan batang"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}

interface LinePoint {
  label: string;
  value: number;
}

/** Grafik garis interaktif dengan area tint halus & crosshair untuk tren publikasi atau ECDF */
export function MonochromeLineChart({
  data,
  valueLabel = "Jumlah",
  height = 240,
  exportName = "grafik_garis",
  exportTitle,
}: {
  data: LinePoint[];
  valueLabel?: string;
  height?: number;
  exportName?: string;
  exportTitle?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  if (!data.length) return <p className="text-xs text-muted">Data tren belum tersedia.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-2">
        {!asTable && (
          <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-fg-2 hover:text-fg bg-subtle/70 hover:bg-subtle border border-line transition-colors cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          {asTable ? <BarChart3 size={12} /> : <TableIcon size={12} />}
          <span>{asTable ? "Grafik" : "Tabel"}</span>
        </button>
      </div>

      {asTable ? (
        <div className="border border-line overflow-x-auto max-h-72 bg-surface" style={{ borderRadius: "var(--radius-sm)" }}>
          <table className="w-full text-xs border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-fg-2">X</th>
                <th className="px-3 py-2 text-right font-semibold text-fg-2">{valueLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((row, idx) => (
                <tr key={`${row.label}-${idx}`} className="hover:bg-subtle/60">
                  <td className="px-3 py-2 text-fg">{row.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-fg">
                    {formatNumber(row.value, 3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ stroke: "var(--accent)", strokeWidth: 1, strokeDasharray: "3 3" }}
                contentStyle={{
                  background: "var(--surface-elevated)",
                  border: "1px solid var(--line)",
                  borderRadius: "10px",
                  boxShadow: "var(--shadow-md)",
                  fontSize: "12px",
                  color: "var(--fg)",
                }}
                formatter={(v) => [formatNumber(Number(v), 3), valueLabel]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--chart-1)"
                strokeWidth={2.5}
                dot={data.length <= 30 ? { r: 3, fill: "var(--surface)", stroke: "var(--chart-1)", strokeWidth: 2 } : false}
                activeDot={{ r: 5, fill: "var(--chart-1)", stroke: "var(--surface)", strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Grafik kurva densitas (KDE) interaktif dengan gradien aksen */
export function MonochromeDensityChart({
  points,
  xLabel = "Nilai",
  height = 260,
  exportName = "grafik_densitas",
  exportTitle,
}: {
  points: Array<{ x: number; y: number }>;
  xLabel?: string;
  height?: number;
  exportName?: string;
  exportTitle?: string;
}) {
  const chartRef = useRef<HTMLDivElement>(null);

  if (!points.length) return <p className="text-xs text-muted">Data densitas belum tersedia.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
      </div>
      <div ref={chartRef} style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 10, right: 16, left: 4, bottom: 16 }}>
            <defs>
              <linearGradient id="doraDensityFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.32} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="x"
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatNumber(Number(v), 1)}
              label={{ value: xLabel, position: "insideBottom", offset: -8, fill: "var(--muted)", fontSize: 11 }}
            />
            <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ stroke: "var(--accent)", strokeWidth: 1, strokeDasharray: "3 3" }}
              contentStyle={{
                background: "var(--surface-elevated)",
                border: "1px solid var(--line)",
                borderRadius: "10px",
                boxShadow: "var(--shadow-md)",
                fontSize: "12px",
                color: "var(--fg)",
              }}
              formatter={(v) => [formatNumber(Number(v), 4), "Densitas"]}
              labelFormatter={(l) => `${xLabel}: ${formatNumber(Number(l), 3)}`}
            />
            <Area
              type="monotone"
              dataKey="y"
              stroke="var(--chart-1)"
              strokeWidth={2.2}
              fill="url(#doraDensityFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Scatter Plot & Q-Q Plot interaktif dengan crosshair & garis referensi */
export function MonochromeScatterChart({
  points,
  xLabel = "X",
  yLabel = "Y",
  referenceFit,
  height = 280,
  exportName = "grafik_scatter",
  exportTitle,
}: {
  points: Array<{ x: number; y: number }>;
  xLabel?: string;
  yLabel?: string;
  referenceFit?: { slope: number; intercept: number };
  height?: number;
  exportName?: string;
  exportTitle?: string;
}) {
  const chartRef = useRef<HTMLDivElement>(null);

  if (!points.length) return <p className="text-xs text-muted">Tidak ada titik untuk ditampilkan.</p>;

  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span className="tabular-nums">{formatInt(points.length)} titik sampel</span>
        <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
      </div>
      <div ref={chartRef} style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 18, left: 4, bottom: 20 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              name={xLabel}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              label={{ value: xLabel, position: "insideBottom", offset: -12, fill: "var(--muted)", fontSize: 11 }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name={yLabel}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ stroke: "var(--accent)", strokeDasharray: "3 3" }}
              contentStyle={{
                background: "var(--surface-elevated)",
                border: "1px solid var(--line)",
                borderRadius: "10px",
                boxShadow: "var(--shadow-md)",
                fontSize: "12px",
                color: "var(--fg)",
              }}
            />
            {referenceFit && (
              <ReferenceLine
                segment={[
                  { x: minX, y: referenceFit.slope * minX + referenceFit.intercept },
                  { x: maxX, y: referenceFit.slope * maxX + referenceFit.intercept },
                ]}
                stroke="var(--chart-5)"
                strokeWidth={1.8}
                strokeDasharray="5 4"
              />
            )}
            <Scatter data={points} fill="var(--chart-1)" fillOpacity={0.68} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Box Plot horizontal SVG interaktif berwarna kuartil dengan ringkasan klik */
export function MonochromeBoxPlotChart({
  boxes,
  exportName = "grafik_boxplot",
  exportTitle,
}: {
  boxes: BoxStats[];
  exportName?: string;
  exportTitle?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  if (!boxes.length) {
    return <p className="text-xs text-muted">Tidak ada data box plot.</p>;
  }

  const allValues = boxes.flatMap((b) => [b.min, b.max, ...b.outliers]);
  const globalMin = Math.min(...allValues);
  const globalMax = Math.max(...allValues);
  const span = globalMax - globalMin || 1;
  const toPct = (v: number) => 6 + ((v - globalMin) / span) * 88;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2">
        {!asTable && (
          <ChartExportButtons
            chartRef={chartRef}
            filename={exportName}
            title={exportTitle}
            allowSvg={boxes.length === 1}
          />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-fg-2 hover:text-fg bg-subtle/70 hover:bg-subtle border border-line transition-colors cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          {asTable ? <BarChart3 size={12} /> : <TableIcon size={12} />}
          <span>{asTable ? "Grafik" : "Tabel"}</span>
        </button>
      </div>

      {asTable ? (
        <div className="border border-line overflow-x-auto bg-surface" style={{ borderRadius: "var(--radius-sm)" }}>
          <table className="w-full text-xs border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left">Kelompok / Kolom</th>
                <th className="px-3 py-2 text-right">N</th>
                <th className="px-3 py-2 text-right">Min</th>
                <th className="px-3 py-2 text-right">Q1</th>
                <th className="px-3 py-2 text-right">Median</th>
                <th className="px-3 py-2 text-right">Q3</th>
                <th className="px-3 py-2 text-right">Max</th>
                <th className="px-3 py-2 text-right">Outlier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {boxes.map((b) => (
                <tr key={b.label} className="hover:bg-subtle/60">
                  <td className="px-3 py-2 font-medium">{b.label}</td>
                  <td className="px-3 py-2 text-right">{formatInt(b.count)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.min)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.q1)}</td>
                  <td className="px-3 py-2 text-right font-semibold text-accent">{formatNumber(b.median)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.q3)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.max)}</td>
                  <td className="px-3 py-2 text-right text-critical">{formatInt(b.outliers.length)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} className="space-y-3">
          {boxes.map((b, idx) => {
            const leftMin = toPct(b.min);
            const leftQ1 = toPct(b.q1);
            const leftMed = toPct(b.median);
            const leftQ3 = toPct(b.q3);
            const leftMax = toPct(b.max);
            const color = CHART_COLORS[idx % CHART_COLORS.length];
            const isFocused = focused === b.label;
            return (
              <div
                key={b.label}
                data-boxplot-row
                onClick={() => setFocused((cur) => (cur === b.label ? null : b.label))}
                className={[
                  "space-y-1.5 p-2.5 border transition-colors cursor-pointer",
                  isFocused
                    ? "border-accent-border bg-accent-soft/30"
                    : "border-transparent hover:border-line hover:bg-subtle/40",
                ].join(" ")}
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span data-boxplot-label className="font-semibold text-fg">
                    {b.label}
                  </span>
                  <span data-boxplot-stats className="text-muted tabular-nums text-[11px]">
                    Min {formatNumber(b.min)} · Q1 {formatNumber(b.q1)} · Median{" "}
                    <strong className="text-accent">{formatNumber(b.median)}</strong> · Q3{" "}
                    {formatNumber(b.q3)} · Max {formatNumber(b.max)} ({formatInt(b.count)} data)
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 12"
                  className="w-full h-9 border border-line bg-surface"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <line x1={leftMin} y1="6" x2={leftMax} y2="6" stroke="var(--muted)" strokeWidth="0.55" />
                  <line x1={leftMin} y1="3.5" x2={leftMin} y2="8.5" stroke="var(--muted)" strokeWidth="0.65" />
                  <line x1={leftMax} y1="3.5" x2={leftMax} y2="8.5" stroke="var(--muted)" strokeWidth="0.65" />
                  <rect
                    x={leftQ1}
                    y="2.2"
                    width={Math.max(0.8, leftQ3 - leftQ1)}
                    height="7.6"
                    rx="0.6"
                    fill={color}
                    fillOpacity="0.22"
                    stroke={color}
                    strokeWidth="0.7"
                  />
                  <line x1={leftMed} y1="2.2" x2={leftMed} y2="9.8" stroke={color} strokeWidth="1.4" />
                  {b.outliers.slice(0, 20).map((ov, oIdx) => (
                    <circle key={oIdx} cx={toPct(ov)} cy="6" r="0.95" fill="var(--critical)" />
                  ))}
                </svg>
                {isFocused && (
                  <p className="text-[11px] text-fg-2 leading-relaxed pt-1">
                    Separuh data ({b.label}) berada di antara{" "}
                    <strong>{formatNumber(b.q1)}</strong> dan <strong>{formatNumber(b.q3)}</strong>{" "}
                    (rentang IQR = {formatNumber(b.q3 - b.q1)}), dengan titik tengah{" "}
                    <strong>{formatNumber(b.median)}</strong>
                    {b.outliers.length > 0
                      ? ` serta ${formatInt(b.outliers.length)} nilai ekstrem (titik merah).`
                      : " tanpa outlier signifikan."}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function describeCorrelation(rowCol: string, col: string, val: number): string {
  if (rowCol === col) {
    return `Kolom ${rowCol} dibandingkan dengan dirinya sendiri (nilai selalu sempurna).`;
  }
  const abs = Math.abs(val);
  const strength =
    abs >= 0.7 ? "sangat kuat" : abs >= 0.45 ? "sedang–kuat" : abs >= 0.2 ? "lemah–sedang" : "sangat lemah / hampir tidak berhubungan";
  if (abs < 0.15) {
    return `Hubungan antara ${rowCol} dan ${col} sangat lemah (${val.toFixed(3)}): perubahan satu kolom hampir tidak memengaruhi kolom lainnya.`;
  }
  const dir =
    val > 0
      ? `searah (positif): saat ${rowCol} naik, ${col} cenderung ikut naik.`
      : `berlawanan (negatif): saat ${rowCol} naik, ${col} cenderung turun.`;
  return `Hubungan ${strength} (${val.toFixed(3)}) dan ${dir}`;
}

/** Heatmap korelasi / kovarians / asosiasi dengan palet divergen aksesibel & penjelasan awam saat sel diklik */
export function CorrelationHeatmap({
  columns,
  values,
  legendText = "Indigo = positif searah · Merah = negatif berlawanan · klik sel untuk penjelasan awam",
  directionHint = "+ searah · − berlawanan",
  exportName = "heatmap_matriks",
  exportTitle,
  onCellClick,
}: {
  columns: string[];
  values: (number | null)[][];
  legendText?: string;
  directionHint?: string;
  exportName?: string;
  exportTitle?: string;
  onCellClick?: (rowCol: string, col: string, value: number | null) => void;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [selectedCell, setSelectedCell] = useState<{
    row: string;
    col: string;
    val: number | null;
  } | null>(null);
  const [hoverPos, setHoverPos] = useState<{ r: number; c: number } | null>(null);

  if (!columns.length) {
    return <p className="text-sm text-muted">Belum cukup kolom yang memenuhi syarat untuk matriks ini.</p>;
  }

  const flat = values.flat().filter((v): v is number => v !== null && Number.isFinite(v));
  const maxAbs = Math.max(1, ...flat.map((v) => Math.abs(v)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span>{legendText}</span>
          <div className="inline-flex items-center gap-1.5 text-[11px]">
            <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ background: "var(--critical)" }} />
            <span>−</span>
            <span className="w-2.5 h-2.5 rounded-xs border border-line inline-block bg-surface" />
            <span>0</span>
            <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ background: "var(--chart-1)" }} />
            <span>+</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {directionHint && <span className="hidden sm:inline">{directionHint}</span>}
          <ChartExportButtons
            chartRef={chartRef}
            filename={exportName}
            title={exportTitle}
            allowSvg={false}
          />
        </div>
      </div>

      <div
        ref={chartRef}
        className="border border-line overflow-auto bg-surface"
        style={{ borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-xs)" }}
      >
        <table className="border-collapse text-xs w-full">
          <thead>
            <tr className="bg-subtle border-b border-line">
              <th className="px-3 py-2.5 text-left font-semibold text-fg-2 sticky left-0 bg-subtle z-10">
                Kolom
              </th>
              {columns.map((col, cIdx) => (
                <th
                  key={col}
                  className={[
                    "px-2.5 py-2.5 text-right font-mono text-[11px] font-semibold whitespace-nowrap transition-colors",
                    hoverPos?.c === cIdx ? "text-accent bg-accent-soft/50" : "text-fg-2",
                  ].join(" ")}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/80">
            {columns.map((rowCol, rIdx) => (
              <tr key={rowCol}>
                <th
                  className={[
                    "px-3 py-2 text-left font-mono text-[11px] font-semibold whitespace-nowrap sticky left-0 border-r border-line transition-colors",
                    hoverPos?.r === rIdx ? "bg-accent-soft/60 text-accent" : "bg-surface text-fg-2",
                  ].join(" ")}
                >
                  {rowCol}
                </th>
                {columns.map((col, cIdx) => {
                  const val = values[rIdx]?.[cIdx] ?? null;
                  const mag = val === null ? 0 : Math.min(1, Math.abs(val) / maxAbs);
                  const isStrong = mag >= 0.58;
                  const isSelected =
                    selectedCell?.row === rowCol && selectedCell?.col === col;
                  const baseColor =
                    val !== null && val < 0 ? "var(--critical)" : "var(--chart-1)";

                  return (
                    <td
                      key={`${rowCol}-${col}`}
                      onMouseEnter={() => setHoverPos({ r: rIdx, c: cIdx })}
                      onMouseLeave={() => setHoverPos(null)}
                      onClick={() => {
                        setSelectedCell({ row: rowCol, col, val });
                        onCellClick?.(rowCol, col, val);
                      }}
                      className={[
                        "px-2.5 py-2 text-right tabular-nums whitespace-nowrap border-l border-line/50 cursor-pointer transition-transform",
                        isSelected ? "ring-2 ring-inset ring-fg font-bold" : "",
                      ].join(" ")}
                      style={{
                        backgroundColor:
                          val === null
                            ? "var(--subtle)"
                            : `color-mix(in srgb, ${baseColor} ${Math.round(mag * 74)}%, var(--surface))`,
                        color: isStrong ? "#ffffff" : "var(--fg)",
                      }}
                      title={`${rowCol} × ${col}: ${val === null ? "—" : val.toFixed(3)} (klik untuk penjelasan)`}
                    >
                      {val === null ? "—" : val.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Ringkasan awam sel korelasi yang diklik */}
      {selectedCell && (
        <div
          className="flex items-start justify-between gap-3 px-4 py-3 bg-accent-soft/55 border border-accent-border text-xs animate-fade-in"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Info size={15} className="text-accent shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-fg font-mono">
                {selectedCell.row} ↔ {selectedCell.col}{" "}
                <span className="text-accent tabular-nums">
                  ({selectedCell.val === null ? "—" : selectedCell.val.toFixed(3)})
                </span>
              </p>
              <p className="text-fg-2 leading-relaxed">
                {selectedCell.val === null
                  ? "Nilai hubungan tidak dapat dihitung untuk pasangan kolom ini."
                  : describeCorrelation(selectedCell.row, selectedCell.col, selectedCell.val)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCell(null)}
            className="text-muted hover:text-fg p-0.5 cursor-pointer shrink-0"
            aria-label="Tutup penjelasan sel"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
