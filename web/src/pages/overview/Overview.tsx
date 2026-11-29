import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Compass,
  CopyX,
  Cpu,
  Download,
  Eye,
  FileSpreadsheet,
  History,
  Network,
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
import { ConfirmDialog } from "../../components/ui/Dialog";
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

/** Halaman Overview VELA — Bento Workspace Dual-Compass (Empiris × Literatur) */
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
      label: "Membaca dan mengunggah file CSV…",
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
   * A. BELUM ADA DATASET — Dual-Compass Bento Onboarding
   * ========================================================================== */
  if (!analysis) {
    return (
      <div className="space-y-8 vela-panel-enter">
        <PageHeader
          overline="Kompas Riset Terpadu"
          compass="empiris"
          title="Navigasi data empiris & literatur ilmiah dalam satu ruang kerja"
          lead="VELA (Visual Exploration & Literature Assistant) membantu mengaudit kesiapan dataset, memilih metode machine learning, hingga memetakan jurnal terindeks SINTA/Scopus secara presisi."
        />

        {!tourSeen && (
          <Card
            padding="sm"
            tone="empiris"
            className="flex flex-wrap items-center justify-between gap-3 bg-empiris-bg/50"
          >
            <div className="flex items-center gap-2 text-xs text-fg">
              <Compass size={15} className="text-empiris shrink-0" />
              <span>
                <strong>Baru di VELA?</strong> Lihat panduan interaktif cara kerja
                Dua Kompas Riset dalam 4 langkah singkat.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="empiris" size="sm" onClick={startTour}>
                Mulai tur
              </Button>
              <Button variant="ghost" size="sm" onClick={dismissTour}>
                Lewati
              </Button>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-6 items-start">
          {/* Kolom Kiri: Dropzone Empiris Utama */}
          <div className="space-y-4">
            <Dropzone
              onFile={runAnalysis}
              maxSizeMB={10}
              disabled={busy}
              previewBeforeSubmit
              onLoadSample={handleLoadSample}
              sampleLabel="Coba data contoh"
              headline="Seret file CSV, Excel (.xlsx), TSV, atau JSON ke sini"
              hint="CSV, TSV, XLSX/XLS, JSON · maks. 10 MB · pilih sheet & pemisah kolom otomatis"
            />

            {busy && (
              <Card padding="md" aria-live="polite">
                <div className="space-y-4">
                  <ProgressBar
                    value={phase === "analyze" ? 100 : uploadPct}
                    label={
                      phase === "analyze"
                        ? "Mengaudit kualitas dan menghitung statistik…"
                        : "Membaca dan mengunggah file CSV…"
                    }
                  />
                  <LoadingSteps steps={loadingSteps} />
                  {slowNotice && (
                    <p className="text-xs text-muted border-t border-line pt-2.5">
                      Proses analisis dapat memerlukan ±30–60 detik untuk file berukuran besar atau saat engine baru aktif.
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
              className="flex flex-wrap items-center justify-between gap-3 bg-surface"
            >
              <div className="flex items-center gap-2 text-xs text-fg-2">
                <ShieldCheck
                  size={15}
                  strokeWidth={1.6}
                  className="text-empiris shrink-0"
                />
                <span>
                  Privasi terjaga — file CSV sementara dihapus otomatis setelah profil selesai dihitung.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="empiris"
                  size="sm"
                  icon={<FileSpreadsheet size={13} strokeWidth={1.6} />}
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openProjects(true)}
                  disabled={busy}
                >
                  Buka proyek…
                </Button>
              </div>
            </Card>
          </div>

          {/* Kolom Kanan: Dua Kompas Utama VELA */}
          <div className="space-y-4">
            <Card padding="md" tone="empiris" className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-empiris">
                  <Compass size={14} strokeWidth={1.75} />
                  Kompas 1 · Eksplorasi Empiris
                </span>
                <span className="text-[11px] text-muted">Data &amp; Vision</span>
              </div>
              <p className="text-[13.5px] text-fg-2 leading-relaxed">
                Periksa <Term id="missing">nilai kosong</Term>,{" "}
                <Term id="duplikat">duplikat</Term>,{" "}
                <Term id="outlier">outlier</Term>, jalankan 16 uji statistik inferensial, lalu rancang pipeline ML visual.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  variant="ghost"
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

            <Card padding="md" tone="literatur" className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-literatur">
                  <BookOpen size={14} strokeWidth={1.75} />
                  Kompas 2 · Eksplorasi Literatur
                </span>
                <span className="text-[11px] text-muted">Tanpa dataset pun siap</span>
              </div>
              <p className="text-[13.5px] text-fg-2 leading-relaxed">
                Telusuri publikasi ilmiah lintas repositori, identifikasi{" "}
                <strong className="text-fg font-medium">Research Gap</strong>, dan verifikasi indeks SINTA maupun Scopus dalam satu alur.
              </p>
              <div className="pt-1">
                <Button
                  variant="literatur"
                  size="sm"
                  icon={<ArrowRight size={13} strokeWidth={1.6} />}
                  onClick={() => navigate("/riset")}
                >
                  Buka Pustaka &amp; SINTA
                </Button>
              </div>
            </Card>
          </div>
        </div>

        {recentVersions.length > 0 && (
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={15} strokeWidth={1.6} className="text-empiris" />
                <h2 className="text-sm font-semibold text-fg">
                  Lanjutkan dari riwayat dataset bersih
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
                    icon={<RotateCcw size={13} strokeWidth={1.5} />}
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
   * B. DATASET AKTIF — Bento Dashboard Terstruktur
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
                icon={<Download size={13} strokeWidth={1.5} />}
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
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">
              Diagnosis Kualitas Data
            </p>
            <p className="text-[15.5px] font-semibold text-fg leading-snug">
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
                  : "Siap Analisis"
            }
          />
        </div>

        <div className="pt-4 border-t border-line space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="font-semibold uppercase tracking-[0.05em]">
              Peta Navigasi Riset
            </span>
            <span>Klik tahap untuk berpindah modul</span>
          </div>
          <StepIndicator
            steps={[
              {
                label: "Eksplorasi Dataset",
                done: true,
                compass: "empiris",
                meta: `${formatInt(analysis.profile.columns)} kolom`,
                onClick: () => navigate("/dataset"),
              },
              {
                label: "Audit Kualitas & Statistik",
                done: summary.criticalCount === 0,
                active: summary.criticalCount > 0,
                compass: "empiris",
                meta: `${analysis.quality.length} temuan`,
                onClick: () => navigate("/analisis/diagnosis"),
              },
              {
                label: " Evaluasi Model ML",
                done: !!mlEvaluation,
                active: summary.criticalCount === 0 && !mlEvaluation,
                compass: "empiris",
                meta: mlEvaluation ? "sudah diuji" : "rekomendasi siap",
                onClick: () => navigate("/ml"),
              },
              {
                label: "Literatur & Laporan",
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

      {/* Bento Blok 2: Unified KPI Strip + Bar Komposisi Tipe Kolom */}
      <Card padding="none" className="overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-line">
          <button
            type="button"
            onClick={() => navigate("/dataset")}
            className="text-left p-4 sm:p-5 hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <Metric
              value={formatInt(analysis.profile.rows)}
              label="Total Baris"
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
            className="text-left p-4 sm:p-5 hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <Metric
              value={formatInt(analysis.profile.columns)}
              label="Total Kolom"
            />
          </button>

          <button
            type="button"
            onClick={() => navigate("/analisis/kosong")}
            className="text-left p-4 sm:p-5 hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <Metric
              value={formatPercent(missingPct)}
              label="Sel Kosong"
              sub={`${formatInt(missingCells)} sel`}
            />
          </button>

          <button
            type="button"
            onClick={() => navigate("/analisis/duplikat")}
            className="text-left p-4 sm:p-5 hover:bg-subtle/60 transition-colors cursor-pointer"
          >
            <Metric
              value={formatInt(analysis.profile.duplicate_rows)}
              label="Baris Duplikat"
            />
          </button>

          <div className="col-span-2 sm:col-span-1 p-4 sm:p-5 bg-subtle/25">
            <Metric
              value={formatBytes(analysis.profile.memory_usage)}
              label="Ukuran Memori"
            />
          </div>
        </div>

        {/* Strip Komposisi Tipe Kolom Terintegrasi */}
        <div className="px-4 sm:px-5 py-3 bg-subtle/50 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

      {/* Toolbar Pembersihan Cepat (bila ada sel kosong / duplikat) */}
      {sourceFile &&
        (missingCells > 0 || analysis.profile.duplicate_rows > 0) && (
          <Card padding="md" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  Tindakan Pembersihan Cepat
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Perbaiki nilai kosong atau duplikat dalam satu klik — file asli tidak tertimpa dan tersimpan di riwayat versi.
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
                      icon={<Trash2 size={13} strokeWidth={1.5} />}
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
                    icon={<CopyX size={13} strokeWidth={1.5} />}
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

      {/* Bento Blok 3: Tiga Panel Kompas (Temuan Kualitas, ML Intelligence, & Jembatan Literatur) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Panel 1: Temuan Kualitas */}
        <Card padding="lg" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-fg">
                Temuan Kualitas
              </h2>
              <StatusBadge
                kind="empiris"
                label={`${analysis.quality.length} catatan`}
              />
            </div>

            {analysis.quality.length === 0 ? (
              <p className="text-sm text-fg-2 leading-relaxed">
                Tidak ada anomali kritis yang terdeteksi pada pemeriksaan awal. Dataset siap dianalisis lebih lanjut.
              </p>
            ) : (
              <ul className="space-y-3">
                {analysis.quality.slice(0, 3).map((item, idx) => (
                  <li
                    key={idx}
                    className="border-b border-line pb-3 last:border-b-0 last:pb-0 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13.5px] font-medium text-fg">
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

          <div className="flex flex-wrap gap-2 pt-3 border-t border-line">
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
              Kamus Data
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
              <h2 className="text-base font-semibold text-fg">
                ML Intelligence
              </h2>
              <Cpu size={16} strokeWidth={1.6} className="text-empiris" />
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
                  <div className="pt-3 border-t border-line space-y-1.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                      Algoritma Unggulan
                    </p>
                    <ScoreBar
                      value={topMethod.score ?? 0}
                      label={topMethod.method}
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-fg-2">
                {analysis.ml_intelligence.task_detection.message ||
                  "Belum ada tugas machine learning yang terdeteksi otomatis."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-line">
            <Button
              variant="empiris"
              size="sm"
              onClick={() => navigate("/ml")}
            >
              Uji &amp; Bandingkan Model →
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
              <h2 className="text-base font-semibold text-fg">
                Kompas Literatur
              </h2>
              <BookOpen size={16} strokeWidth={1.6} className="text-literatur" />
            </div>

            {research ? (
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-fg">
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
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted flex items-center gap-1">
                      <Sparkles size={11} className="text-literatur" />
                      Topik terdeteksi dari dataset
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {keywords.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 text-[11px] bg-literatur-bg text-literatur border border-literatur-border"
                          style={{ borderRadius: 999 }}
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-line">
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
