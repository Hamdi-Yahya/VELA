import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Compass,
  CopyX,
  Cpu,
  Download,
  Eye,
  FileSpreadsheet,
  FolderKanban,
  History,
  Network,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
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
import ScoreBar from "../../components/ui/ScoreBar";
import ErrorState from "../../components/ui/ErrorState";
import Term from "../../components/ui/Term";
import { ConfirmDialog, Dialog } from "../../components/ui/Dialog";
import { analyzeDataset } from "../../lib/api/upload";
import { useQuickClean } from "../../lib/hooks/useQuickClean";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatBytes, formatInt, formatPercent } from "../../lib/format";
import { confidenceLabel, summarizeQuality } from "../../lib/summary";
import {
  localDb,
  useLiveQuery,
  type DatasetVersionEntry,
} from "../../lib/local/db";
import { previewAnalysis } from "../../dev/preview";
import type { DatasetAnalysis } from "../../lib/types";
import type { UploadProgress } from "../../lib/types.extra";

const WORKFLOW_BLUEPRINT = [
  {
    step: "01",
    compass: "empiris" as const,
    title: "Cari, unduh, atau unggah dataset",
    desc: "Cari & unduh dataset publik (Hugging Face, Kaggle, OpenML, Zenodo) untuk langsung dianalisis, atau unggah file CSV/Excel/TSV/JSON milikmu di Overview.",
    to: "/cari-dataset",
    action: "Cari & unduh dataset",
  },
  {
    step: "02",
    compass: "empiris" as const,
    title: "Periksa kamus data & bersihkan",
    desc: "Tinjau struktur kolom, pratinjau spreadsheet, lalu bersihkan nilai kosong, duplikat, atau nilai 0 lewat pembersihan cepat & Studio Pembersihan Lanjutan.",
    to: "/dataset",
    action: "Buka Dataset",
  },
  {
    step: "03",
    compass: "empiris" as const,
    title: "Analisis, visualisasi & uji statistik",
    desc: "Audit 4 pilar kualitas data, buat 10 jenis grafik (unduh PNG/SVG standar publikasi), cek matriks korelasi, dan jalankan 16 uji hipotesis inferensial.",
    to: "/analisis",
    action: "Buka Analisis",
  },
  {
    step: "04",
    compass: "empiris" as const,
    title: "Uji model ML atau pipeline node",
    desc: "Deteksi tugas ML & kebocoran data otomatis, latih perbandingan model K-Fold CV, atau rangkai alur visual di Node Editor dan Editor Python.",
    to: "/ml",
    action: "Buka ML Intelligence",
  },
  {
    step: "05",
    compass: "literatur" as const,
    title: "Cari pustaka, SINTA & research gap",
    desc: "Temukan paper akademik relevan dengan dataset, verifikasi akreditasi SINTA/Scopus, ekspor sitasi BibTeX/RIS, dan petakan celah penelitian.",
    to: "/riset",
    action: "Buka Pustaka & SINTA",
  },
  {
    step: "06",
    compass: "literatur" as const,
    title: "Susun & cetak laporan akhir",
    desc: "Gabungkan profil data, narasi metodologis, metrik evaluasi ML, daftar pustaka APA, dan research gap menjadi laporan A4 siap cetak PDF atau HTML.",
    to: "/laporan",
    action: "Susun Laporan Akhir",
  },
];

/** Halaman Overview VELA — Observatory Onboarding & Active Dataset Command Center */
export default function Overview() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const cleanReport = useDatasetStore((s) => s.cleanReport);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const analyzedAt = useDatasetStore((s) => s.analyzedAt);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const clearDataset = useDatasetStore((s) => s.clear);
  const research = useResearchStore((s) => s.result);
  const addToast = useUiStore((s) => s.addToast);
  const tourSeen = useUiStore((s) => s.tourSeen);
  const startTour = useUiStore((s) => s.startTour);
  const dismissTour = useUiStore((s) => s.closeTour);
  const openProjects = useUiStore((s) => s.setProjectModalOpen);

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
  const [slowNotice, setSlowNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDropRows, setConfirmDropRows] = useState(false);
  const [replaceDialogOpen, setReplaceDialogOpen] = useState(false);
  const [confirmDeleteDataset, setConfirmDeleteDataset] = useState(false);

  // Buka otomatis dialog ganti dataset saat diarahkan lewat /?ganti=1
  useEffect(() => {
    if (searchParams.get("ganti") === "1" && analysis) {
      setReplaceDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, analysis, setSearchParams]);

  const recentVersions = useLiveQuery(
    () =>
      localDb.datasetVersions
        .orderBy("createdAt")
        .reverse()
        .limit(4)
        .toArray(),
    [],
    [] as DatasetVersionEntry[]
  );

  useEffect(() => {
    if (!busy) {
      setSlowNotice(false);
      return;
    }
    const timer = setTimeout(() => setSlowNotice(true), 10_000);
    return () => clearTimeout(timer);
  }, [busy]);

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
      setReplaceDialogOpen(false);
      addToast(`Dataset ${result.filename} selesai dianalisis.`, "success");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menganalisis dataset."
      );
    } finally {
      setBusy(false);
      setPhase("idle");
    }
  };

  const handleLoadSample = async () => {
    setError(null);
    try {
      const res = await fetch("/samples/student_performance_sample.csv");
      if (!res.ok) throw new Error("sample_missing");
      const text = await res.text();
      const sampleFile = new File([text], "student_performance_sample.csv", {
        type: "text/csv",
      });
      await runAnalysis(sampleFile);
    } catch {
      setDataset(previewAnalysis);
      addToast("Data contoh pratinjau dimuat (mode lokal).", "info");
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
      label: "Membaca dan mengunggah file dataset…",
      status:
        phase === "upload" ? "active" : phase === "analyze" ? "done" : "pending",
    },
    {
      label: "Menghitung statistik dan mengaudit kualitas data…",
      status: phase === "analyze" ? "active" : "pending",
      detail:
        phase === "analyze"
          ? "Memeriksa nilai kosong, duplikat, outlier, korelasi, dan kandidat ML."
          : undefined,
    },
  ];

  /* ==========================================================================
   * A. BELUM ADA DATASET — Precision Observatory Onboarding
   * ========================================================================== */
  if (!analysis) {
    return (
      <div className="relative space-y-8 vela-panel-enter">
        {/* Subtle Architectural Grid Backdrop behind Hero */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-x-4 sm:-inset-x-6 lg:-inset-x-9 -top-6 sm:-top-9 h-64 vela-grid-backdrop opacity-90"
        />

        {/* Editorial Hero Header */}
        <div className="relative flex flex-col gap-4 pb-6 border-b border-line">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-[3px] text-[11px] font-semibold uppercase tracking-[0.06em] border bg-surface border-line text-fg-2"
                style={{ borderRadius: 999, boxShadow: "var(--card-shadow)" }}
              >
                <span className="inline-flex items-center gap-1" aria-hidden>
                  <span className="w-1.5 h-1.5 rounded-full bg-empiris-vivid" />
                  <span className="w-1.5 h-1.5 rounded-full bg-literatur-vivid" />
                </span>
                VELA · Kompas Riset Terpadu
              </span>
              <span className="text-xs text-muted hidden sm:inline">
                Empiris × Literatur dalam satu ruang kerja
              </span>
            </div>

            <div className="flex items-center gap-2">
              {!tourSeen && (
                <>
                  <Button
                    variant="empiris"
                    size="sm"
                    icon={<Compass size={13} strokeWidth={1.7} />}
                    onClick={startTour}
                  >
                    Tur 4 langkah
                  </Button>
                  <Button variant="ghost" size="sm" onClick={dismissTour}>
                    Lewati
                  </Button>
                </>
              )}
              <Button
                variant="secondary"
                size="sm"
                icon={<FolderKanban size={13} strokeWidth={1.6} />}
                onClick={() => openProjects(true)}
                disabled={busy}
              >
                Buka proyek
              </Button>
            </div>
          </div>

          <div className="space-y-2.5 max-w-3xl">
            <h1 className="vela-display text-[28px] sm:text-[36px] leading-[1.12] font-bold text-fg">
              Navigasi data empiris &amp; literatur ilmiah dalam satu ruang kerja
            </h1>
            <p className="text-[14.5px] sm:text-[15px] leading-[1.6] text-fg-2 max-w-[64ch]">
              Audit kesiapan dataset, uji metode machine learning, hingga verifikasi jurnal terindeks SINTA dan Scopus tanpa berpindah alat.
            </p>
          </div>
        </div>

        {/* Asymmetric 12-Column Bento Workspace */}
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Smart Dropzone + Quick Actions */}
          <div className="lg:col-span-7 space-y-4">
            <Dropzone
              onFile={runAnalysis}
              maxSizeMB={10}
              disabled={busy}
              previewBeforeSubmit
              onLoadSample={handleLoadSample}
              sampleLabel="Coba data contoh"
              headline="Seret file dataset ke sini untuk memulai audit"
              hint="CSV, Excel (.xlsx/.xls), TSV, atau JSON · maks. 10 MB · deteksi sheet & pemisah otomatis"
            />

            {busy && (
              <Card padding="md" tone="empiris" aria-live="polite">
                <div className="space-y-4">
                  <ProgressBar
                    value={phase === "analyze" ? 100 : uploadPct}
                    label={
                      phase === "analyze"
                        ? "Mengaudit kualitas dan menghitung statistik…"
                        : "Membaca dan mengunggah file dataset…"
                    }
                  />
                  <LoadingSteps steps={loadingSteps} />
                  {slowNotice && (
                    <p className="text-xs text-muted border-t border-line pt-2.5">
                      Proses analisis dapat memerlukan 30–60 detik untuk file besar atau saat engine baru aktif.
                    </p>
                  )}
                </div>
              </Card>
            )}

            {error && (
              <ErrorState
                title="Dataset belum dapat diproses"
                reason={error}
                onRetry={() => setError(null)}
                altAction={{
                  label: "Coba data contoh",
                  onClick: () => void handleLoadSample(),
                }}
              />
            )}

            <Card
              padding="sm"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs text-fg-2">
                <ShieldCheck
                  size={15}
                  strokeWidth={1.7}
                  className="text-empiris shrink-0"
                />
                <span>
                  Privasi terjaga: file CSV sementara dihapus otomatis setelah profil selesai dihitung.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="empiris"
                  size="sm"
                  icon={<FileSpreadsheet size={13} strokeWidth={1.7} />}
                  onClick={handleLoadSample}
                  disabled={busy}
                >
                  Data contoh
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Search size={13} strokeWidth={1.6} />}
                  onClick={() => navigate("/cari-dataset")}
                  disabled={busy}
                >
                  Cari dataset publik
                </Button>
              </div>
            </Card>
          </div>

          {/* Right 5 cols: Dual-Compass Launch Cards */}
          <div className="lg:col-span-5 space-y-4">
            <Card padding="md" tone="empiris" interactive className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-empiris">
                  <Compass size={14} strokeWidth={1.8} />
                  Kompas 1 · Eksplorasi Empiris
                </span>
                <span className="text-[11px] font-medium text-muted">
                  Data &amp; Vision
                </span>
              </div>
              <p className="text-[13.5px] text-fg-2 leading-relaxed">
                Periksa <Term id="missing">nilai kosong</Term>,{" "}
                <Term id="duplikat">duplikat</Term>, dan{" "}
                <Term id="outlier">outlier</Term>, jalankan 16 uji statistik inferensial, lalu bangun pipeline ML visual.
              </p>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-line-subtle">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Network size={13} strokeWidth={1.6} />}
                  onClick={() => navigate("/node-editor")}
                >
                  Node Editor
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Eye size={13} strokeWidth={1.6} />}
                  onClick={() => navigate("/vision")}
                >
                  Audit Vision
                </Button>
              </div>
            </Card>

            <Card padding="md" tone="literatur" interactive className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-literatur">
                  <BookOpen size={14} strokeWidth={1.8} />
                  Kompas 2 · Eksplorasi Literatur
                </span>
                <span className="text-[11px] font-medium text-muted">
                  Siap tanpa dataset
                </span>
              </div>
              <p className="text-[13.5px] text-fg-2 leading-relaxed">
                Telusuri publikasi ilmiah lintas repositori, identifikasi{" "}
                <strong className="text-fg font-semibold">Research Gap</strong>, dan verifikasi akreditasi jurnal SINTA maupun Scopus.
              </p>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-line-subtle">
                <Button
                  variant="literatur"
                  size="sm"
                  icon={<ArrowRight size={13} strokeWidth={1.7} />}
                  onClick={() => navigate("/riset")}
                >
                  Buka Pustaka &amp; SINTA
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/riset/gap")}
                >
                  Research Gap
                </Button>
              </div>
            </Card>
          </div>
        </div>

        {/* 6-Stage Research Workflow Guide (Cari/Unduh Dataset → Laporan Akhir) */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
                Panduan langkah penggunaan VELA (01 → 06)
              </h2>
              <p className="text-xs text-fg-2 mt-0.5">
                Ikuti urutan langkah berikut dari mencari/mengunduh dataset sampai mencetak laporan riset akhir.
              </p>
            </div>
            <Button
              variant="empiris"
              size="sm"
              icon={<Search size={12} strokeWidth={1.7} />}
              onClick={() => navigate("/cari-dataset")}
            >
              Mulai dari Cari Dataset →
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {WORKFLOW_BLUEPRINT.map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => navigate(item.to)}
                className="vela-card-interactive vela-pressable group text-left bg-surface border border-line hover:border-fg/25 p-4 flex flex-col justify-between gap-3 cursor-pointer"
                style={{
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--card-shadow)",
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={[
                        "font-mono text-[11px] font-semibold px-2 py-0.5 border",
                        item.compass === "literatur"
                          ? "bg-literatur-bg text-literatur border-literatur-border"
                          : "bg-empiris-bg text-empiris border-empiris-border",
                      ].join(" ")}
                      style={{ borderRadius: 6 }}
                    >
                      Langkah {item.step}
                    </span>
                    <ArrowUpRight
                      size={14}
                      strokeWidth={1.6}
                      className="text-muted group-hover:text-fg group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-[transform,color] duration-150"
                    />
                  </div>
                  <p className="vela-heading text-[14px] font-semibold text-fg">
                    {item.title}
                  </p>
                  <p className="text-xs text-muted leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <span className="text-[11.5px] font-medium text-fg-2 group-hover:text-fg">
                  {item.action} →
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Riwayat Dataset Bersih Lokal */}
        {recentVersions.length > 0 && (
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={15} strokeWidth={1.7} className="text-empiris" />
                <h2 className="vela-heading text-sm font-semibold text-fg">
                  Lanjutkan dari riwayat dataset bersih
                </h2>
              </div>
              <span className="text-xs text-muted">Tersimpan di browser ini</span>
            </div>
            <div className="divide-y divide-line-subtle border-t border-line">
              {recentVersions.map((ver) => (
                <div
                  key={ver.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg truncate">
                      {ver.sourceName}
                    </p>
                    <p className="text-xs text-muted tabular-nums mt-0.5">
                      {ver.strategy === "impute"
                        ? "Isi nilai kosong otomatis"
                        : ver.strategy === "drop_duplicates"
                          ? "Hapus duplikat"
                          : "Hapus baris kosong"}{" "}
                      · {formatInt(ver.report?.rows_after)} baris ·{" "}
                      {new Date(ver.createdAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RotateCcw size={13} strokeWidth={1.6} />}
                    onClick={() => handleRestoreVersion(ver)}
                    disabled={busy}
                  >
                    Muat ulang
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * B. DATASET AKTIF — Executive Observatory Command Center
   * ========================================================================== */
  const summary = summarizeQuality(analysis.quality);
  const missingCells = analysis.profile.missing_values;
  const totalCells = Math.max(
    1,
    analysis.profile.rows * analysis.profile.columns
  );
  const missingPct = (missingCells / totalCells) * 100;
  const primaryTask = analysis.ml_intelligence.task_detection.primary_task;
  const topMethod =
    analysis.ml_intelligence.recommendation.recommendations[0];
  const colTotal = Math.max(
    1,
    analysis.profile.numeric_columns +
      analysis.profile.categorical_columns +
      analysis.profile.datetime_columns
  );
  const keywords = (analysis.fingerprint?.representation?.keywords ?? []).slice(
    0,
    5
  );

  return (
    <div className="space-y-7 vela-panel-enter">
      <PageHeader
        overline="Kompas Utama · Dataset Aktif"
        compass="empiris"
        title={analysis.filename}
        meta={`Diperiksa ${analyzedAt ?? "baru saja"} · ${formatInt(analysis.profile.rows)} baris · ${formatInt(analysis.profile.columns)} kolom`}
        actions={
          <>
            {sourceFile && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={13} strokeWidth={1.6} />}
                onClick={downloadActiveCsv}
                disabled={isCleaning}
              >
                Unduh CSV
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw size={13} strokeWidth={1.6} />}
              onClick={() => {
                setError(null);
                setReplaceDialogOpen(true);
              }}
              disabled={isCleaning || busy}
            >
              Ganti dataset
            </Button>
            <Button
              variant="danger-outline"
              size="sm"
              icon={<Trash2 size={13} strokeWidth={1.6} />}
              onClick={() => setConfirmDeleteDataset(true)}
              disabled={isCleaning || busy}
            >
              Hapus dataset
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate("/laporan")}
            >
              Buat laporan
            </Button>
          </>
        }
      />

      {analysis.limits.truncated && (
        <Card padding="sm" className="bg-subtle/70 text-[13px] text-fg-2">
          Dataset memiliki {formatInt(analysis.limits.columns_total)} kolom; VELA menganalisis{" "}
          {formatInt(analysis.limits.columns_analyzed)} kolom pertama dan korelasi memakai maksimal 24 kolom numerik.
        </Card>
      )}

      {/* Bento Blok 1: Ringkasan Kesehatan + Stepper 4 Langkah Terpadu */}
      <Card
        padding="lg"
        tone={
          summary.criticalCount > 0
            ? "critical"
            : summary.warningCount > 0
              ? "warning"
              : "good"
        }
        className="space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
              Diagnosis kualitas data
            </p>
            <p className="vela-heading text-[16px] font-semibold text-fg leading-snug">
              {summary.headline}
            </p>
          </div>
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
                ? `${summary.criticalCount} Kritis`
                : summary.warningCount > 0
                  ? `${summary.warningCount} Peringatan`
                  : "Siap analisis"
            }
          />
        </div>

        <div className="pt-4 border-t border-line-subtle space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="font-semibold uppercase tracking-[0.06em]">
              Peta navigasi riset
            </span>
            <span>Klik tahap untuk berpindah modul</span>
          </div>
          <StepIndicator
            steps={[
              {
                label: "Eksplorasi dataset",
                done: true,
                compass: "empiris",
                meta: `${formatInt(analysis.profile.columns)} kolom`,
                onClick: () => navigate("/dataset"),
              },
              {
                label: "Audit kualitas & statistik",
                done: summary.criticalCount === 0,
                active: summary.criticalCount > 0,
                compass: "empiris",
                meta: `${analysis.quality.length} temuan`,
                onClick: () => navigate("/analisis/diagnosis"),
              },
              {
                label: "Evaluasi model ML",
                done: !!mlEvaluation,
                active: summary.criticalCount === 0 && !mlEvaluation,
                compass: "empiris",
                meta: mlEvaluation ? "sudah diuji" : "rekomendasi siap",
                onClick: () => navigate("/ml"),
              },
              {
                label: "Literatur & laporan",
                done: !!research,
                compass: "literatur",
                meta: research
                  ? `${formatInt(research.result_count)} paper`
                  : "cari jurnal",
                onClick: () => navigate("/riset"),
              },
            ]}
          />
        </div>
      </Card>

      {/* Bento Blok 2: Unified Optical KPI Strip + Bar Komposisi Tipe Kolom */}
      <Card padding="none" className="overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-line-subtle">
          <button
            type="button"
            onClick={() => navigate("/dataset")}
            className="group relative text-left p-4 sm:p-5 [@media(hover:hover)]:hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <ArrowUpRight
              size={13}
              className="absolute top-3.5 right-3.5 text-muted/0 [@media(hover:hover)]:group-hover:text-empiris transition-colors"
              aria-hidden
            />
            <Metric
              value={formatInt(analysis.profile.rows)}
              label="Total baris"
              delta={
                cleanReport && cleanReport.rows_dropped > 0
                  ? { label: `−${formatInt(cleanReport.rows_dropped)}` }
                  : undefined
              }
            />
          </button>

          <button
            type="button"
            onClick={() => navigate("/analisis/statistik")}
            className="group relative text-left p-4 sm:p-5 [@media(hover:hover)]:hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <ArrowUpRight
              size={13}
              className="absolute top-3.5 right-3.5 text-muted/0 [@media(hover:hover)]:group-hover:text-empiris transition-colors"
              aria-hidden
            />
            <Metric
              value={formatInt(analysis.profile.columns)}
              label="Total kolom"
            />
          </button>

          <button
            type="button"
            onClick={() => navigate("/analisis/kosong")}
            className="group relative text-left p-4 sm:p-5 [@media(hover:hover)]:hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <ArrowUpRight
              size={13}
              className="absolute top-3.5 right-3.5 text-muted/0 [@media(hover:hover)]:group-hover:text-empiris transition-colors"
              aria-hidden
            />
            <Metric
              value={formatPercent(missingPct)}
              label="Sel kosong"
              sub={`${formatInt(missingCells)} sel`}
            />
          </button>

          <button
            type="button"
            onClick={() => navigate("/analisis/duplikat")}
            className="group relative text-left p-4 sm:p-5 [@media(hover:hover)]:hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <ArrowUpRight
              size={13}
              className="absolute top-3.5 right-3.5 text-muted/0 [@media(hover:hover)]:group-hover:text-empiris transition-colors"
              aria-hidden
            />
            <Metric
              value={formatInt(analysis.profile.duplicate_rows)}
              label="Baris duplikat"
            />
          </button>

          <div className="col-span-2 sm:col-span-1 p-4 sm:p-5 bg-subtle/30">
            <Metric
              value={formatBytes(analysis.profile.memory_usage)}
              label="Ukuran memori"
            />
          </div>
        </div>

        {/* Strip Komposisi Tipe Kolom Terintegrasi */}
        <div className="px-4 sm:px-5 py-3 bg-subtle/55 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-fg-2 tabular-nums">
            <span className="font-semibold text-fg">Struktur kolom:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-empiris-vivid inline-block" />
              Angka ({formatInt(analysis.profile.numeric_columns)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-literatur-vivid inline-block" />
              Kategori ({formatInt(analysis.profile.categorical_columns)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-muted inline-block" />
              Tanggal ({formatInt(analysis.profile.datetime_columns)})
            </span>
          </div>

          <div
            className="h-2 w-full sm:w-64 bg-surface flex overflow-hidden border border-line"
            style={{ borderRadius: 999 }}
            role="img"
            aria-label={`${analysis.profile.numeric_columns} kolom angka, ${analysis.profile.categorical_columns} kategori, ${analysis.profile.datetime_columns} tanggal`}
          >
            <div
              className="bg-empiris-vivid h-full"
              style={{
                width: `${(analysis.profile.numeric_columns / colTotal) * 100}%`,
              }}
            />
            <div
              className="bg-literatur-vivid h-full"
              style={{
                width: `${(analysis.profile.categorical_columns / colTotal) * 100}%`,
              }}
            />
            <div
              className="bg-muted h-full"
              style={{
                width: `${(analysis.profile.datetime_columns / colTotal) * 100}%`,
              }}
            />
          </div>
        </div>
      </Card>

      {/* Toolbar Pembersihan Cepat */}
      {sourceFile &&
        (missingCells > 0 || analysis.profile.duplicate_rows > 0) && (
          <Card padding="md" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="vela-heading text-sm font-semibold text-fg">
                  Tindakan pembersihan cepat
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Perbaiki nilai kosong atau duplikat dalam satu klik. File asli tetap aman di riwayat versi.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {missingCells > 0 && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={isCleaning && cleaningStrategy === "impute"}
                      disabled={isCleaning}
                      onClick={() => void runQuickClean("impute")}
                    >
                      {cleanPhase === "analyzing" &&
                      cleaningStrategy === "impute"
                        ? "Menganalisis ulang…"
                        : "Isi nilai kosong otomatis"}
                    </Button>
                    <Button
                      variant="danger-outline"
                      size="sm"
                      icon={<Trash2 size={13} strokeWidth={1.6} />}
                      loading={isCleaning && cleaningStrategy === "drop_rows"}
                      disabled={isCleaning}
                      onClick={() => setConfirmDropRows(true)}
                    >
                      Hapus baris kosong
                    </Button>
                  </>
                )}
                {analysis.profile.duplicate_rows > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<CopyX size={13} strokeWidth={1.6} />}
                    loading={
                      isCleaning && cleaningStrategy === "drop_duplicates"
                    }
                    disabled={isCleaning}
                    onClick={() => void runQuickClean("drop_duplicates")}
                  >
                    {cleanPhase === "analyzing" &&
                    cleaningStrategy === "drop_duplicates"
                      ? "Menganalisis ulang…"
                      : `Hapus ${formatInt(analysis.profile.duplicate_rows)} duplikat`}
                  </Button>
                )}
              </div>
            </div>
            {cleanError && (
              <ErrorState title="Pembersihan gagal" reason={cleanError} />
            )}
          </Card>
        )}

      {/* Bento Blok 3: Tiga Panel Kompas Sejajar (Height-Aligned & Bottom-Pinned CTAs) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Panel 1: Temuan Kualitas */}
        <Card padding="lg" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="vela-heading text-base font-semibold text-fg">
                Temuan kualitas
              </h2>
              <StatusBadge
                kind="empiris"
                label={`${analysis.quality.length} catatan`}
              />
            </div>

            {analysis.quality.length === 0 ? (
              <p className="text-[13.5px] text-fg-2 leading-relaxed">
                Tidak ada anomali kritis yang terdeteksi pada pemeriksaan awal. Dataset siap dianalisis lebih lanjut.
              </p>
            ) : (
              <ul className="space-y-3">
                {analysis.quality.slice(0, 3).map((item, idx) => (
                  <li
                    key={idx}
                    className="border-b border-line-subtle pb-3 last:border-b-0 last:pb-0 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13px] font-semibold text-fg leading-snug">
                        {item.title}
                      </span>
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
                              ? "Peringatan"
                              : "Info"
                        }
                      />
                    </div>
                    <p className="text-xs text-fg-2 leading-relaxed line-clamp-2">
                      {item.problem}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-line-subtle">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/analisis/diagnosis")}
            >
              Buka Analisis →
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/dataset")}
            >
              Kamus data
            </Button>
          </div>
        </Card>

        {/* Panel 2: ML Intelligence (Kompas Empiris) */}
        <Card
          padding="lg"
          tone="empiris"
          className="flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="vela-heading text-base font-semibold text-fg">
                ML Intelligence
              </h2>
              <div
                className="w-7 h-7 flex items-center justify-center bg-empiris-bg border border-empiris-border text-empiris"
                style={{ borderRadius: "var(--radius-xs)" }}
              >
                <Cpu size={14} strokeWidth={1.7} />
              </div>
            </div>

            {primaryTask ? (
              <div className="space-y-3">
                <div>
                  <p className="text-[15px] font-semibold text-fg">
                    {primaryTask.label || primaryTask.task}
                  </p>
                  {primaryTask.target && (
                    <p className="text-xs text-fg-2 mt-1">
                      Kandidat <Term id="target">target</Term>:{" "}
                      <code className="px-1.5 py-0.5 bg-subtle border border-line rounded font-mono text-fg">
                        {primaryTask.target}
                      </code>
                    </p>
                  )}
                  <p className="text-xs text-muted mt-1">
                    {confidenceLabel(primaryTask.score)}
                  </p>
                </div>

                {primaryTask.reasons?.length ? (
                  <ul className="list-disc list-inside text-xs text-fg-2 space-y-1">
                    {primaryTask.reasons.slice(0, 2).map((reason, i) => (
                      <li key={i}>{reason}</li>
                    ))}
                  </ul>
                ) : null}

                {topMethod && (
                  <div className="pt-3 border-t border-line-subtle space-y-1.5">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                      Algoritma unggulan
                    </p>
                    <ScoreBar
                      value={topMethod.score ?? 0}
                      label={topMethod.method}
                      tone="empiris"
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[13.5px] text-fg-2">
                {analysis.ml_intelligence.task_detection.message ||
                  "Belum ada tugas machine learning yang terdeteksi otomatis."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-line-subtle">
            <Button
              variant="empiris"
              size="sm"
              onClick={() => navigate("/ml")}
            >
              Uji &amp; bandingkan model →
            </Button>
          </div>
        </Card>

        {/* Panel 3: Eksplorasi Literatur & Gap (Kompas Literatur) */}
        <Card
          padding="lg"
          tone="literatur"
          className="flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="vela-heading text-base font-semibold text-fg">
                Kompas Literatur
              </h2>
              <div
                className="w-7 h-7 flex items-center justify-center bg-literatur-bg border border-literatur-border text-literatur"
                style={{ borderRadius: "var(--radius-xs)" }}
              >
                <BookOpen size={14} strokeWidth={1.7} />
              </div>
            </div>

            {research ? (
              <div className="space-y-2.5">
                <p className="text-[15px] font-semibold text-fg tabular-nums">
                  {formatInt(research.result_count)} publikasi ditemukan
                </p>
                <p className="text-xs text-fg-2 leading-relaxed">
                  Topik pencarian aktif:{" "}
                  <strong className="text-fg">“{research.query}”</strong>. Lanjutkan ke pemetaan Research Gap atau verifikasi akreditasi jurnal SINTA.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-fg-2 leading-relaxed">
                  Hubungkan temuan dataset ini dengan jurnal ilmiah terindeks dan temukan celah riset yang belum banyak diteliti.
                </p>
                {keywords.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted flex items-center gap-1">
                      <Sparkles size={11} className="text-literatur" />
                      Topik terdeteksi dari dataset
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {keywords.map((kw) => (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => navigate("/riset")}
                          className="vela-pressable px-2.5 py-0.5 text-[11px] font-medium bg-literatur-bg text-literatur border border-literatur-border hover:border-literatur cursor-pointer"
                          style={{ borderRadius: 999 }}
                        >
                          {kw}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-line-subtle">
            <Button
              variant="literatur"
              size="sm"
              onClick={() => navigate("/riset")}
            >
              Cari Pustaka &amp; SINTA →
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/riset/gap")}
            >
              Research Gap
            </Button>
          </div>
        </Card>
      </section>

      {/* Panduan Lengkap Langkah Penggunaan (01 → 06) */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="vela-heading text-sm font-semibold text-fg">
              Panduan langkah penggunaan (01 → 06)
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Pantau progres risetmu dari pencarian/unggah dataset hingga cetak laporan akhir. Klik langkah mana saja untuk membuka halamannya.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            icon={<Search size={12} strokeWidth={1.6} />}
            onClick={() => navigate("/cari-dataset")}
          >
            Cari dataset lain
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {WORKFLOW_BLUEPRINT.map((item) => {
            const isDone =
              item.step === "01"
                ? true
                : item.step === "02"
                  ? !!cleanReport ||
                    (missingCells === 0 && analysis.profile.duplicate_rows === 0)
                  : item.step === "03"
                    ? summary.criticalCount === 0
                    : item.step === "04"
                      ? !!mlEvaluation
                      : item.step === "05"
                        ? !!research
                        : false;

            return (
              <button
                key={item.step}
                type="button"
                onClick={() => navigate(item.to)}
                className="vela-card-interactive vela-pressable group text-left p-3.5 border border-line hover:border-fg/30 bg-subtle/40 hover:bg-surface flex flex-col justify-between gap-2.5 cursor-pointer"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-muted">
                      Langkah {item.step}
                    </span>
                    {isDone ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-good">
                        <CheckCircle2 size={12} strokeWidth={2} />
                        Selesai
                      </span>
                    ) : (
                      <ArrowUpRight
                        size={13}
                        className="text-muted group-hover:text-fg transition-colors"
                      />
                    )}
                  </div>
                  <p className="text-[13px] font-semibold text-fg leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[11.5px] text-fg-2 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-empiris group-hover:underline">
                  {item.action} →
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Dialog Ganti Dataset Aktif (tanpa menghapus data saat ini jika dibatalkan) */}
      <Dialog
        open={replaceDialogOpen}
        onClose={() => {
          if (!busy) setReplaceDialogOpen(false);
        }}
        title="Ganti dataset aktif"
        description={`Dataset saat ini (${analysis.filename}) akan tetap aman jika kamu membatalkan. Unggah file baru, cari dataset publik, atau muat data contoh.`}
        size="lg"
      >
        <div className="space-y-4">
          <Dropzone
            onFile={runAnalysis}
            maxSizeMB={10}
            disabled={busy}
            previewBeforeSubmit
            onLoadSample={() => {
              void handleLoadSample().then(() => setReplaceDialogOpen(false));
            }}
            sampleLabel="Pakai data contoh"
            headline="Seret file dataset baru ke sini atau klik untuk memilih"
            hint="Mendukung CSV, Excel (.xlsx/.xls), TSV, dan JSON · maks. 10 MB"
          />

          {busy && (
            <Card padding="md" tone="empiris" aria-live="polite">
              <div className="space-y-3">
                <ProgressBar
                  value={phase === "analyze" ? 100 : uploadPct}
                  label={
                    phase === "analyze"
                      ? "Mengaudit kualitas dan menghitung statistik…"
                      : "Mengunggah file dataset baru…"
                  }
                />
                <LoadingSteps steps={loadingSteps} />
              </div>
            </Card>
          )}

          {error && (
            <ErrorState
              title="Gagal mengganti dataset"
              reason={error}
              onRetry={() => setError(null)}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
            <Button
              variant="empiris"
              size="sm"
              icon={<Search size={13} strokeWidth={1.6} />}
              disabled={busy}
              onClick={() => {
                setReplaceDialogOpen(false);
                navigate("/cari-dataset");
              }}
            >
              Cari &amp; unduh dataset publik →
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => setReplaceDialogOpen(false)}
            >
              Batal
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmDeleteDataset}
        onClose={() => setConfirmDeleteDataset(false)}
        onConfirm={() => {
          const removedName = analysis.filename;
          setConfirmDeleteDataset(false);
          clearDataset();
          setError(null);
          addToast(
            `Dataset “${removedName}” dihapus dari sesi aktif.`,
            "info"
          );
        }}
        dangerous
        title="Hapus dataset yang sudah dianalisis?"
        description={`Dataset “${analysis.filename}” beserta hasil analisis dan evaluasi ML pada sesi aktif akan dihapus dari ruang kerja. Riwayat proyek tersimpan tidak ikut terhapus.`}
        confirmLabel="Ya, hapus dataset"
      />

      <ConfirmDialog
        open={confirmDropRows}
        onClose={() => setConfirmDropRows(false)}
        onConfirm={() => {
          setConfirmDropRows(false);
          void runQuickClean("drop_rows");
        }}
        dangerous
        title="Hapus baris yang ada nilai kosongnya?"
        description={`Tindakan ini akan menghapus baris yang mengandung nilai kosong (dari total ${formatInt(missingCells)} sel kosong). Data asli kamu tidak berubah, dan hasilnya otomatis disimpan ke riwayat versi lokal.`}
        confirmLabel="Ya, hapus baris kosong"
      />
    </div>
  );
}
