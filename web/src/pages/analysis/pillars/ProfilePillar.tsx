import { useMemo, useState } from "react";
import { BarChart2 } from "lucide-react";
import Card from "../../../components/ui/Card";
import DataTable, { type DataColumn } from "../../../components/ui/DataTable";
import Disclosure from "../../../components/ui/Disclosure";
import EmptyState from "../../../components/ui/EmptyState";
import { Input, Select } from "../../../components/ui/Input";
import ScoreBar from "../../../components/ui/ScoreBar";
import StatusBadge from "../../../components/ui/StatusBadge";
import Term from "../../../components/ui/Term";
import { MonochromeBarChart } from "../../../components/charts/MonochromeCharts";
import { formatInt, formatNumber, formatPercent } from "../../../lib/format";
import type { ColumnStat, DatasetAnalysis } from "../../../lib/types";

interface ProfilePillarProps {
  activeTab: "statistik" | "distribusi" | "fingerprint";
  analysis: DatasetAnalysis;
  statSearch: string;
  onStatSearchChange: (q: string) => void;
}

/** Pilar 2 Analisis VELA: Profil & Sebaran (Statistik Deskriptif, Sebaran Nilai, Fingerprint) */
export default function ProfilePillar({
  activeTab,
  analysis,
  statSearch,
  onStatSearchChange,
}: ProfilePillarProps) {
  const [showAdvancedStats, setShowAdvancedStats] = useState(false);
  const [selectedDistCol, setSelectedDistCol] = useState("");

  const filteredStats = useMemo(() => {
    const q = statSearch.trim().toLowerCase();
    return q
      ? analysis.statistics.filter((s) => s.column.toLowerCase().includes(q))
      : analysis.statistics;
  }, [analysis.statistics, statSearch]);

  const statColumns = useMemo<DataColumn<ColumnStat>[]>(() => {
    const base: DataColumn<ColumnStat>[] = [
      {
        id: "column",
        accessorKey: "column",
        header: "Kolom",
        cell: (row) => (
          <span className="font-mono text-xs font-medium text-fg">
            {row.column}
          </span>
        ),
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

  if (activeTab === "statistik") {
    return (
      <div className="space-y-4 vela-panel-enter">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <Input
              value={statSearch}
              onChange={(e) => onStatSearchChange(e.target.value)}
              placeholder="Cari kolom statistik…"
              aria-label="Cari kolom statistik"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-fg-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showAdvancedStats}
              onChange={(e) => setShowAdvancedStats(e.target.checked)}
              className="accent-empiris"
            />
            Tampilkan Std, Q1, Q3, <Term id="skewness">Skewness</Term>
          </label>
        </div>
        <DataTable data={filteredStats} columns={statColumns} maxHeight={460} />
      </div>
    );
  }

  if (activeTab === "distribusi") {
    const distList = analysis.distributions;
    if (distList.length === 0) {
      return (
        <EmptyState
          icon={<BarChart2 size={24} strokeWidth={1.5} />}
          title="Belum ada sebaran nilai yang bisa ditampilkan"
          description="Semua kolom pada dataset ini kosong atau tidak memiliki nilai valid untuk dihitung sebarannya."
        />
      );
    }

    const activeDist =
      distList.find((d) => d.column === selectedDistCol) ?? distList[0] ?? null;
    const distTotal = activeDist
      ? activeDist.bins.reduce((sum, b) => sum + b.count, 0)
      : 0;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-start vela-panel-enter">
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-fg font-mono">
                {activeDist?.column ?? "—"}
              </h3>
              <p className="text-xs text-muted">
                {activeDist?.kind === "numeric"
                  ? "Numerik (10 rentang)"
                  : "Kategori (teratas)"}{" "}
                · {formatInt(distTotal)} nilai ·{" "}
                {formatInt(activeDist?.missing ?? 0)} kosong
              </p>
            </div>
            <div className="w-56">
              <Select
                aria-label="Pilih kolom sebaran nilai"
                value={activeDist?.column ?? ""}
                onChange={(e) => setSelectedDistCol(e.target.value)}
                options={distList.map((d) => ({
                  value: d.column,
                  label: d.column,
                }))}
              />
            </div>
          </div>

          {activeDist && (
            <>
              {(() => {
                const colStat = analysis.statistics.find(
                  (s) => s.column === activeDist.column
                );
                const topBin = [...activeDist.bins].sort(
                  (a, b) => b.count - a.count
                )[0];
                return (
                  <div
                    className="p-3 bg-subtle border border-line text-[13px] text-fg-2 leading-relaxed"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <strong className="text-fg">
                      Ringkasan ({activeDist.column}):
                    </strong>{" "}
                    {activeDist.kind === "numeric" &&
                    colStat?.mean !== undefined &&
                    colStat.mean !== null ? (
                      <>
                        Sebagian besar nilai berada di rentang{" "}
                        <strong className="text-fg">
                          {topBin?.label ?? "—"}
                        </strong>{" "}
                        ({formatInt(topBin?.count ?? 0)} data). Rata-rata{" "}
                        <strong className="text-fg tabular-nums">
                          {formatNumber(colStat.mean)}
                        </strong>{" "}
                        dan median{" "}
                        <strong className="text-fg tabular-nums">
                          {formatNumber(colStat.median)}
                        </strong>
                        .
                        {colStat.skewness !== undefined &&
                        colStat.skewness !== null &&
                        Math.abs(colStat.skewness) >= 0.75
                          ? colStat.skewness > 0
                            ? " Sebaran miring ke kanan."
                            : " Sebaran miring ke kiri."
                          : " Sebaran cukup seimbang."}
                      </>
                    ) : (
                      <>
                        Kategori terbanyak adalah{" "}
                        <strong className="text-fg">
                          {topBin?.label ?? "—"}
                        </strong>{" "}
                        ({formatInt(topBin?.count ?? 0)} data,{" "}
                        {distTotal
                          ? formatPercent(
                              ((topBin?.count ?? 0) / distTotal) * 100
                            )
                          : "0%"}
                        ).
                      </>
                    )}
                  </div>
                );
              })()}

              <MonochromeBarChart
                data={activeDist.bins.map((b) => ({
                  label: b.label,
                  value: b.count,
                }))}
                valueLabel="Frekuensi"
                height={260}
                exportName={`distribusi_${activeDist.column}`}
                exportTitle={`Sebaran Nilai — ${activeDist.column}`}
              />

              <Disclosure
                expandLabel="Lihat rincian proporsi per rentang"
                collapseLabel="Sembunyikan rincian"
                storageKey="analysis-dist"
              >
                <div className="space-y-2 border-t border-line pt-3">
                  {activeDist.bins.map((bin) => (
                    <div key={bin.label} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-fg truncate max-w-[65%]">
                          {bin.label}
                        </span>
                        <span className="tabular-nums text-muted">
                          {formatInt(bin.count)} (
                          {distTotal
                            ? formatPercent((bin.count / distTotal) * 100)
                            : "0%"}
                          )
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
          )}
        </Card>

        <Card padding="md" className="space-y-3 max-h-[600px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-fg">Semua kolom</h3>
            <span className="text-xs text-muted">
              {formatInt(distList.length)} kolom
            </span>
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
                    isSelected
                      ? "bg-empiris-bg text-fg font-semibold"
                      : "hover:bg-subtle/60",
                  ].join(" ")}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-fg truncate">
                      {item.column}
                    </p>
                    <p className="text-[11px] text-muted">
                      {item.kind === "numeric"
                        ? "10 bin"
                        : `${item.bins.length} kategori`}
                      {topBin ? ` · puncak: ${topBin.label}` : ""}
                    </p>
                  </div>
                  <span className="text-[11px] text-muted tabular-nums shrink-0">
                    {item.missing > 0
                      ? `${formatInt(item.missing)} kosong`
                      : "lengkap"}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    );
  }

  /* activeTab === "fingerprint" */
  const signature = analysis.fingerprint.representation.column_signature ?? [];
  const fpChars = Object.entries(
    analysis.fingerprint.representation.characteristics ?? {}
  ).filter(([, v]) => typeof v !== "object" || v === null);
  const fpCats = Object.entries(
    analysis.fingerprint.representation.categories ?? {}
  ).filter(([, v]) => typeof v !== "object" || v === null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start vela-panel-enter">
      <Card padding="lg" className="space-y-4 text-xs">
        <h3 className="text-sm font-semibold text-fg">Identitas Dataset</h3>
        <div>
          <p className="text-muted">Hash SHA-256</p>
          <p className="font-mono text-fg break-all mt-0.5">
            {analysis.fingerprint.hash || "—"}
          </p>
        </div>
        {analysis.fingerprint.representation.target_candidates?.length ? (
          <div>
            <p className="text-muted mb-1.5">Kandidat kolom target</p>
            <div className="flex flex-wrap gap-1.5">
              {analysis.fingerprint.representation.target_candidates.map(
                (t) => (
                  <StatusBadge
                    key={t}
                    kind="empiris"
                    label={`target: ${t}`}
                  />
                )
              )}
            </div>
          </div>
        ) : null}
        {analysis.fingerprint.representation.keywords?.length ? (
          <div>
            <p className="text-muted mb-1.5">Kata kunci topik</p>
            <div className="flex flex-wrap gap-1.5">
              {analysis.fingerprint.representation.keywords.map((kw) => (
                <span
                  key={kw}
                  className="px-2 py-0.5 bg-subtle border border-line"
                  style={{ borderRadius: 999 }}
                >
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
          <span className="text-muted">Identifier &amp; kandidat target</span>
        </div>
        {signature.length > 0 ? (
          <ul className="divide-y divide-line">
            {signature.slice(0, 40).map((col) => (
              <li
                key={col.name}
                className="py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-mono font-medium text-fg">
                  {col.name}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {col.semantic_type && (
                    <StatusBadge kind="info" label={col.semantic_type} />
                  )}
                  {col.potential_id && (
                    <StatusBadge kind="warning" label="identifier" />
                  )}
                  {col.target_candidate && (
                    <StatusBadge kind="good" label="target" />
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Tidak ada kolom bertanda khusus.</p>
        )}
      </Card>
    </div>
  );
}
