import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Download,
  FileText,
  Printer,
  Server,
  SlidersHorizontal,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import {
  formatBytes,
  formatInt,
  formatNumber,
  formatPercent,
} from "../../lib/format";
import { summarizeQuality } from "../../lib/summary";
import { generateAcademicDatasetNarrative } from "../../lib/academicExplainer";
import { formatCitationApa } from "../../lib/citations";
import { generateServerReport } from "../../lib/api/reports";

type SectionKey =
  | "identity"
  | "narrative"
  | "quality"
  | "stats"
  | "ml"
  | "research"
  | "gaps";

const SECTION_META: { key: SectionKey; label: string; desc: string }[] = [
  {
    key: "identity",
    label: "Identitas & skor data",
    desc: "Ringkasan dimensi, memori, dan kesiapan",
  },
  {
    key: "narrative",
    label: "Narasi metodologis",
    desc: "6 paragraf interpretasi akademik dataset",
  },
  {
    key: "quality",
    label: "Diagnosis kualitas",
    desc: "Temuan masalah dan rekomendasi perbaikan",
  },
  {
    key: "stats",
    label: "Statistik kolom",
    desc: "Tabel mean, median, nilai unik, dan kosong",
  },
  {
    key: "ml",
    label: "Rekomendasi & uji ML",
    desc: "Deteksi tugas dan metrik evaluasi model",
  },
  {
    key: "research",
    label: "Daftar pustaka (APA)",
    desc: "Referensi tersimpan atau 10 paper teratas",
  },
  {
    key: "gaps",
    label: "Research gap",
    desc: "Celah penelitian yang ditandai atau ditemukan",
  },
];

/** Halaman Laporan A4 VELA — sinkron dengan Keranjang Sitasi & Narasi Akademik (master.md §15.9) */
export default function Report() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const research = useResearchStore((s) => s.result);
  const savedGapKeys = useUiStore((s) => s.savedGapKeys);
  const savedPapers = useUiStore((s) => s.savedPapers);
  const addToast = useUiStore((s) => s.addToast);
  const reportRef = useRef<HTMLDivElement>(null);

  const [reportTitle, setReportTitle] = useState("");
  const [authorNote, setAuthorNote] = useState("");
  const [generatingServer, setGeneratingServer] = useState(false);
  const [sections, setSections] = useState<Record<SectionKey, boolean>>({
    identity: true,
    narrative: true,
    quality: true,
    stats: true,
    ml: true,
    research: true,
    gaps: true,
  });

  if (!analysis) {
    return (
      <div className="space-y-6 vela-panel-enter">
        <PageHeader
          overline="Eksplorasi Literatur · Laporan"
          compass="literatur"
          title="Laporan Riset Siap Cetak"
          lead="Susun ringkasan analisis dataset, narasi metodologis, model ML, serta daftar pustaka APA dalam format A4 siap cetak PDF."
        />
        <EmptyState
          icon={<FileText size={24} />}
          title="Belum ada dataset untuk disusun laporannya"
          description="Analisis dataset di halaman Overview terlebih dahulu agar laporan terstruktur dapat disusun."
          action={{ label: "Ke Overview", onClick: () => navigate("/workspace") }}
        />
      </div>
    );
  }

  const qualityList = analysis.quality ?? [];
  const statistics = analysis.statistics ?? [];
  const recommendations =
    analysis.ml_intelligence?.recommendation?.recommendations ?? [];
  const summary = summarizeQuality(qualityList);
  const academicParagraphs = generateAcademicDatasetNarrative(analysis);
  const primaryTask = analysis.ml_intelligence?.task_detection?.primary_task;
  const rows = analysis.profile?.rows ?? 0;
  const cols = analysis.profile?.columns ?? 0;
  const missingVal = analysis.profile?.missing_values ?? 0;
  const dupRows = analysis.profile?.duplicate_rows ?? 0;

  const totalCells = Math.max(1, rows * cols);
  const missingPct = (missingVal / totalCells) * 100;
  const duplicatePct = (dupRows / Math.max(1, rows)) * 100;
  const readinessScore = Math.max(
    0,
    Math.min(100, (100 - missingPct) * 0.65 + (100 - duplicatePct) * 0.35)
  );

  const allGaps = research?.gaps?.gaps ?? [];
  const bookmarkedGaps = allGaps.filter((g) =>
    savedGapKeys.includes(`${research?.query ?? ""}::${g.title}`)
  );
  const reportGaps = bookmarkedGaps.length > 0 ? bookmarkedGaps : allGaps;
  const evalResults = mlEvaluation?.evaluation?.results ?? [];

  const activeSectionCount = Object.values(sections).filter(Boolean).length;

  const toggleSection = (key: SectionKey) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllSections = (val: boolean) => {
    setSections({
      identity: val,
      narrative: val,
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
  <title>Laporan VELA : ${reportTitle.trim() || analysis.filename}</title>
  <style>
    body { font-family: "Inter", "Plus Jakarta Sans", system-ui, sans-serif; color: #181512; background: #ffffff; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.6; }
    h1, h2, h3 { margin-top: 24px; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
    th, td { border: 1px solid #e6dfd6; padding: 8px 10px; text-align: left; }
    th { background: #f4f0ea; }
    .meta { color: #70665e; font-size: 13px; }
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

  const handleDownloadServerReport = async () => {
    setGeneratingServer(true);
    try {
      const res = await generateServerReport({
        dataset_name: reportTitle.trim() || analysis.filename,
        analysis_data: analysis as unknown as Record<string, unknown>,
        ml_data: (mlEvaluation ?? undefined) as unknown as
          | Record<string, unknown>
          | undefined,
        research_data: (research ?? undefined) as unknown as
          | Record<string, unknown>
          | undefined,
        ai_synthesis: academicParagraphs.join("\n\n"),
        metadata: {
          title: reportTitle.trim() || analysis.filename,
          author_note: authorNote.trim(),
          active_sections: Object.entries(sections)
            .filter(([, on]) => on)
            .map(([k]) => k),
        },
      });
      const blob = new Blob([res.html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
      addToast(
        `Laporan server Desktop (${formatBytes(res.size_bytes)}) berhasil diunduh.`,
        "success"
      );
    } catch (err) {
      addToast(
        err instanceof Error
          ? err.message
          : "Gagal menghasilkan laporan via engine server Desktop.",
        "error"
      );
    } finally {
      setGeneratingServer(false);
    }
  };

  let sectionNum = 0;
  const nextNum = () => {
    sectionNum += 1;
    return sectionNum;
  };

  return (
    <div className="space-y-6 vela-panel-enter">
      <div className="print:hidden space-y-5">
        <PageHeader
          overline="Eksplorasi Literatur · Laporan"
          compass="literatur"
          title="Laporan Riset"
          lead="Pilih bagian yang ingin disertakan, sesuaikan judul atau catatan peneliti, lalu cetak ke PDF atau unduh HTML."
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                loading={generatingServer}
                icon={<Server size={14} />}
                onClick={() => void handleDownloadServerReport()}
                disabled={activeSectionCount === 0}
              >
                Laporan Server (Desktop Engine)
              </Button>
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
              <SlidersHorizontal size={15} className="text-literatur" />
              <h2 className="text-sm font-semibold text-fg">
                Pilih isi laporan ({activeSectionCount}/{SECTION_META.length}{" "}
                bagian aktif)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAllSections(true)}
              >
                Pilih semua
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setSections({
                    identity: true,
                    narrative: true,
                    quality: true,
                    stats: false,
                    ml: true,
                    research: savedPapers.length > 0,
                    gaps: false,
                  })
                }
              >
                Ringkas eksekutif
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {SECTION_META.map((sec) => {
              const active = sections[sec.key];
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => toggleSection(sec.key)}
                  className={[
                    "p-3 border text-left transition-colors cursor-pointer flex items-start gap-2.5",
                    active
                      ? "bg-literatur-bg/60 border-literatur-border"
                      : "bg-surface border-line hover:border-fg/35",
                  ].join(" ")}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <span
                    className={[
                      "w-4 h-4 mt-0.5 flex items-center justify-center shrink-0 border",
                      active
                        ? "bg-literatur-vivid border-literatur-vivid text-white"
                        : "border-line bg-surface",
                    ].join(" ")}
                    style={{ borderRadius: "4px" }}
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
              label="Judul laporan kustom (opsional)"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder={`Laporan Analisis — ${analysis.filename}`}
            />
            <Input
              label="Catatan peneliti / penulis (opsional)"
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
        className="bg-surface border border-line p-6 sm:p-10 max-w-4xl space-y-8 print:border-0 print:p-0 print:max-w-none"
        style={{
          borderRadius: "var(--radius-md)",
          boxShadow: "var(--card-shadow)",
        }}
      >
        <header className="border-b border-line pb-5 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted flex items-center gap-2">
            <img
              src="/vela-mark.png"
              alt=""
              className="w-5 h-5 object-contain rounded-[4px] bg-[#0e0c0b] p-[2.5px]"
            />
            Laporan Visual Exploration &amp; Literature Assistant (VELA)
          </p>
          <h1 className="text-2xl font-bold text-fg tracking-tight">
            {reportTitle.trim() || analysis.filename}
          </h1>
          <p className="text-xs text-muted">
            Dataset: <span className="font-mono">{analysis.filename}</span> ·
            Dibuat pada {new Date().toLocaleString("id-ID")}
          </p>
          {authorNote.trim() && (
            <p className="text-xs text-fg-2 pt-1 italic">{authorNote.trim()}</p>
          )}
        </header>

        {activeSectionCount === 0 && (
          <p className="text-sm text-muted text-center py-8">
            Aktifkan minimal satu bagian di atas untuk melihat pratinjau
            laporan.
          </p>
        )}

        {sections.identity && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Identitas &amp; kesiapan dataset
            </h2>
            <div
              className="grid grid-cols-2 sm:grid-cols-5 gap-4 border border-line p-4 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div>
                <p className="text-muted">Skor kesiapan</p>
                <p className="text-lg font-bold text-fg tabular-nums">
                  {Math.round(readinessScore)}/100
                </p>
              </div>
              <div>
                <p className="text-muted">Jumlah baris</p>
                <p className="text-base font-semibold text-fg tabular-nums">
                  {formatInt(rows)}
                </p>
              </div>
              <div>
                <p className="text-muted">Jumlah kolom</p>
                <p className="text-base font-semibold text-fg tabular-nums">
                  {formatInt(cols)}
                </p>
              </div>
              <div>
                <p className="text-muted">Sel kosong</p>
                <p className="text-base font-semibold text-fg tabular-nums">
                  {formatInt(missingVal)}
                </p>
              </div>
              <div>
                <p className="text-muted">Ukuran memori</p>
                <p className="text-base font-semibold text-fg tabular-nums">
                  {formatBytes(analysis.profile?.memory_usage)}
                </p>
              </div>
            </div>
          </section>
        )}

        {sections.narrative && (
          <section className="space-y-2.5 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Narasi metodologis &amp; interpretasi akademik
            </h2>
            <div className="space-y-2.5 text-xs text-fg-2 leading-relaxed text-justify">
              {academicParagraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </section>
        )}

        {sections.quality && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Diagnosis kualitas data
            </h2>
            <p className="text-sm text-fg-2">{summary.headline}</p>
            {qualityList.length > 0 && (
              <ul className="space-y-2 text-xs">
                {qualityList.map((item, idx) => (
                  <li
                    key={idx}
                    className="border border-line p-3"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="font-semibold text-fg">
                      [{(item.severity ?? "info").toUpperCase()}] {item.title}
                    </p>
                    <p className="text-fg-2 mt-1">{item.problem}</p>
                    {item.options?.[0] && (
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
              {nextNum()}. Ringkasan statistik kolom
            </h2>
            {statistics.length > 0 ? (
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
                    {statistics.slice(0, 40).map((col) => (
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
            ) : (
              <p className="text-xs text-muted">
                Statistik kolom tidak tersedia untuk dataset ini.
              </p>
            )}
          </section>
        )}

        {sections.ml && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Rekomendasi &amp; uji Machine Learning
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
            {evalResults.length > 0 ? (
              <div
                className="overflow-x-auto border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-subtle border-b border-line">
                    <tr>
                      <th className="px-3 py-2 text-left">
                        Metode (hasil uji nyata)
                      </th>
                      <th className="px-3 py-2 text-left">Metrik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {evalResults.map((r) => (
                      <tr key={r.method_id}>
                        <td className="px-3 py-2 font-medium">
                          {r.method || r.method_id}
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {Object.entries(r.metrics || {})
                            .map(([k, v]) => {
                              if (typeof v !== "number") return `${k}: ${v}`;
                              const isPct =
                                k === "accuracy" ||
                                k === "f1_score" ||
                                k === "precision" ||
                                k === "recall" ||
                                k === "anomaly_ratio" ||
                                k === "mape";
                              return `${k}: ${formatNumber(v, isPct ? 2 : 3)}${isPct ? "%" : ""}`;
                            })
                            .join(" · ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : recommendations.length > 0 ? (
              <ul className="list-disc list-inside text-xs text-fg-2 space-y-1">
                {recommendations.slice(0, 5).map((r) => (
                  <li key={r.method_id}>
                    <strong className="text-fg">{r.method}</strong>:{" "}
                    {r.description}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">
                Belum ada rekomendasi model yang tersedia.
              </p>
            )}
          </section>
        )}

        {sections.research && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Daftar pustaka akademik{" "}
              {savedPapers.length > 0 ? "(kurasi peneliti)" : ""}
            </h2>
            {savedPapers.length > 0 ? (
              <ol className="list-decimal list-inside space-y-2 text-xs text-fg-2 leading-relaxed">
                {savedPapers.map((entry) => (
                  <li key={entry.key}>
                    <span>{formatCitationApa(entry.paper)}</span>
                    {entry.sintaRank && (
                      <span className="font-semibold text-fg">
                        {" "}
                        [SINTA {entry.sintaRank.replace(/^S/i, "")}]
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            ) : (research?.papers?.length ?? 0) > 0 ? (
              <ol className="list-decimal list-inside space-y-2 text-xs text-fg-2 leading-relaxed">
                {research!.papers.slice(0, 10).map((p, idx) => (
                  <li key={idx}>{formatCitationApa(p)}</li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-muted">
                Belum ada referensi tersimpan atau pencarian pustaka pada sesi
                ini.
              </p>
            )}
          </section>
        )}

        {sections.gaps && (
          <section className="space-y-3 print-avoid-break">
            <h2 className="text-base font-bold text-fg">
              {nextNum()}. Research gap{" "}
              {bookmarkedGaps.length > 0 ? "(ditandai)" : "(teridentifikasi)"}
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
                Belum ada research gap yang ditemukan atau ditandai. Cari
                pustaka di halaman Pustaka terlebih dahulu.
              </p>
            )}
          </section>
        )}
      </article>
    </div>
  );
}
