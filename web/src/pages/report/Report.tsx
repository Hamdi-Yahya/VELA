import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, FileText, Printer } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Checkbox } from "../../components/ui/Input";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { formatBytes, formatInt, formatNumber, formatPercent } from "../../lib/format";
import { summarizeQuality } from "../../lib/summary";

/** Halaman Laporan — pratinjau A4 siap cetak PDF atau unduh HTML standalone */
export default function Report() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const research = useResearchStore((s) => s.result);
  const reportRef = useRef<HTMLDivElement>(null);

  const [sections, setSections] = useState({
    identity: true,
    quality: true,
    stats: true,
    ml: true,
    research: true,
  });

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Riset"
          title="Laporan"
          lead="Susun ringkasan analisis dataset, kualitas, model ML, dan pustaka dalam format siap cetak."
        />
        <EmptyState
          icon={<FileText size={28} />}
          title="Belum ada laporan"
          description="Analisis dataset CSV di Overview terlebih dahulu agar laporan dapat disusun."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  const summary = summarizeQuality(analysis.quality);
  const primaryTask = analysis.ml_intelligence.task_detection.primary_task;

  const handleDownloadHtml = () => {
    const content = reportRef.current?.innerHTML ?? "";
    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan DORA — ${analysis.filename}</title>
  <style>
    body { font-family: "Segoe UI", system-ui, sans-serif; color: #0a0a0a; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.5; }
    h1, h2, h3 { margin-top: 24px; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
    th, td { border: 1px solid #e5e5e5; padding: 8px 10px; text-align: left; }
    th { background: #f5f5f5; }
    .meta { color: #525252; font-size: 13px; }
  </style>
</head>
<body>${content}</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan_${analysis.filename.replace(/\.csv$/i, "")}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-5">
        <PageHeader
          overline="Riset"
          title="Laporan Analisis"
          lead="Pilih bagian yang ingin disertakan, lalu cetak ke PDF atau unduh sebagai HTML."
          actions={
            <>
              <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={handleDownloadHtml}>
                Unduh HTML
              </Button>
              <Button variant="primary" size="sm" icon={<Printer size={14} />} onClick={() => window.print()}>
                Cetak / Simpan PDF
              </Button>
            </>
          }
        />

        <Card padding="md" className="flex flex-wrap gap-5">
          <Checkbox
            label="Identitas Dataset"
            checked={sections.identity}
            onChange={(e) => setSections((s) => ({ ...s, identity: e.target.checked }))}
          />
          <Checkbox
            label="Ringkasan Kualitas"
            checked={sections.quality}
            onChange={(e) => setSections((s) => ({ ...s, quality: e.target.checked }))}
          />
          <Checkbox
            label="Statistik Kolom"
            checked={sections.stats}
            onChange={(e) => setSections((s) => ({ ...s, stats: e.target.checked }))}
          />
          <Checkbox
            label="Rekomendasi & Uji ML"
            checked={sections.ml}
            onChange={(e) => setSections((s) => ({ ...s, ml: e.target.checked }))}
          />
          <Checkbox
            label="Pustaka Akademik"
            checked={sections.research}
            onChange={(e) => setSections((s) => ({ ...s, research: e.target.checked }))}
          />
        </Card>
      </div>

      {/* Lembar Laporan A4 */}
      <article
        ref={reportRef}
        className="bg-surface border border-line p-6 sm:p-10 max-w-4xl space-y-8 print:border-0 print:p-0 print:max-w-none"
        style={{ borderRadius: "var(--radius-md)" }}
      >
        <header className="border-b border-line pb-5 space-y-1">
          <p className="text-xs uppercase tracking-wider text-muted">
            Laporan Data Overview & Research Assistant (DORA)
          </p>
          <h1 className="text-2xl font-semibold text-fg">{analysis.filename}</h1>
          <p className="text-xs text-muted">
            Dibuat pada {new Date().toLocaleString("id-ID")}
          </p>
        </header>

        {sections.identity && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-semibold text-fg">1. Identitas Dataset</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border border-line p-4 text-xs" style={{ borderRadius: "var(--radius-sm)" }}>
              <div>
                <p className="text-muted">Jumlah Baris</p>
                <p className="text-base font-semibold tabular-nums">{formatInt(analysis.profile.rows)}</p>
              </div>
              <div>
                <p className="text-muted">Jumlah Kolom</p>
                <p className="text-base font-semibold tabular-nums">{formatInt(analysis.profile.columns)}</p>
              </div>
              <div>
                <p className="text-muted">Sel Kosong</p>
                <p className="text-base font-semibold tabular-nums">{formatInt(analysis.profile.missing_values)}</p>
              </div>
              <div>
                <p className="text-muted">Ukuran Memori</p>
                <p className="text-base font-semibold tabular-nums">{formatBytes(analysis.profile.memory_usage)}</p>
              </div>
            </div>
          </section>
        )}

        {sections.quality && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-semibold text-fg">2. Diagnosis Kualitas Data</h2>
            <p className="text-sm text-fg-2">{summary.headline}</p>
            {analysis.quality.length > 0 && (
              <ul className="space-y-2 text-xs">
                {analysis.quality.map((item, idx) => (
                  <li key={idx} className="border border-line p-3" style={{ borderRadius: "var(--radius-sm)" }}>
                    <p className="font-semibold text-fg">
                      [{item.severity.toUpperCase()}] {item.title}
                    </p>
                    <p className="text-fg-2 mt-1">{item.problem}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {sections.stats && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-fg">3. Ringkasan Statistik Kolom</h2>
            <div className="overflow-x-auto border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
              <table className="w-full text-xs border-collapse">
                <thead className="bg-subtle border-b border-line">
                  <tr>
                    <th className="px-3 py-2 text-left">Kolom</th>
                    <th className="px-3 py-2 text-left">Tipe</th>
                    <th className="px-3 py-2 text-right">Kosong</th>
                    <th className="px-3 py-2 text-right">Unik</th>
                    <th className="px-3 py-2 text-right">Mean</th>
                    <th className="px-3 py-2 text-right">Median</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {analysis.statistics.slice(0, 40).map((col) => (
                    <tr key={col.column}>
                      <td className="px-3 py-2 font-mono">{col.column}</td>
                      <td className="px-3 py-2 text-muted">{col.dtype}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatPercent(col.missing_percentage)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatInt(col.unique_count)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatNumber(col.mean)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatNumber(col.median)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sections.ml && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-semibold text-fg">4. Rekomendasi & Uji Machine Learning</h2>
            {primaryTask && (
              <p className="text-xs text-fg-2">
                Tugas terdeteksi: <strong className="text-fg">{primaryTask.label || primaryTask.task}</strong>
                {primaryTask.target ? ` (target: ${primaryTask.target})` : ""}.
              </p>
            )}
            {mlEvaluation?.evaluation.results.length ? (
              <div className="overflow-x-auto border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-subtle border-b border-line">
                    <tr>
                      <th className="px-3 py-2 text-left">Metode (Hasil Uji Nyata)</th>
                      <th className="px-3 py-2 text-left">Metrik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {mlEvaluation.evaluation.results.map((r) => (
                      <tr key={r.method_id}>
                        <td className="px-3 py-2 font-medium">{r.method || r.method_id}</td>
                        <td className="px-3 py-2 tabular-nums">
                          {Object.entries(r.metrics || {})
                            .map(([k, v]) => `${k}: ${typeof v === "number" ? formatNumber(v, 3) : v}`)
                            .join(" · ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="list-disc list-inside text-xs text-fg-2 space-y-1">
                {analysis.ml_intelligence.recommendation.recommendations.slice(0, 5).map((r) => (
                  <li key={r.method_id}>
                    <strong className="text-fg">{r.method}</strong>: {r.description}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {sections.research && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-semibold text-fg">5. Referensi Akademik</h2>
            {research?.papers.length ? (
              <ol className="list-decimal list-inside space-y-2 text-xs text-fg-2">
                {research.papers.slice(0, 10).map((p, idx) => (
                  <li key={idx}>
                    <span className="font-medium text-fg">{p.title}</span>
                    {p.year ? ` (${p.year})` : ""}
                    {p.venue ? ` — ${p.venue}` : ""}
                    {p.doi ? ` · DOI: ${p.doi}` : ""}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-muted">
                Belum ada pencarian pustaka yang dijalankan pada sesi ini.
              </p>
            )}
          </section>
        )}
      </article>
    </div>
  );
}
