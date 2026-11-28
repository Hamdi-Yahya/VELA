import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Download, FileText, Printer, SlidersHorizontal } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatBytes, formatInt, formatNumber, formatPercent } from "../../lib/format";
import { summarizeQuality } from "../../lib/summary";

type SectionKey = "identity" | "quality" | "stats" | "ml" | "research" | "gaps";

const SECTION_META: { key: SectionKey; label: string; desc: string }[] = [
  { key: "identity", label: "Identitas & Skor Data", desc: "Ringkasan dimensi, memori & kesiapan" },
  { key: "quality", label: "Diagnosis Kualitas", desc: "Temuan masalah & rekomendasi perbaikan" },
  { key: "stats", label: "Statistik Kolom", desc: "Tabel mean, median, unik, & kosong" },
  { key: "ml", label: "Rekomendasi & Uji ML", desc: "Deteksi tugas & metrik evaluasi model" },
  { key: "research", label: "Pustaka Akademik", desc: "Daftar 10 paper referensi teratas" },
  { key: "gaps", label: "Research Gap", desc: "Celah penelitian yang ditandai/ditemukan" },
];

/** Halaman Laporan — kustomisasi seksi interaktif + pratinjau A4 siap cetak PDF / unduh HTML */
export default function Report() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const research = useResearchStore((s) => s.result);
  const savedGapKeys = useUiStore((s) => s.savedGapKeys);
  const addToast = useUiStore((s) => s.addToast);
  const reportRef = useRef<HTMLDivElement>(null);

  const [reportTitle, setReportTitle] = useState("");
  const [authorNote, setAuthorNote] = useState("");
  const [sections, setSections] = useState<Record<SectionKey, boolean>>({
    identity: true,
    quality: true,
    stats: true,
    ml: true,
    research: true,
    gaps: true,
  });

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Riset"
          title="Laporan"
          lead="Susun ringkasan analisis dataset, kualitas, model ML, dan pustaka dalam format siap cetak A4."
        />
        <EmptyState
          icon={<FileText size={26} />}
          title="Belum ada laporan"
          description="Analisis dataset CSV di Overview terlebih dahulu agar laporan dapat disusun."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  const summary = summarizeQuality(analysis.quality);
  const primaryTask = analysis.ml_intelligence.task_detection.primary_task;
  const totalCells = Math.max(1, analysis.profile.rows * analysis.profile.columns);
  const missingPct = (analysis.profile.missing_values / totalCells) * 100;
  const duplicatePct =
    (analysis.profile.duplicate_rows / Math.max(1, analysis.profile.rows)) * 100;
  const readinessScore = Math.max(
    0,
    Math.min(100, (100 - missingPct) * 0.65 + (100 - duplicatePct) * 0.35)
  );

  const allGaps = research?.gaps.gaps ?? [];
  const bookmarkedGaps = allGaps.filter((g) =>
    savedGapKeys.includes(`${research?.query ?? ""}::${g.title}`)
  );
  const reportGaps = bookmarkedGaps.length > 0 ? bookmarkedGaps : allGaps;

  const activeSectionCount = Object.values(sections).filter(Boolean).length;

  const toggleSection = (key: SectionKey) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllSections = (val: boolean) => {
    setSections({
      identity: val,
      quality: val,
      stats: val,
      ml: val,
      research: val,
      gaps: val,
    });
  };

  const handleDownloadHtml = () => {
    const content = reportRef.current?.innerHTML ?? "";
    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan DORA — ${reportTitle.trim() || analysis.filename}</title>
  <style>
    body { font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif; color: #0a0a0a; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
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
    addToast("Laporan HTML berhasil diunduh.", "success");
  };

  let sectionNum = 0;
  const nextNum = () => {
    sectionNum += 1;
    return sectionNum;
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-5">
        <PageHeader
          overline="Ekspor & Publikasi"
          title="Laporan Analisis"
          lead="Pilih seksi yang ingin disertakan, sesuaikan judul/catatan, lalu cetak langsung ke PDF atau unduh HTML."
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={14} />}
                onClick={handleDownloadHtml}
                disabled={activeSectionCount === 0}
              >
                Unduh HTML
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Printer size={14} />}
                onClick={() => window.print()}
                disabled={activeSectionCount === 0}
              >
                Cetak / Simpan PDF
              </Button>
            </>
          }
        />

        {/* Panel Kustomisasi Laporan */}
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={15} className="text-accent" />
              <h2 className="text-sm font-semibold text-fg">
                Kustomisasi Isi Laporan ({activeSectionCount}/{SECTION_META.length} seksi aktif)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setAllSections(true)}>
                Pilih Semua
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setSections({
                    identity: true,
                    quality: true,
                    stats: false,
                    ml: true,
                    research: false,
                    gaps: false,
                  })
                }
              >
                Ringkas Eksekutif
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {SECTION_META.map((sec) => {
              const active = sections[sec.key];
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => toggleSection(sec.key)}
                  className={[
                    "p-3 border text-left transition-all cursor-pointer flex items-start gap-2.5",
                    active
                      ? "bg-accent-soft/55 border-accent-border"
                      : "bg-surface border-line hover:border-line-hover opacity-75",
                  ].join(" ")}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <span
                    className={[
                      "w-4 h-4 mt-0.5 rounded flex items-center justify-center shrink-0 border",
                      active
                        ? "bg-accent border-accent text-accent-fg"
                        : "border-line bg-surface",
                    ].join(" ")}
                  >
                    {active && <Check size={11} strokeWidth={3} />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-fg">{sec.label}</p>
                    <p className="text-[11px] text-muted mt-0.5 leading-snug">
                      {sec.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
            <Input
              label="Judul Laporan Kustom (opsional)"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder={`Laporan Analisis — ${analysis.filename}`}
            />
            <Input
              label="Catatan Peneliti / Penulis (opsional)"
              value={authorNote}
              onChange={(e) => setAuthorNote(e.target.value)}
              placeholder="Mis. Disusun oleh Tim Riset Data — Bab 4 Metodologi"
            />
          </div>
        </Card>
      </div>

      {/* Lembar Pratinjau Laporan A4 */}
      <article
        ref={reportRef}
        className="bg-surface border border-line p-6 sm:p-10 max-w-4xl space-y-8 print:border-0 print:p-0 print:max-w-none print:shadow-none"
        style={{
          borderRadius: "var(--radius-md)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <header className="border-b-2 border-line pb-5 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
            Laporan Data Overview & Research Assistant (DORA)
          </p>
          <h1 className="text-2xl font-bold text-fg tracking-tight">
            {reportTitle.trim() || analysis.filename}
          </h1>
          <p className="text-xs text-muted">
            Dataset: <span className="font-mono">{analysis.filename}</span> · Dibuat pada{" "}
            {new Date().toLocaleString("id-ID")}
          </p>
          {authorNote.trim() && (
            <p className="text-xs text-fg-2 pt-1 italic">{authorNote.trim()}</p>
          )}
        </header>

        {activeSectionCount === 0 && (
          <p className="text-sm text-muted text-center py-8">
            Aktifkan minimal satu seksi pada panel kustomisasi di atas untuk melihat pratinjau laporan.
          </p>
        )}

        {sections.identity && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Identitas & Kesiapan Dataset
            </h2>
            <div
              className="grid grid-cols-2 sm:grid-cols-5 gap-4 border border-line p-4 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div>
                <p className="text-muted">Skor Kesiapan</p>
                <p className="text-lg font-bold text-accent tabular-nums">
                  {Math.round(readinessScore)}/100
                </p>
              </div>
              <div>
                <p className="text-muted">Jumlah Baris</p>
                <p className="text-base font-semibold tabular-nums">
                  {formatInt(analysis.profile.rows)}
                </p>
              </div>
              <div>
                <p className="text-muted">Jumlah Kolom</p>
                <p className="text-base font-semibold tabular-nums">
                  {formatInt(analysis.profile.columns)}
                </p>
              </div>
              <div>
                <p className="text-muted">Sel Kosong</p>
                <p className="text-base font-semibold tabular-nums">
                  {formatInt(analysis.profile.missing_values)}
                </p>
              </div>
              <div>
                <p className="text-muted">Ukuran Memori</p>
                <p className="text-base font-semibold tabular-nums">
                  {formatBytes(analysis.profile.memory_usage)}
                </p>
              </div>
            </div>
          </section>
        )}

        {sections.quality && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Diagnosis Kualitas Data
            </h2>
            <p className="text-sm text-fg-2">{summary.headline}</p>
            {analysis.quality.length > 0 && (
              <ul className="space-y-2 text-xs">
                {analysis.quality.map((item, idx) => (
                  <li
                    key={idx}
                    className="border border-line p-3"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="font-semibold text-fg">
                      [{item.severity.toUpperCase()}] {item.title}
                    </p>
                    <p className="text-fg-2 mt-1">{item.problem}</p>
                    {item.options[0] && (
                      <p className="text-muted mt-1">
                        Saran: {item.options[0]}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {sections.stats && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Ringkasan Statistik Kolom
            </h2>
            <div
              className="overflow-x-auto border border-line"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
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
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatPercent(col.missing_percentage)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatInt(col.unique_count)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatNumber(col.mean)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatNumber(col.median)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sections.ml && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Rekomendasi & Uji Machine Learning
            </h2>
            {primaryTask && (
              <p className="text-xs text-fg-2">
                Tugas terdeteksi:{" "}
                <strong className="text-fg">
                  {primaryTask.label || primaryTask.task}
                </strong>
                {primaryTask.target ? ` (target: ${primaryTask.target})` : ""}.
              </p>
            )}
            {mlEvaluation?.evaluation.results.length ? (
              <div
                className="overflow-x-auto border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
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
                        <td className="px-3 py-2 font-medium">
                          {r.method || r.method_id}
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {Object.entries(r.metrics || {})
                            .map(
                              ([k, v]) =>
                                `${k}: ${typeof v === "number" ? formatNumber(v, 3) : v}`
                            )
                            .join(" · ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="list-disc list-inside text-xs text-fg-2 space-y-1">
                {analysis.ml_intelligence.recommendation.recommendations
                  .slice(0, 5)
                  .map((r) => (
                    <li key={r.method_id}>
                      <strong className="text-fg">{r.method}</strong>:{" "}
                      {r.description}
                    </li>
                  ))}
              </ul>
            )}
          </section>
        )}

        {sections.research && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Referensi Akademik
            </h2>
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

        {sections.gaps && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Research Gap{" "}
              {bookmarkedGaps.length > 0 ? "(Ditandai)" : "(Teridentifikasi)"}
            </h2>
            {reportGaps.length > 0 ? (
              <ul className="space-y-2 text-xs">
                {reportGaps.map((g, idx) => (
                  <li
                    key={idx}
                    className="border border-line p-3"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="font-semibold text-fg">{g.title}</p>
                    <p className="text-fg-2 mt-1 leading-relaxed">
                      {g.description}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">
                Belum ada research gap yang ditemukan atau ditandai. Cari pustaka di halaman Riset terlebih dahulu.
              </p>
            )}
          </section>
        )}
      </article>
    </div>
  );
}
