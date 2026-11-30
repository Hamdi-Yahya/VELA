import { useMemo, useRef, useState } from "react";
import { Download, Image as ImageIcon, Info, Table as TableIcon, BarChart3, X } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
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

type ChartTone = "empiris" | "literatur" | "neutral";

function resolveSeriesColor(tone: ChartTone = "empiris"): string {
  if (tone === "literatur") return "var(--literatur-vivid)";
  if (tone === "neutral") return "var(--fg)";
  return "var(--empiris-vivid)";
}

const TOOLTIP_STYLE: React.CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "10px",
  boxShadow: "var(--popover-shadow)",
  fontSize: "12px",
  color: "var(--fg)",
  fontVariantNumeric: "tabular-nums",
  padding: "8px 12px",
};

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
  thresholds?: number[];
  interactiveControls?: boolean;
  allowPercentToggle?: boolean;
  tone?: ChartTone;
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
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => void handlePng()}
        className="vela-pressable inline-flex items-center gap-1 px-2.5 py-1 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-fg/30 disabled:opacity-40 cursor-pointer"
        style={{ borderRadius: "var(--radius-xs)" }}
        title="Unduh grafik sebagai PNG"
      >
        <ImageIcon size={12} strokeWidth={1.6} />
        <span>{busy ? "Menyiapkan…" : "PNG"}</span>
      </button>
      {allowSvg && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => downloadChartAsSvg(chartRef.current, filename, title)}
          className="vela-pressable inline-flex items-center gap-1 px-2.5 py-1 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-fg/30 disabled:opacity-40 cursor-pointer"
          style={{ borderRadius: "var(--radius-xs)" }}
          title="Unduh grafik vektor standar publikasi (SVG)"
        >
          <Download size={12} strokeWidth={1.6} />
          <span>SVG</span>
        </button>
      )}
    </div>
  );
}

/**
 * Grafik batang presisi VELA dengan palet Dual-Compass, garis ambang,
 * label langsung <= 12 batang, tooltip mengambang, dan toggle "Lihat sebagai tabel".
 */
export function MonochromeBarChart({
  data,
  valueLabel = "Jumlah",
  height = 260,
  horizontal = false,
  exportName = "grafik_batang",
  exportTitle,
  thresholds,
  interactiveControls = true,
  allowPercentToggle = true,
  tone = "empiris",
  onBarClick,
}: MonochromeBarChartProps) {
  const [asTable, setAsTable] = useState(false);
  const [asPercent, setAsPercent] = useState(false);
  const [topN, setTopN] = useState<"all" | 5 | 10>("all");
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const seriesColor = resolveSeriesColor(tone);

  const safeData = useMemo(
    () =>
      (Array.isArray(data) ? data : [])
        .filter(
          (d) => d && typeof d.label === "string" && Number.isFinite(Number(d.value))
        )
        .map((d) => ({ label: d.label, value: Number(d.value) })),
    [data]
  );

  const totalSum = useMemo(
    () => safeData.reduce((acc, d) => acc + d.value, 0),
    [safeData]
  );

  const hasNegative = useMemo(
    () => safeData.some((d) => d.value < 0),
    [safeData]
  );

  const isAlreadyPercent = valueLabel.includes("%");
  const canShowPercent = allowPercentToggle && !isAlreadyPercent && !hasNegative && totalSum > 0;

  const displayData = useMemo(() => {
    const sliced = topN === "all" ? safeData : safeData.slice(0, topN);
    if (!asPercent || !canShowPercent) return sliced;
    return sliced.map((d) => ({
      ...d,
      value: Number(((d.value / totalSum) * 100).toFixed(2)),
    }));
  }, [safeData, topN, asPercent, canShowPercent, totalSum]);

  const selectedItem = useMemo(
    () => safeData.find((d) => d.label === selectedLabel) ?? null,
    [safeData, selectedLabel]
  );

  if (!safeData.length) {
    return <p className="text-[13px] text-muted">Tidak ada data untuk grafik ini.</p>;
  }

  const activeUnitLabel = asPercent && canShowPercent ? "Persentase (%)" : valueLabel;
  const showDirectLabels = displayData.length <= 12;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {interactiveControls && safeData.length > 5 && (
            <div
              className="inline-flex items-center bg-subtle border border-line p-0.5 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {(["all", 5, 10] as const).map((n) => {
                if (n === 10 && safeData.length <= 10) return null;
                const active = topN === n;
                return (
                  <button
                    key={String(n)}
                    type="button"
                    onClick={() => setTopN(n)}
                    className={[
                      "px-2.5 py-0.5 text-xs transition-colors duration-[120ms] cursor-pointer",
                      active
                        ? "bg-surface text-fg font-semibold border border-line"
                        : "text-muted hover:text-fg border border-transparent",
                    ].join(" ")}
                    style={{
                      borderRadius: "var(--radius-xs)",
                      boxShadow: active ? "var(--card-shadow)" : undefined,
                    }}
                  >
                    {n === "all" ? `Semua (${safeData.length})` : `Top ${n}`}
                  </button>
                );
              })}
            </div>
          )}

          {interactiveControls && canShowPercent && (
            <div
              className="inline-flex items-center bg-subtle border border-line p-0.5 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <button
                type="button"
                onClick={() => setAsPercent(false)}
                className={[
                  "px-2.5 py-0.5 text-xs transition-colors duration-[120ms] cursor-pointer",
                  !asPercent
                    ? "bg-surface text-fg font-semibold border border-line"
                    : "text-muted hover:text-fg border border-transparent",
                ].join(" ")}
                style={{
                  borderRadius: "var(--radius-xs)",
                  boxShadow: !asPercent ? "var(--card-shadow)" : undefined,
                }}
              >
                Jumlah
              </button>
              <button
                type="button"
                onClick={() => setAsPercent(true)}
                className={[
                  "px-2.5 py-0.5 text-xs transition-colors duration-[120ms] cursor-pointer",
                  asPercent
                    ? "bg-surface text-fg font-semibold border border-line"
                    : "text-muted hover:text-fg border border-transparent",
                ].join(" ")}
                style={{
                  borderRadius: "var(--radius-xs)",
                  boxShadow: asPercent ? "var(--card-shadow)" : undefined,
                }}
              >
                Persen (%)
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          {!asTable && (
            <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
          )}
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            className="vela-pressable inline-flex items-center gap-1 px-2.5 py-1 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-fg/30 cursor-pointer"
            style={{ borderRadius: "var(--radius-xs)" }}
          >
            {asTable ? <BarChart3 size={12} strokeWidth={1.6} /> : <TableIcon size={12} strokeWidth={1.6} />}
            <span>{asTable ? "Grafik" : "Tabel"}</span>
          </button>
        </div>
      </div>

      {asTable ? (
        <div
          className="border border-line overflow-x-auto bg-surface"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <table className="w-full text-[13px] border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-xs text-fg-2">Label</th>
                <th className="px-3 py-2 text-right font-semibold text-xs text-fg-2">{activeUnitLabel}</th>
                {canShowPercent && (
                  <th className="px-3 py-2 text-right font-semibold text-xs text-fg-2">Porsi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {displayData.map((row) => {
                const orig = safeData.find((d) => d.label === row.label)?.value ?? row.value;
                return (
                  <tr key={row.label} className="hover:bg-subtle/60">
                    <td className="px-3 py-2 text-fg">{row.label}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-fg font-medium">
                      {asPercent && canShowPercent
                        ? `${formatNumber(row.value, 1)}%`
                        : formatNumber(row.value, 2)}
                    </td>
                    {canShowPercent && (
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
              margin={{
                top: showDirectLabels && !horizontal ? 22 : 8,
                right: showDirectLabels && horizontal ? 48 : 16,
                left: horizontal ? 12 : 0,
                bottom: 8,
              }}
            >
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
              {horizontal ? (
                <>
                  <XAxis
                    type="number"
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      asPercent || isAlreadyPercent ? `${v}%` : formatNumber(Number(v), 1)
                    }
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
                    angle={displayData.length > 6 ? -20 : 0}
                    textAnchor={displayData.length > 6 ? "end" : "middle"}
                    height={displayData.length > 6 ? 52 : 28}
                  />
                  <YAxis
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      asPercent || isAlreadyPercent ? `${v}%` : formatNumber(Number(v), 1)
                    }
                  />
                </>
              )}

              {thresholds?.map((t) => (
                <ReferenceLine
                  key={t}
                  x={horizontal ? t : undefined}
                  y={!horizontal ? t : undefined}
                  stroke="var(--literatur-vivid)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                  label={{
                    value: `${t}%`,
                    position: horizontal ? "top" : "right",
                    fill: "var(--literatur)",
                    fontSize: 10,
                  }}
                />
              ))}

              <Tooltip
                cursor={{ fill: "var(--subtle)", fillOpacity: 0.65 }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(v) => [
                  asPercent || isAlreadyPercent
                    ? `${formatNumber(Number(v), 2)}%`
                    : formatNumber(Number(v), 2),
                  activeUnitLabel,
                ]}
              />

              <Bar
                dataKey="value"
                fill={seriesColor}
                radius={horizontal ? [0, 5, 5, 0] : [5, 5, 0, 0]}
                maxBarSize={44}
                className="cursor-pointer"
                onClick={(entry) => {
                  const lbl = String((entry as { label?: string })?.label ?? "");
                  if (!lbl) return;
                  setSelectedLabel((cur) => (cur === lbl ? null : lbl));
                  const orig = safeData.find((d) => d.label === lbl);
                  if (orig && onBarClick) onBarClick(orig);
                }}
              >
                {displayData.map((entry) => {
                  const isPicked = selectedLabel === entry.label;
                  return (
                    <Cell
                      key={entry.label}
                      fill={seriesColor}
                      fillOpacity={selectedLabel && !isPicked ? 0.3 : 0.92}
                    />
                  );
                })}
                {showDirectLabels && (
                  <LabelList
                    dataKey="value"
                    position={horizontal ? "right" : "top"}
                    fill="var(--fg-2)"
                    fontSize={11}
                    fontWeight={500}
                    formatter={(v: unknown) =>
                      asPercent || isAlreadyPercent
                        ? `${formatNumber(Number(v), 1)}%`
                        : formatNumber(Number(v), 1)
                    }
                  />
                )}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {selectedItem && !asTable && (
        <div
          className="flex items-start justify-between gap-3 px-3.5 py-2.5 bg-empiris-bg/60 border border-empiris-border text-xs vela-panel-enter"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <div className="flex items-start gap-2 min-w-0">
            <Info size={14} strokeWidth={1.7} className="text-empiris shrink-0 mt-0.5" />
            <p className="text-fg-2 leading-relaxed">
              <strong className="text-fg">{selectedItem.label}</strong> bernilai{" "}
              <strong className="text-fg tabular-nums">
                {isAlreadyPercent
                  ? `${formatNumber(selectedItem.value, 2)}%`
                  : formatNumber(selectedItem.value, 2)}
              </strong>
              {!isAlreadyPercent && totalSum > 0 && (
                <>
                  {" "}
                  (setara{" "}
                  <strong className="text-fg tabular-nums">
                    {formatPercent((selectedItem.value / totalSum) * 100)}
                  </strong>{" "}
                  dari total).
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedLabel(null)}
            className="text-muted hover:text-fg p-0.5 cursor-pointer shrink-0"
            aria-label="Tutup ringkasan"
          >
            <X size={13} strokeWidth={1.6} />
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

/** Grafik garis presisi untuk tren publikasi (Literatur) atau ECDF (Empiris) */
export function MonochromeLineChart({
  data,
  valueLabel = "Jumlah",
  height = 240,
  exportName = "grafik_garis",
  exportTitle,
  tone = "literatur",
}: {
  data: LinePoint[];
  valueLabel?: string;
  height?: number;
  exportName?: string;
  exportTitle?: string;
  tone?: ChartTone;
}) {
  const [asTable, setAsTable] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);
  const seriesColor = resolveSeriesColor(tone);

  const safeData = useMemo(
    () =>
      (Array.isArray(data) ? data : [])
        .filter((d) => d && Number.isFinite(Number(d.value)))
        .map((d) => ({ label: String(d.label), value: Number(d.value) })),
    [data]
  );

  if (!safeData.length) {
    return <p className="text-[13px] text-muted">Data tren belum tersedia.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-1.5">
        {!asTable && (
          <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="vela-pressable inline-flex items-center gap-1 px-2.5 py-1 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-fg/30 cursor-pointer"
          style={{ borderRadius: "var(--radius-xs)" }}
        >
          {asTable ? <BarChart3 size={12} strokeWidth={1.6} /> : <TableIcon size={12} strokeWidth={1.6} />}
          <span>{asTable ? "Grafik" : "Tabel"}</span>
        </button>
      </div>

      {asTable ? (
        <div
          className="border border-line overflow-x-auto max-h-72 bg-surface"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <table className="w-full text-[13px] border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-xs text-fg-2">X</th>
                <th className="px-3 py-2 text-right font-semibold text-xs text-fg-2">{valueLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {safeData.map((row, idx) => (
                <tr key={`${row.label}-${idx}`} className="hover:bg-subtle/60">
                  <td className="px-3 py-2 text-fg">{row.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-fg font-medium">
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
            <LineChart data={safeData} margin={{ top: 10, right: 18, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ stroke: "var(--muted)", strokeWidth: 1, strokeDasharray: "3 3" }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(v) => [formatNumber(Number(v), 3), valueLabel]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={seriesColor}
                strokeWidth={2.25}
                dot={safeData.length <= 30 ? { r: 3, fill: "var(--surface)", stroke: seriesColor, strokeWidth: 2 } : false}
                activeDot={{ r: 5, fill: seriesColor, stroke: "var(--surface)", strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Grafik kurva densitas (KDE) presisi VELA */
export function MonochromeDensityChart({
  points,
  xLabel = "Nilai",
  height = 260,
  exportName = "grafik_densitas",
  exportTitle,
  tone = "empiris",
}: {
  points: Array<{ x: number; y: number }>;
  xLabel?: string;
  height?: number;
  exportName?: string;
  exportTitle?: string;
  tone?: ChartTone;
}) {
  const [asTable, setAsTable] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);
  const seriesColor = resolveSeriesColor(tone);

  const safePoints = useMemo(
    () =>
      (Array.isArray(points) ? points : []).filter(
        (p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))
      ),
    [points]
  );

  if (!safePoints.length) {
    return <p className="text-[13px] text-muted">Data densitas belum tersedia.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-1.5">
        {!asTable && (
          <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="vela-pressable inline-flex items-center gap-1 px-2.5 py-1 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-fg/30 cursor-pointer"
          style={{ borderRadius: "var(--radius-xs)" }}
        >
          {asTable ? <BarChart3 size={12} strokeWidth={1.6} /> : <TableIcon size={12} strokeWidth={1.6} />}
          <span>{asTable ? "Grafik" : "Tabel"}</span>
        </button>
      </div>

      {asTable ? (
        <div
          className="border border-line overflow-x-auto max-h-72 bg-surface"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <table className="w-full text-[13px] border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-xs text-fg-2">{xLabel}</th>
                <th className="px-3 py-2 text-right font-semibold text-xs text-fg-2">Densitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle tabular-nums">
              {safePoints.slice(0, 60).map((p, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-1.5 text-fg">{formatNumber(p.x, 3)}</td>
                  <td className="px-3 py-1.5 text-right text-fg">{formatNumber(p.y, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={safePoints} margin={{ top: 10, right: 16, left: 4, bottom: 18 }}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="x"
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatNumber(Number(v), 1)}
                label={{ value: xLabel, position: "insideBottom", offset: -10, fill: "var(--muted)", fontSize: 11 }}
              />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ stroke: "var(--muted)", strokeWidth: 1, strokeDasharray: "3 3" }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(v) => [formatNumber(Number(v), 4), "Densitas"]}
                labelFormatter={(l) => `${xLabel}: ${formatNumber(Number(l), 3)}`}
              />
              <Area
                type="monotone"
                dataKey="y"
                stroke={seriesColor}
                strokeWidth={2.2}
                fill={seriesColor}
                fillOpacity={0.14}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Scatter Plot & Q-Q Plot presisi VELA dengan garis referensi regresi putus-putus */
export function MonochromeScatterChart({
  points,
  xLabel = "X",
  yLabel = "Y",
  referenceFit,
  height = 280,
  exportName = "grafik_scatter",
  exportTitle,
  tone = "empiris",
}: {
  points: Array<{ x: number; y: number }>;
  xLabel?: string;
  yLabel?: string;
  referenceFit?: { slope: number; intercept: number };
  height?: number;
  exportName?: string;
  exportTitle?: string;
  tone?: ChartTone;
}) {
  const [asTable, setAsTable] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);
  const seriesColor = resolveSeriesColor(tone);

  const safePoints = useMemo(
    () =>
      (Array.isArray(points) ? points : []).filter(
        (p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))
      ),
    [points]
  );

  if (!safePoints.length) {
    return <p className="text-[13px] text-muted">Tidak ada titik untuk ditampilkan.</p>;
  }

  const minX = Math.min(...safePoints.map((p) => p.x));
  const maxX = Math.max(...safePoints.map((p) => p.x));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span className="tabular-nums font-medium">{formatInt(safePoints.length)} titik sampel</span>
        <div className="flex items-center gap-1.5">
          {!asTable && (
            <ChartExportButtons chartRef={chartRef} filename={exportName} title={exportTitle} />
          )}
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            className="vela-pressable inline-flex items-center gap-1 px-2.5 py-1 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-fg/30 cursor-pointer"
            style={{ borderRadius: "var(--radius-xs)" }}
          >
            {asTable ? <BarChart3 size={12} strokeWidth={1.6} /> : <TableIcon size={12} strokeWidth={1.6} />}
            <span>{asTable ? "Grafik" : "Tabel"}</span>
          </button>
        </div>
      </div>

      {asTable ? (
        <div
          className="border border-line overflow-x-auto max-h-72 bg-surface"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <table className="w-full text-[13px] border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-xs text-fg-2">{xLabel}</th>
                <th className="px-3 py-2 text-right font-semibold text-xs text-fg-2">{yLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle tabular-nums">
              {safePoints.slice(0, 80).map((p, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-1.5 text-fg">{formatNumber(p.x, 3)}</td>
                  <td className="px-3 py-1.5 text-right text-fg">{formatNumber(p.y, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chartRef} style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 18, left: 4, bottom: 20 }}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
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
                cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }}
                contentStyle={TOOLTIP_STYLE}
              />
              {referenceFit &&
                Number.isFinite(referenceFit.slope) &&
                Number.isFinite(referenceFit.intercept) && (
                  <ReferenceLine
                    segment={[
                      { x: minX, y: referenceFit.slope * minX + referenceFit.intercept },
                      { x: maxX, y: referenceFit.slope * maxX + referenceFit.intercept },
                    ]}
                    stroke="var(--literatur-vivid)"
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                  />
                )}
              <Scatter data={safePoints} fill={seriesColor} fillOpacity={0.72} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Box Plot horizontal SVG presisi VELA dengan penjelasan klik */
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

  const safeBoxes = useMemo(
    () =>
      (Array.isArray(boxes) ? boxes : [])
        .filter(
          (b) =>
            b &&
            Number.isFinite(Number(b.min)) &&
            Number.isFinite(Number(b.max)) &&
            Number.isFinite(Number(b.q1)) &&
            Number.isFinite(Number(b.median)) &&
            Number.isFinite(Number(b.q3))
        )
        .map((b) => ({
          ...b,
          outliers: Array.isArray(b.outliers)
            ? b.outliers.filter((v) => Number.isFinite(Number(v)))
            : [],
        })),
    [boxes]
  );

  if (!safeBoxes.length) {
    return <p className="text-[13px] text-muted">Tidak ada data box plot yang valid.</p>;
  }

  const allValues = safeBoxes.flatMap((b) => [b.min, b.max, ...b.outliers]);
  const globalMin = Math.min(...allValues);
  const globalMax = Math.max(...allValues);
  const span = globalMax - globalMin || 1;
  const toPct = (v: number) => 6 + ((v - globalMin) / span) * 88;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-1.5">
        {!asTable && (
          <ChartExportButtons
            chartRef={chartRef}
            filename={exportName}
            title={exportTitle}
            allowSvg
          />
        )}
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="vela-pressable inline-flex items-center gap-1 px-2.5 py-1 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-fg/30 cursor-pointer"
          style={{ borderRadius: "var(--radius-xs)" }}
        >
          {asTable ? <BarChart3 size={12} strokeWidth={1.6} /> : <TableIcon size={12} strokeWidth={1.6} />}
          <span>{asTable ? "Grafik" : "Tabel"}</span>
        </button>
      </div>

      {asTable ? (
        <div
          className="border border-line overflow-x-auto bg-surface"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <table className="w-full text-[13px] border-collapse">
            <thead className="bg-subtle border-b border-line">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-semibold text-fg-2">Kelompok / Kolom</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-fg-2">N</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-fg-2">Min</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-fg-2">Q1</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-fg-2">Median</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-fg-2">Q3</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-fg-2">Max</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-fg-2">Outlier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle tabular-nums">
              {safeBoxes.map((b) => (
                <tr key={b.label} className="hover:bg-subtle/60">
                  <td className="px-3 py-2 font-medium text-fg">{b.label}</td>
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
        <div ref={chartRef} className="space-y-2.5">
          {safeBoxes.map((b) => {
            const leftMin = toPct(b.min);
            const leftQ1 = toPct(b.q1);
            const leftMed = toPct(b.median);
            const leftQ3 = toPct(b.q3);
            const leftMax = toPct(b.max);
            const isFocused = focused === b.label;
            return (
              <div
                key={b.label}
                data-boxplot-row
                data-min={b.min}
                data-q1={b.q1}
                data-median={b.median}
                data-q3={b.q3}
                data-max={b.max}
                data-outliers={b.outliers.slice(0, 30).join(",")}
                data-global-min={globalMin}
                data-global-max={globalMax}
                onClick={() => setFocused((cur) => (cur === b.label ? null : b.label))}
                className={[
                  "space-y-1.5 p-3 border transition-[border-color,background-color] duration-[130ms] cursor-pointer",
                  isFocused
                    ? "border-empiris-border bg-empiris-bg/40"
                    : "border-line/70 hover:border-line bg-surface",
                ].join(" ")}
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span data-boxplot-label className="font-semibold text-fg">
                    {b.label}
                  </span>
                  <span data-boxplot-stats className="text-muted tabular-nums">
                    Min {formatNumber(b.min)} · Q1 {formatNumber(b.q1)} · Median{" "}
                    <strong className="text-fg">{formatNumber(b.median)}</strong> · Q3{" "}
                    {formatNumber(b.q3)} · Max {formatNumber(b.max)} ({formatInt(b.count)} data)
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 12"
                  className="w-full h-9 border border-line bg-bg/60"
                  style={{ borderRadius: "var(--radius-xs)" }}
                >
                  <line x1={leftMin} y1="6" x2={leftMax} y2="6" stroke="var(--fg-2)" strokeWidth="0.5" />
                  <line x1={leftMin} y1="3.5" x2={leftMin} y2="8.5" stroke="var(--fg-2)" strokeWidth="0.6" />
                  <line x1={leftMax} y1="3.5" x2={leftMax} y2="8.5" stroke="var(--fg-2)" strokeWidth="0.6" />
                  <rect
                    x={leftQ1}
                    y="2.2"
                    width={Math.max(0.8, leftQ3 - leftQ1)}
                    height="7.6"
                    rx="0.6"
                    fill="var(--empiris-bg)"
                    stroke="var(--empiris-vivid)"
                    strokeWidth="0.65"
                  />
                  <line x1={leftMed} y1="2.2" x2={leftMed} y2="9.8" stroke="var(--empiris)" strokeWidth="1.25" />
                  {b.outliers.slice(0, 20).map((ov, oIdx) => (
                    <circle
                      key={oIdx}
                      cx={toPct(ov)}
                      cy="6"
                      r="0.95"
                      fill="var(--surface)"
                      stroke="var(--literatur-vivid)"
                      strokeWidth="0.55"
                    />
                  ))}
                </svg>
                {isFocused && (
                  <p className="text-xs text-fg-2 leading-relaxed pt-1">
                    Separuh data berada di antara{" "}
                    <strong className="text-fg">{formatNumber(b.q1)}</strong> dan{" "}
                    <strong className="text-fg">{formatNumber(b.q3)}</strong> (IQR ={" "}
                    {formatNumber(b.q3 - b.q1)}), dengan median{" "}
                    <strong className="text-fg">{formatNumber(b.median)}</strong>
                    {b.outliers.length > 0
                      ? ` serta ${formatInt(b.outliers.length)} outlier (lingkaran coral).`
                      : " tanpa outlier."}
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
    return `Kolom ${rowCol} dibandingkan dengan dirinya sendiri (selalu 1,00).`;
  }
  const abs = Math.abs(val);
  const strength =
    abs >= 0.7
      ? "kuat"
      : abs >= 0.45
        ? "sedang hingga kuat"
        : abs >= 0.2
          ? "lemah hingga sedang"
          : "sangat lemah";
  if (abs < 0.15) {
    return `Hubungan antara ${rowCol} dan ${col} sangat lemah (${formatNumber(val, 3)}): perubahan satu kolom hampir tidak diikuti kolom lain.`;
  }
  const dir =
    val > 0
      ? `searah (+): saat ${rowCol} naik, ${col} cenderung ikut naik.`
      : `berlawanan (−): saat ${rowCol} naik, ${col} cenderung turun.`;
  return `Hubungan ${strength} (${formatNumber(val, 3)}) dan ${dir}`;
}

/**
 * Heatmap korelasi Dual-Compass presisi VELA:
 * - Korelasi positif (+) memakai skala intensitas Empiris Cerulean
 * - Korelasi negatif (−) memakai skala Literatur Coral + arsir diagonal (.vela-hatch-negative) agar tetap colorblind-safe
 * - Crosshair highlight baris & kolom saat hover + penjelasan awam saat diklik
 */
export function CorrelationHeatmap({
  columns,
  values,
  legendText = "Lemah ↔ Kuat (semakin pekat berarti |nilai| semakin besar)",
  directionHint = "+ searah (biru) · − berlawanan (coral arsir)",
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

  const safeCols = Array.isArray(columns) ? columns : [];
  const safeVals = Array.isArray(values) ? values : [];

  if (!safeCols.length) {
    return (
      <p className="text-[13px] text-muted">
        Belum cukup kolom yang memenuhi syarat untuk matriks ini.
      </p>
    );
  }

  const flat = safeVals
    .flat()
    .filter((v): v is number => v !== null && Number.isFinite(Number(v)));
  const maxAbs = Math.max(1, ...flat.map((v) => Math.abs(v)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{legendText}</span>
        <div className="flex flex-wrap items-center gap-3">
          {directionHint && <span>{directionHint}</span>}
          <ChartExportButtons
            chartRef={chartRef}
            filename={exportName}
            title={exportTitle}
            allowSvg
          />
        </div>
      </div>

      <div
        ref={chartRef}
        className="border border-line overflow-auto bg-surface"
        style={{
          borderRadius: "var(--radius-md)",
          boxShadow: "var(--card-shadow)",
        }}
      >
        <table
          data-heatmap-table
          data-max-abs={maxAbs}
          className="border-collapse text-xs w-full"
        >
          <thead>
            <tr className="bg-subtle border-b border-line">
              <th className="px-3 py-2.5 text-left font-semibold text-fg-2 sticky left-0 bg-subtle z-10">
                Kolom
              </th>
              {safeCols.map((col, cIdx) => (
                <th
                  key={col}
                  className={[
                    "px-2.5 py-2.5 text-right font-mono font-medium whitespace-nowrap transition-colors",
                    hoverPos?.c === cIdx
                      ? "text-empiris font-semibold bg-empiris-bg/50"
                      : "text-fg-2",
                  ].join(" ")}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {safeCols.map((rowCol, rIdx) => (
              <tr key={rowCol}>
                <th
                  className={[
                    "px-3 py-2 text-left font-mono font-medium whitespace-nowrap sticky left-0 border-r border-line transition-colors",
                    hoverPos?.r === rIdx
                      ? "bg-empiris-bg/50 text-empiris font-semibold"
                      : "bg-surface text-fg-2",
                  ].join(" ")}
                >
                  {rowCol}
                </th>
                {safeCols.map((col, cIdx) => {
                  const rawVal = safeVals[rIdx]?.[cIdx] ?? null;
                  const val =
                    rawVal !== null && Number.isFinite(Number(rawVal))
                      ? Number(rawVal)
                      : null;
                  const mag = val === null ? 0 : Math.min(1, Math.abs(val) / maxAbs);
                  const isStrong = mag >= 0.64;
                  const isNegative = val !== null && val < 0;
                  const isSelected =
                    selectedCell?.row === rowCol && selectedCell?.col === col;
                  const tintBase = isNegative
                    ? "var(--literatur-vivid)"
                    : "var(--empiris-vivid)";

                  return (
                    <td
                      key={`${rowCol}-${col}`}
                      data-val={val === null ? "" : String(val)}
                      onMouseEnter={() => setHoverPos({ r: rIdx, c: cIdx })}
                      onMouseLeave={() => setHoverPos(null)}
                      onClick={() => {
                        setSelectedCell({ row: rowCol, col, val });
                        onCellClick?.(rowCol, col, val);
                      }}
                      className={[
                        "px-2.5 py-2 text-right tabular-nums whitespace-nowrap border-l border-line-subtle cursor-pointer transition-opacity",
                        isNegative ? "vela-hatch-negative" : "",
                        isSelected
                          ? "ring-2 ring-inset ring-line-strong font-bold"
                          : "",
                      ].join(" ")}
                      style={{
                        backgroundColor:
                          val === null
                            ? "var(--subtle)"
                            : `color-mix(in srgb, ${tintBase} ${Math.round(mag * 72)}%, var(--surface))`,
                        color: isStrong ? "#ffffff" : "var(--fg)",
                      }}
                      title={`${rowCol} × ${col}: ${val === null ? "—" : formatNumber(val, 3)}`}
                    >
                      {val === null ? "—" : formatNumber(val, 2)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedCell && (
        <div
          className="flex items-start justify-between gap-3 px-3.5 py-2.5 bg-subtle/80 border border-line text-xs vela-panel-enter"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <div className="flex items-start gap-2 min-w-0">
            <Info size={14} strokeWidth={1.7} className="text-empiris shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-fg font-mono">
                {selectedCell.row} ↔ {selectedCell.col} (
                {selectedCell.val === null ? "—" : formatNumber(selectedCell.val, 3)})
              </p>
              <p className="text-fg-2 leading-relaxed">
                {selectedCell.val === null
                  ? "Nilai hubungan tidak dapat dihitung untuk pasangan kolom ini."
                  : describeCorrelation(
                      selectedCell.row,
                      selectedCell.col,
                      selectedCell.val
                    )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCell(null)}
            className="text-muted hover:text-fg p-0.5 cursor-pointer shrink-0"
            aria-label="Tutup penjelasan sel"
          >
            <X size={13} strokeWidth={1.6} />
          </button>
        </div>
      )}
    </div>
  );
}
