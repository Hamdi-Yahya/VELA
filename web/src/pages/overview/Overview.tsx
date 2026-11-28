import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart2,
  BookOpen,
  CheckCircle2,
  Code2,
  CopyX,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  History,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Dropzone from "../../components/ui/Dropzone";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Metric from "../../components/ui/Metric";
import ProgressBar from "../../components/ui/ProgressBar";
import LoadingSteps, { type LoadingStep } from "../../components/ui/LoadingSteps";
import StatusBadge from "../../components/ui/StatusBadge";
import StepIndicator from "../../components/ui/StepIndicator";
import ScoreBar, { HealthGauge } from "../../components/ui/ScoreBar";
import ErrorState from "../../components/ui/ErrorState";
import Term from "../../components/ui/Term";
import { analyzeDataset } from "../../lib/api/upload";
import { useQuickClean } from "../../lib/hooks/useQuickClean";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatBytes, formatInt, formatPercent } from "../../lib/format";
import { confidenceLabel, summarizeQuality } from "../../lib/summary";
import { localDb, useLiveQuery, type DatasetVersionEntry } from "../../lib/local/db";
import { previewAnalysis } from "../../dev/preview";
import type { DatasetAnalysis } from "../../lib/types";
import type { UploadProgress } from "../../lib/types.extra";

const WORKFLOW_STEPS = [
  {
    step: 1,
    title: "Unggah & Audit Otomatis",
    desc: "Baca struktur kolom, tipe data, sel kosong, duplikat, dan anomali dalam hitungan detik.",
    target: "/dataset",
    icon: <Database size={16} />,
  },
  {
    step: 2,
    title: "Eksplorasi & Grafik Interaktif",
    desc: "Bandingkan distribusi, korelasi, box plot, dan 16 uji statistik inferensial dengan penjelasan awam.",
    target: "/analisis/visualisasi",
    icon: <BarChart2 size={16} />,
  },
  {
    step: 3,
    title: "Rekomendasi & Uji ML",
    desc: "Deteksi tugas (klasifikasi, regresi, clustering) dan uji beberapa model secara otomatis.",
    target: "/ml",
    icon: <Cpu size={16} />,
  },
  {
    step: 4,
    title: "Pustaka, Gap & Laporan PDF",
    desc: "Cari literatur terindeks SINTA, temukan celah riset, lalu ekspor laporan siap cetak.",
    target: "/riset",
    icon: <BookOpen size={16} />,
  },
];

/** Halaman Overview — Onboarding interaktif & Bento Grid kesehatan dataset aktif */
export default function Overview() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const cleanReport = useDatasetStore((s) => s.cleanReport);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const analyzedAt = useDatasetStore((s) => s.analyzedAt);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const clearDataset = useDatasetStore((s) => s.clear);
  const research = useResearchStore((s) => s.result);
  const addToast = useUiStore((s) => s.addToast);

  const {
    runQuickClean,
    downloadActiveCsv,
    cleaningStrategy,
    isCleaning,
    phase: cleanPhase,
    cleanError,
  } = useQuickClean();

  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [phase, setPhase] = useState<"idle" | "upload" | "analyze">("idle");
  const [error, setError] = useState<string | null>(null);
  const [selectedStep, setSelectedStep] = useState<number>(1);

  const recentVersions = useLiveQuery(
    () => localDb.datasetVersions.orderBy("createdAt").reverse().limit(4).toArray(),
    [],
    [] as DatasetVersionEntry[]
  );

  const runAnalysis = async (file: File) => {
    setError(null);
    setBusy(true);
    setUploadPct(0);
    setPhase("upload");
    try {
      const result = await analyzeDataset<DatasetAnalysis>(
        file.name,
        file,
        (p: UploadProgress) => {
          setUploadPct(p.percent);
          if (p.percent >= 100) setPhase("analyze");
        }
      );
      setPhase("analyze");
      setDataset(result, file);
      addToast(`Dataset ${result.filename} selesai dianalisis.`, "success", {
        action: { label: "Buka Analisis", onClick: () => navigate("/analisis") },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menganalisis dataset.");
    } finally {
      setBusy(false);
      setPhase("idle");
    }
  };

  const handleLoadSample = async () => {
    setError(null);
    try {
      const res = await fetch("/samples/student_performance_sample.csv");
      if (!res.ok) throw new Error("offline");
      const text = await res.text();
      const sampleFile = new File([text], "student_performance_sample.csv", {
        type: "text/csv",
      });
      await runAnalysis(sampleFile);
    } catch {
      // Fallback mulus ke data pratinjau lokal jika backend belum aktif
      setDataset(previewAnalysis);
      addToast("Data contoh interaktif dimuat dalam mode pratinjau instan.", "success", {
        action: { label: "Lihat Analisis", onClick: () => navigate("/analisis") },
      });
    }
  };

  const handleRestoreVersion = async (entry: DatasetVersionEntry) => {
    const file = new File(
      [entry.csvText],
      `${entry.sourceName.replace(/\.csv$/i, "")}_bersih.csv`,
      { type: "text/csv" }
    );
    await runAnalysis(file);
  };

  const loadingSteps: LoadingStep[] = [
    {
      label: "Mengunggah file CSV ke server",
      status: phase === "upload" ? "active" : phase === "analyze" ? "done" : "pending",
    },
    {
      label: "Membaca struktur, statistik, dan kualitas data",
      status: phase === "analyze" ? "active" : "pending",
      detail:
        phase === "analyze"
          ? "Menghitung korelasi, outlier, distribusi, dan kandidat ML…"
          : undefined,
    },
  ];

  /* ============================================================================
   * MODE 1: BELUM ADA DATASET — INTERACTIVE ONBOARDING WORKSPACE
   * ============================================================================ */
  if (!analysis) {
    const currentStepInfo =
      WORKFLOW_STEPS.find((s) => s.step === selectedStep) ?? WORKFLOW_STEPS[0];

    return (
      <div className="space-y-8">
        <PageHeader
          overline="DORA Data Studio"
          title="Kenali kualitas & potensi data kamu dalam hitungan menit"
          lead="Unggah dataset CSV untuk memeriksa nilai kosong, duplikat, visualisasi interaktif, rekomendasi machine learning, hingga literatur ilmiah terkait."
        />

        {/* Workspace Grid: Dropzone besar di kiri + Mulai Cepat di kanan */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-6 items-start">
          <div className="space-y-4">
            <Dropzone
              onFile={runAnalysis}
              accept=".csv"
              maxSizeMB={10}
              disabled={busy}
              previewBeforeSubmit
              onLoadSample={handleLoadSample}
              sampleLabel="Coba Data Contoh"
              headline="Seret & lepaskan file CSV kamu di sini"
              hint="Format CSV · Maksimal 10 MB · File diproses sementara dan tidak disimpan permanen di server"
            />

            {busy && (
              <Card padding="md" tone="accent" aria-live="polite" className="animate-fade-in">
                <div className="space-y-4">
                  <ProgressBar
                    value={phase === "analyze" ? 100 : uploadPct}
                    label={
                      phase === "analyze"
                        ? "Menganalisis isi dataset…"
                        : "Mengunggah file CSV…"
                    }
                  />
                  <LoadingSteps steps={loadingSteps} />
                </div>
              </Card>
            )}

            {error && (
              <ErrorState
                title="Dataset belum dapat diproses"
                reason={error}
                onRetry={() => setError(null)}
              />
            )}
          </div>

          {/* Panel Mulai Cepat */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
                Mulai Cepat
              </h2>
              <span className="text-[11px] text-muted">Pilih jalur tercepat</span>
            </div>

            <div className="grid grid-cols-1 gap-3 stagger-children">
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={busy}
                className="interactive-card p-4 text-left flex items-start gap-3.5 cursor-pointer disabled:opacity-50"
              >
                <div
                  className="w-9 h-9 flex items-center justify-center bg-accent-soft border border-accent-border text-accent shrink-0"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Sparkles size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-fg">
                      Muat Dataset Contoh Interaktif
                    </p>
                    <ArrowRight size={14} className="text-accent shrink-0" />
                  </div>
                  <p className="text-xs text-muted mt-0.5 leading-relaxed">
                    Coba langsung seluruh grafik, <Term id="missing">nilai kosong</Term>, dan ML memakai data performa mahasiswa (18.420 baris).
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate("/cari-dataset")}
                className="interactive-card p-4 text-left flex items-start gap-3.5 cursor-pointer"
              >
                <div
                  className="w-9 h-9 flex items-center justify-center bg-subtle border border-line text-fg-2 shrink-0"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Search size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-fg">
                      Cari Dataset Publik
                    </p>
                    <ArrowRight size={14} className="text-muted shrink-0" />
                  </div>
                  <p className="text-xs text-muted mt-0.5 leading-relaxed">
                    Telusuri ribuan dataset riset dari Kaggle, Hugging Face, Zenodo, dan OpenML.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate("/editor")}
                className="interactive-card p-4 text-left flex items-start gap-3.5 cursor-pointer"
              >
                <div
                  className="w-9 h-9 flex items-center justify-center bg-subtle border border-line text-fg-2 shrink-0"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Code2 size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-fg">
                      Buka Editor Python Lokal
                    </p>
                    <ArrowRight size={14} className="text-muted shrink-0" />
                  </div>
                  <p className="text-xs text-muted mt-0.5 leading-relaxed">
                    Jalankan Pandas & NumPy langsung di browser tanpa instalasi tambahan.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Pratinjau alur kerja 4 langkah interaktif */}
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">
                Pratinjau Alur Kerja 4 Langkah DORA
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Klik setiap langkah untuk melihat apa yang akan kamu dapatkan dari dataset kamu.
              </p>
            </div>
            <span className="text-[11px] font-mono text-accent bg-accent-soft px-2.5 py-1 rounded-full">
              Langkah {selectedStep} / 4
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {WORKFLOW_STEPS.map((item) => {
              const active = item.step === selectedStep;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setSelectedStep(item.step)}
                  className={[
                    "p-3.5 border text-left transition-all cursor-pointer",
                    active
                      ? "bg-accent-soft/60 border-accent-border shadow-[var(--shadow-xs)]"
                      : "bg-surface border-line hover:border-line-hover hover:bg-subtle/60",
                  ].join(" ")}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={[
                        "w-6 h-6 text-[11px] font-bold rounded-full inline-flex items-center justify-center",
                        active
                          ? "bg-accent text-accent-fg"
                          : "bg-subtle text-muted border border-line",
                      ].join(" ")}
                    >
                      {item.step}
                    </span>
                    <span className={active ? "text-accent" : "text-muted"}>
                      {item.icon}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-fg">{item.title}</p>
                </button>
              );
            })}
          </div>

          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-subtle/65 border border-line"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <p className="text-xs sm:text-sm text-fg-2 leading-relaxed">
              <strong className="text-fg">{currentStepInfo.title}:</strong>{" "}
              {currentStepInfo.desc}
            </p>
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowRight size={13} />}
              onClick={() => navigate(currentStepInfo.target)}
              className="shrink-0"
            >
              Lihat Halaman
            </Button>
          </div>
        </Card>

        {/* Riwayat dataset bersih lokal (IndexedDB) */}
        {recentVersions.length > 0 && (
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={15} className="text-accent" />
                <h2 className="text-sm font-semibold text-fg">
                  Riwayat dataset bersih lokal
                </h2>
              </div>
              <span className="text-xs text-muted">Tersimpan di browser ini</span>
            </div>
            <div className="divide-y divide-line border-t border-line">
              {recentVersions.map((ver) => (
                <div
                  key={ver.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-fg truncate">
                      {ver.sourceName}
                    </p>
                    <p className="text-xs text-muted tabular-nums mt-0.5">
                      Strategi:{" "}
                      {ver.strategy === "impute"
                        ? "Isi nilai kosong"
                        : ver.strategy === "drop_duplicates"
                          ? "Hapus duplikat"
                          : "Hapus baris kosong"}{" "}
                      · {formatInt(ver.report.rows_after)} baris ·{" "}
                      {new Date(ver.createdAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RotateCcw size={13} />}
                    onClick={() => handleRestoreVersion(ver)}
                    disabled={busy}
                  >
                    Pulihkan
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    );
  }

  /* ============================================================================
   * MODE 2: DATASET AKTIF — INTERACTIVE BENTO STUDIO DASHBOARD
   * ============================================================================ */
  const summary = summarizeQuality(analysis.quality);
  const missingCells = analysis.profile.missing_values;
  const totalCells = Math.max(1, analysis.profile.rows * analysis.profile.columns);
  const missingPct = (missingCells / totalCells) * 100;
  const duplicatePct =
    (analysis.profile.duplicate_rows / Math.max(1, analysis.profile.rows)) * 100;
  const readinessScore = Math.max(
    0,
    Math.min(100, (100 - missingPct) * 0.65 + (100 - duplicatePct) * 0.35)
  );
  const primaryTask = analysis.ml_intelligence.task_detection.primary_task;
  const topMethod = analysis.ml_intelligence.recommendation.recommendations[0];
  const colTotal = Math.max(
    1,
    analysis.profile.numeric_columns +
      analysis.profile.categorical_columns +
      analysis.profile.datetime_columns
  );

  const nextSteps = [
    {
      title: "Eksplorasi Grafik",
      desc: "Lihat distribusi, korelasi, dan uji statistik",
      to: "/analisis/visualisasi",
      icon: <BarChart2 size={16} />,
      done: false,
    },
    {
      title: "ML Intelligence",
      desc: mlEvaluation
        ? `Evaluasi selesai (${mlEvaluation.best_method?.method ?? "siap"})`
        : primaryTask
          ? `Terdeteksi: ${primaryTask.label || primaryTask.task}`
          : "Uji rekomendasi model otomatis",
      to: "/ml",
      icon: <Cpu size={16} />,
      done: !!mlEvaluation,
    },
    {
      title: "Cari Pustaka & Gap",
      desc: research
        ? `${formatInt(research.papers.length)} paper & ${formatInt(research.gaps.gaps.length)} celah riset`
        : "Cocokkan dataset dengan jurnal ilmiah",
      to: "/riset",
      icon: <BookOpen size={16} />,
      done: !!research,
    },
    {
      title: "Susun Laporan PDF",
      desc: "Kustomisasi seksi laporan lalu cetak",
      to: "/laporan",
      icon: <FileText size={16} />,
      done: false,
    },
  ];

  return (
    <div className="space-y-7">
      <PageHeader
        overline="Dataset Aktif"
        title={analysis.filename}
        meta={`Diperiksa ${analyzedAt ?? "baru saja"} · ${formatInt(analysis.profile.rows)} baris · ${formatInt(analysis.profile.columns)} kolom`}
        actions={
          <>
            {sourceFile && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={13} />}
                onClick={downloadActiveCsv}
                disabled={isCleaning}
              >
                Unduh CSV
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={clearDataset}>
              Ganti dataset
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<FileText size={13} />}
              onClick={() => navigate("/laporan")}
            >
              Buat laporan
            </Button>
          </>
        }
      />

      {/* Bento Hero: Health Gauge + Headline + Progress Breakdown */}
      <Card
        padding="lg"
        tone={
          summary.criticalCount > 0
            ? "critical"
            : summary.warningCount > 0
              ? "warning"
              : "good"
        }
      >
        <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
          <HealthGauge
            score={readinessScore}
            label="Kesiapan Data"
          />

          <div className="flex-1 min-w-0 space-y-4 w-full">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    kind={
                      summary.criticalCount > 0
                        ? "critical"
                        : summary.warningCount > 0
                          ? "warning"
                          : "good"
                    }
                    label={
                      summary.criticalCount > 0
                        ? `${summary.criticalCount} Masalah Kritis`
                        : summary.warningCount > 0
                          ? `${summary.warningCount} Perlu Dicek`
                          : "Siap Analisis"
                    }
                  />
                  {cleanReport && (
                    <StatusBadge kind="good" label="Baru dibersihkan" />
                  )}
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-fg leading-snug pt-0.5">
                  {summary.headline}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <ScoreBar
                label="Kelengkapan sel (non-kosong)"
                value={100 - missingPct}
                tone={missingPct > 10 ? "warning" : "good"}
                tooltip={`${formatInt(totalCells - missingCells)} dari ${formatInt(totalCells)} sel terisi penuh.`}
              />
              <ScoreBar
                label="Keunikan baris (non-duplikat)"
                value={100 - duplicatePct}
                tone={duplicatePct > 5 ? "warning" : "accent"}
                tooltip={`${formatInt(analysis.profile.rows - analysis.profile.duplicate_rows)} baris unik dari total ${formatInt(analysis.profile.rows)} baris.`}
              />
            </div>

            <StepIndicator
              steps={[
                { label: "Unggah data", done: true, onClick: () => navigate("/dataset") },
                {
                  label: "Periksa kualitas",
                  done: summary.criticalCount === 0,
                  active: summary.criticalCount > 0,
                  meta: `${analysis.quality.length} temuan`,
                  onClick: () => navigate("/analisis/diagnosis"),
                },
                {
                  label: "Uji metode ML",
                  done: !!mlEvaluation,
                  meta: mlEvaluation ? "Sudah diuji" : "Estimasi",
                  onClick: () => navigate("/ml"),
                },
                {
                  label: "Pustaka & laporan",
                  done: !!research,
                  onClick: () => navigate("/riset"),
                },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Interactive KPI Bento Row — klik untuk lompat ke detail */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 stagger-children">
        <button
          type="button"
          onClick={() => navigate("/dataset")}
          className="interactive-card p-4 text-left cursor-pointer"
        >
          <Metric
            icon={<Layers size={13} />}
            value={formatInt(analysis.profile.rows)}
            label="Baris"
            sub="Lihat pratinjau tabel →"
            tooltip="Jumlah catatan (record) yang berhasil dibaca dari file CSV."
            delta={
              cleanReport && cleanReport.rows_dropped > 0
                ? { label: `-${formatInt(cleanReport.rows_dropped)}`, neutral: true }
                : undefined
            }
          />
        </button>

        <button
          type="button"
          onClick={() => navigate("/analisis/statistik")}
          className="interactive-card p-4 text-left cursor-pointer"
        >
          <Metric
            icon={<FileSpreadsheet size={13} />}
            value={formatInt(analysis.profile.columns)}
            label="Kolom"
            sub={`${analysis.profile.numeric_columns} angka · ${analysis.profile.categorical_columns} kat.`}
            tooltip="Total fitur/variabel dalam dataset. Klik untuk membuka statistik per kolom."
          />
        </button>

        <button
          type="button"
          onClick={() => navigate("/analisis/kosong")}
          className="interactive-card p-4 text-left cursor-pointer"
        >
          <Metric
            value={formatPercent(missingPct)}
            label="Sel kosong"
            sub={`${formatInt(missingCells)} sel →`}
            accent={missingCells > 0}
            tooltip="Persentase sel yang kosong (NaN). Klik untuk melihat kolom terdampak."
            delta={
              cleanReport && cleanReport.missing_before > cleanReport.missing_after
                ? {
                    label: `-${formatInt(cleanReport.missing_before - cleanReport.missing_after)}`,
                    positive: true,
                  }
                : undefined
            }
          />
        </button>

        <button
          type="button"
          onClick={() => navigate("/analisis/duplikat")}
          className="interactive-card p-4 text-left cursor-pointer"
        >
          <Metric
            value={formatInt(analysis.profile.duplicate_rows)}
            label="Duplikat"
            sub={analysis.profile.duplicate_rows > 0 ? "Klik untuk inspeksi →" : "Tidak ada duplikat"}
            tooltip="Baris yang seluruh nilainya identik dengan baris lain."
            delta={
              cleanReport &&
              (cleanReport.duplicates_before ?? 0) > (cleanReport.duplicates_after ?? 0)
                ? {
                    label: `-${formatInt((cleanReport.duplicates_before ?? 0) - (cleanReport.duplicates_after ?? 0))}`,
                    positive: true,
                  }
                : undefined
            }
          />
        </button>

        <Card padding="sm" className="col-span-2 sm:col-span-1">
          <Metric
            icon={<HardDrive size={13} />}
            value={formatBytes(analysis.profile.memory_usage)}
            label="Memori"
            sub="Estimasi RAM tabel"
            tooltip="Perkiraan ukuran memori dataset saat dimuat ke DataFrame."
          />
        </Card>
      </section>

      {/* Main Bento Row: Daftar Masalah dengan Perbaiki Otomatis + ML Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Temuan Kualitas & Perbaikan Otomatis
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Perbaiki masalah utama dengan pratinjau dampak langsung & analisis ulang otomatis.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowRight size={13} />}
              onClick={() => navigate("/analisis/diagnosis")}
            >
              Semua ({analysis.quality.length})
            </Button>
          </div>

          {cleanError && <ErrorState title="Pembersihan gagal" reason={cleanError} />}

          {analysis.quality.length === 0 ? (
            <div className="flex items-center gap-3 p-4 bg-good-bg/60 border border-good-border text-sm text-fg" style={{ borderRadius: "var(--radius-sm)" }}>
              <CheckCircle2 size={18} className="text-good shrink-0" />
              <span>Tidak ada masalah kualitas data yang menonjol. Dataset siap dimodelkan!</span>
            </div>
          ) : (
            <ul className="space-y-3">
              {analysis.quality.slice(0, 4).map((item, idx) => {
                const isMissing = item.category === "missing_values" && missingCells > 0;
                const isDup = item.category === "duplicates" && analysis.profile.duplicate_rows > 0;
                return (
                  <li
                    key={idx}
                    className="p-3.5 border border-line bg-subtle/35 space-y-2.5"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-fg">{item.title}</p>
                        <p className="text-xs text-fg-2 leading-relaxed mt-0.5">
                          {item.problem}
                        </p>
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
                              ? "Cek"
                              : "Info"
                        }
                      />
                    </div>

                    {/* Pratinjau dampak & tombol Perbaiki Otomatis */}
                    {sourceFile && isMissing && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/80">
                        <span className="text-[11px] text-muted">
                          Dampak: <strong className="text-fg">+{formatInt(missingCells)} sel terisi</strong> (baris tetap {formatInt(analysis.profile.rows)})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="primary"
                            size="sm"
                            icon={<Wand2 size={12} />}
                            loading={isCleaning && cleaningStrategy === "impute"}
                            disabled={isCleaning}
                            onClick={() => void runQuickClean("impute")}
                          >
                            {cleanPhase === "analyzing" && cleaningStrategy === "impute"
                              ? "Menganalisis…"
                              : "Perbaiki Otomatis"}
                          </Button>
                          <Button
                            variant="danger-outline"
                            size="sm"
                            icon={<Trash2 size={12} />}
                            loading={isCleaning && cleaningStrategy === "drop_rows"}
                            disabled={isCleaning}
                            onClick={() => void runQuickClean("drop_rows")}
                          >
                            Hapus Baris
                          </Button>
                        </div>
                      </div>
                    )}

                    {sourceFile && isDup && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/80">
                        <span className="text-[11px] text-muted">
                          Dampak: <strong className="text-fg">-{formatInt(analysis.profile.duplicate_rows)} baris ganda</strong> (sisa {formatInt(analysis.profile.rows - analysis.profile.duplicate_rows)})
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
                            ? "Menganalisis…"
                            : "Perbaiki Otomatis"}
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {cleanReport && (
            <div
              className="border border-good-border bg-good-bg/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <span className="text-fg">
                Terakhir dibersihkan:{" "}
                <strong>
                  {cleanReport.strategy === "drop_duplicates"
                    ? `${formatInt(cleanReport.rows_dropped)} duplikat dihapus`
                    : cleanReport.strategy === "impute"
                      ? `${formatInt(cleanReport.cells_imputed)} sel diisi`
                      : `${formatInt(cleanReport.rows_dropped)} baris kosong dihapus`}
                </strong>{" "}
                · Baris {formatInt(cleanReport.rows_before)} → {formatInt(cleanReport.rows_after)}
              </span>
              <button
                type="button"
                onClick={() => navigate("/dataset")}
                className="font-semibold text-accent hover:underline cursor-pointer"
              >
                Bandingkan Sebelum/Sesudah →
              </button>
            </div>
          )}
        </Card>

        {/* Right column: ML summary + Column composition */}
        <div className="space-y-6">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-fg">
                Arah Machine Learning
              </h2>
              <Cpu size={16} className="text-accent" />
            </div>

            {primaryTask ? (
              <div className="space-y-3">
                <div
                  className="p-3 bg-accent-soft/50 border border-accent-border"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <p className="text-sm font-semibold text-fg">
                    {primaryTask.label || primaryTask.task}
                    {primaryTask.target && (
                      <span className="ml-1.5 font-mono text-xs text-accent">
                        → {primaryTask.target}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-fg-2 mt-0.5">
                    {confidenceLabel(primaryTask.score)}
                  </p>
                </div>

                {primaryTask.reasons?.length ? (
                  <ul className="list-disc list-inside text-xs text-fg-2 space-y-1">
                    {primaryTask.reasons.slice(0, 3).map((reason, i) => (
                      <li key={i}>{reason}</li>
                    ))}
                  </ul>
                ) : null}

                {topMethod && (
                  <div className="pt-2 border-t border-line space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Rekomendasi teratas
                    </p>
                    <ScoreBar
                      value={topMethod.score ?? 0}
                      label={topMethod.method}
                      tone="accent"
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-fg-2">
                {analysis.ml_intelligence.task_detection.message ||
                  "Belum ada tugas ML yang terdeteksi otomatis."}
              </p>
            )}

            <div className="pt-2 border-t border-line">
              <Button
                variant="secondary"
                size="sm"
                icon={<ArrowRight size={13} />}
                onClick={() => navigate("/ml")}
              >
                Buka ML Intelligence
              </Button>
            </div>
          </Card>

          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-fg">Komposisi jenis kolom</h2>
              <span className="text-xs text-muted tabular-nums">
                Total {formatInt(analysis.profile.columns)}
              </span>
            </div>
            <div
              className="h-3 w-full bg-subtle flex overflow-hidden rounded-full"
              role="img"
              aria-label="Komposisi kolom numerik, kategori, dan tanggal"
            >
              <div
                style={{
                  width: `${(analysis.profile.numeric_columns / colTotal) * 100}%`,
                  background: "var(--chart-1)",
                }}
                title={`Angka: ${analysis.profile.numeric_columns}`}
              />
              <div
                style={{
                  width: `${(analysis.profile.categorical_columns / colTotal) * 100}%`,
                  background: "var(--chart-2)",
                }}
                title={`Kategori: ${analysis.profile.categorical_columns}`}
              />
              <div
                style={{
                  width: `${(analysis.profile.datetime_columns / colTotal) * 100}%`,
                  background: "var(--chart-3)",
                }}
                title={`Tanggal: ${analysis.profile.datetime_columns}`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-fg-2 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--chart-1)" }} />
                Angka ({analysis.profile.numeric_columns})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--chart-2)" }} />
                Kategori ({analysis.profile.categorical_columns})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--chart-3)" }} />
                Tanggal ({analysis.profile.datetime_columns})
              </span>
            </div>
          </Card>
        </div>
      </div>

      {/* Guided Next-Step Cards */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
          Langkah Selanjutnya
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 stagger-children">
          {nextSteps.map((step) => (
            <button
              key={step.to}
              type="button"
              onClick={() => navigate(step.to)}
              className="interactive-card p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={[
                    "w-8 h-8 flex items-center justify-center border",
                    step.done
                      ? "bg-good-bg border-good-border text-good"
                      : "bg-accent-soft border-accent-border text-accent",
                  ].join(" ")}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  {step.icon}
                </div>
                {step.done ? (
                  <CheckCircle2 size={15} className="text-good" />
                ) : (
                  <ArrowRight size={14} className="text-muted" />
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-fg">{step.title}</p>
                <p className="text-xs text-muted mt-0.5 leading-snug">{step.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
