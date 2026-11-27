import { useRef, useState } from "react";
import { Download } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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
import { downloadChartAsPng } from "../../lib/exportChart";
import { formatInt, formatNumber } from "../../lib/format";
import type { BoxStats } from "../../lib/api/analysis";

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
}

function ChartDownloadButton({
  chartRef,
  filename,
  title,
  disabled = false,
}: {
  chartRef: React.RefObject<HTMLDivElement | null>;
  filename: string;
  title?: string;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    setBusy(true);
    try {
      await downloadChartAsPng(chartRef.current, filename, title);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={disabled || busy}
      onClick={() => void handleDownload()}
      className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg disabled:opacity-40 cursor-pointer"
      title="Unduh grafik sebagai PNG"
    >
      <Download size={12} />
      <span>{busy ? "Menyiapkan…" : "Unduh PNG"}</span>
    </button>
  );
}

/** Grafik batang monokrom dengan toggle tabel alternatif dan ekspor PNG */
export function MonochromeBarChart({
  data,
  valueLabel = "Jumlah",
  height = 260,
  horizontal = false,
  exportName = "grafik_batang",
  exportTitle,
}: MonochromeBarChartProps) {
  const [asTable, setAsTable] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  if (!data.length) {
    return <p className="text-xs text-muted">Tidak ada data grafik.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-4">
        {!asTable && (
          <ChartDownloadButton chartRef={chartRef} filename={exportName} title={exportTitle} />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="text-xs text-muted hover:text-fg underline underline-offset-4 cursor-pointer"
        >
          {asTable ? "Lihat sebagai grafik" : "Lihat sebagai tabel"}
        </button>
      </div>

      {asTable ? (
        <div className="border border-line overflow-x-auto" style={{ borderRadius: "var(--radius-sm)" }}>
          <table className="w-full text-xs border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-fg-2">Label</th>
                <th className="px-3 py-2 text-right font-medium text-fg-2">{valueLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((row) => (
                <tr key={row.label}>
                  <td className="px-3 py-2 text-fg">{row.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-fg">
                    {formatNumber(row.value, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout={horizontal ? "vertical" : "horizontal"}
              margin={{ top: 8, right: 12, left: horizontal ? 16 : 0, bottom: 8 }}
            >
              <CartesianGrid stroke="var(--line)" vertical={false} />
              {horizontal ? (
                <>
                  <XAxis type="number" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={120}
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
                    angle={data.length > 6 ? -20 : 0}
                    textAnchor={data.length > 6 ? "end" : "middle"}
                    height={data.length > 6 ? 50 : 28}
                  />
                  <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                </>
              )}
              <Tooltip
                cursor={{ fill: "var(--subtle)" }}
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: "6px",
                  fontSize: "12px",
                  color: "var(--fg)",
                }}
                formatter={(v) => [formatNumber(Number(v), 2), valueLabel]}
              />
              <Bar dataKey="value" fill="var(--fg)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

interface LinePoint {
  label: string;
  value: number;
}

/** Grafik garis monokrom untuk tren publikasi atau ECDF */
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
      <div className="flex items-center justify-end gap-4">
        {!asTable && (
          <ChartDownloadButton chartRef={chartRef} filename={exportName} title={exportTitle} />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="text-xs text-muted hover:text-fg underline underline-offset-4 cursor-pointer"
        >
          {asTable ? "Lihat sebagai grafik" : "Lihat sebagai tabel"}
        </button>
      </div>

      {asTable ? (
        <div className="border border-line overflow-x-auto max-h-72" style={{ borderRadius: "var(--radius-sm)" }}>
          <table className="w-full text-xs border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-fg-2">X</th>
                <th className="px-3 py-2 text-right font-medium text-fg-2">{valueLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((row, idx) => (
                <tr key={`${row.label}-${idx}`}>
                  <td className="px-3 py-2 text-fg">{row.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-fg">{formatNumber(row.value, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: "6px",
                  fontSize: "12px",
                  color: "var(--fg)",
                }}
                formatter={(v) => [formatNumber(Number(v), 3), valueLabel]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--fg)"
                strokeWidth={2}
                dot={data.length <= 30 ? { r: 2.5, fill: "var(--fg)" } : false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Grafik kurva densitas (KDE) monokrom */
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
        <ChartDownloadButton chartRef={chartRef} filename={exportName} title={exportTitle} />
      </div>
      <div ref={chartRef} style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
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
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: "6px",
                fontSize: "12px",
                color: "var(--fg)",
              }}
              formatter={(v) => [formatNumber(Number(v), 4), "Densitas"]}
              labelFormatter={(l) => `${xLabel}: ${formatNumber(Number(l), 3)}`}
            />
            <Area type="monotone" dataKey="y" stroke="var(--fg)" strokeWidth={2} fill="var(--fg)" fillOpacity={0.12} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Scatter Plot & Q-Q Plot monokrom dengan garis referensi opsional */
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
      <div className="flex justify-end">
        <ChartDownloadButton chartRef={chartRef} filename={exportName} title={exportTitle} />
      </div>
      <div ref={chartRef} style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 18, left: 4, bottom: 18 }}>
            <CartesianGrid stroke="var(--line)" />
            <XAxis
              type="number"
              dataKey="x"
              name={xLabel}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              label={{ value: xLabel, position: "insideBottom", offset: -10, fill: "var(--muted)", fontSize: 11 }}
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
              cursor={{ strokeDasharray: "3 3" }}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: "6px",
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
                stroke="var(--muted)"
                strokeDasharray="4 4"
              />
            )}
            <Scatter data={points} fill="var(--fg)" fillOpacity={0.72} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Box Plot horizontal SVG monokrom untuk 1 kolom atau Grouped Box Plot */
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
      <div className="flex items-center justify-end gap-4">
        {!asTable && (
          <ChartDownloadButton chartRef={chartRef} filename={exportName} title={exportTitle} />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="text-xs text-muted hover:text-fg underline underline-offset-4 cursor-pointer"
        >
          {asTable ? "Lihat sebagai grafik" : "Lihat sebagai tabel"}
        </button>
      </div>

      {asTable ? (
        <div className="border border-line overflow-x-auto" style={{ borderRadius: "var(--radius-sm)" }}>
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
                <tr key={b.label}>
                  <td className="px-3 py-2 font-medium">{b.label}</td>
                  <td className="px-3 py-2 text-right">{formatInt(b.count)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.min)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.q1)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{formatNumber(b.median)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.q3)}</td>
                  <td className="px-3 py-2 text-right">{formatNumber(b.max)}</td>
                  <td className="px-3 py-2 text-right">{formatInt(b.outliers.length)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} className="space-y-3">
          {boxes.map((b) => {
            const leftMin = toPct(b.min);
            const leftQ1 = toPct(b.q1);
            const leftMed = toPct(b.median);
            const leftQ3 = toPct(b.q3);
            const leftMax = toPct(b.max);
            return (
              <div key={b.label} data-boxplot-row className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span data-boxplot-label className="font-medium text-fg">{b.label}</span>
                  <span data-boxplot-stats className="text-muted tabular-nums">
                    Min {formatNumber(b.min)} · Q1 {formatNumber(b.q1)} · Median{" "}
                    <strong className="text-fg">{formatNumber(b.median)}</strong> · Q3 {formatNumber(b.q3)} · Max{" "}
                    {formatNumber(b.max)} ({formatInt(b.count)} data)
                  </span>
                </div>
                <svg viewBox="0 0 100 12" className="w-full h-9 border border-line bg-subtle/40" style={{ borderRadius: "var(--radius-sm)" }}>
                  <line x1={leftMin} y1="6" x2={leftMax} y2="6" stroke="var(--fg-2)" strokeWidth="0.5" />
                  <line x1={leftMin} y1="3.5" x2={leftMin} y2="8.5" stroke="var(--fg-2)" strokeWidth="0.6" />
                  <line x1={leftMax} y1="3.5" x2={leftMax} y2="8.5" stroke="var(--fg-2)" strokeWidth="0.6" />
                  <rect
                    x={leftQ1}
                    y="2.2"
                    width={Math.max(0.8, leftQ3 - leftQ1)}
                    height="7.6"
                    fill="var(--surface)"
                    stroke="var(--fg)"
                    strokeWidth="0.7"
                  />
                  <line x1={leftMed} y1="2.2" x2={leftMed} y2="9.8" stroke="var(--fg)" strokeWidth="1.2" />
                  {b.outliers.slice(0, 20).map((ov, idx) => (
                    <circle key={idx} cx={toPct(ov)} cy="6" r="0.9" fill="var(--critical)" />
                  ))}
                </svg>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Heatmap korelasi, kovarians, atau asosiasi kategori monokrom */
export function CorrelationHeatmap({
  columns,
  values,
  legendText = "Skala intensitas: semakin pekat berarti |nilai| semakin besar",
  directionHint = "+ searah · − berlawanan",
  exportName = "heatmap_matriks",
  exportTitle,
}: {
  columns: string[];
  values: (number | null)[][];
  legendText?: string;
  directionHint?: string;
  exportName?: string;
  exportTitle?: string;
}) {
  const chartRef = useRef<HTMLDivElement>(null);

  if (!columns.length) {
    return <p className="text-sm text-muted">Belum cukup kolom yang memenuhi syarat untuk matriks ini.</p>;
  }

  const flat = values.flat().filter((v): v is number => v !== null && Number.isFinite(v));
  const maxAbs = Math.max(1, ...flat.map((v) => Math.abs(v)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{legendText}</span>
        <div className="flex items-center gap-4">
          {directionHint && <span>{directionHint}</span>}
          <ChartDownloadButton chartRef={chartRef} filename={exportName} title={exportTitle} />
        </div>
      </div>
      <div ref={chartRef} className="border border-line overflow-auto" style={{ borderRadius: "var(--radius-md)" }}>
        <table className="border-collapse text-xs">
          <thead>
            <tr className="bg-subtle border-b border-line">
              <th className="px-3 py-2 text-left font-medium text-fg-2 sticky left-0 bg-subtle z-10">
                Kolom
              </th>
              {columns.map((col) => (
                <th key={col} className="px-2.5 py-2 text-right font-medium text-fg-2 whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {columns.map((rowCol, rIdx) => (
              <tr key={rowCol}>
                <th className="px-3 py-2 text-left font-medium text-fg-2 whitespace-nowrap sticky left-0 bg-surface border-r border-line">
                  {rowCol}
                </th>
                {columns.map((col, cIdx) => {
                  const val = values[rIdx]?.[cIdx] ?? null;
                  const mag = val === null ? 0 : Math.min(1, Math.abs(val) / maxAbs);
                  const isStrong = mag >= 0.65;
                  return (
                    <td
                      key={`${rowCol}-${col}`}
                      className="px-2.5 py-2 text-right tabular-nums whitespace-nowrap border-l border-line/50"
                      style={{
                        backgroundColor:
                          val === null
                            ? "var(--subtle)"
                            : `color-mix(in srgb, var(--fg) ${Math.round(mag * 78)}%, var(--surface))`,
                        color: isStrong ? "var(--inverse-fg)" : "var(--fg)",
                      }}
                      title={`${rowCol} × ${col}: ${val === null ? "—" : val.toFixed(3)}`}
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
    </div>
  );
}
