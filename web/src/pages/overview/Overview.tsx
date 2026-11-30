import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart2,
  BookOpen,
  ChevronRight,
  Code2,
  Compass,
  CopyX,
  Cpu,
  Download,
  FileSpreadsheet,
  FolderKanban,
  History,
  Network,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Dropzone from "../../components/ui/Dropzone";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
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
import { formatBytes, formatInt } from "../../lib/format";
import { confidenceLabel, summarizeQuality } from "../../lib/summary";
import {
  localDb,
  useLiveQuery,
  type DatasetVersionEntry,
} from "../../lib/local/db";
import { previewAnalysis } from "../../dev/preview";
import type { DatasetAnalysis } from "../../lib/types";
import type { UploadProgress } from "../../lib/types.extra";

const FIVE_STEPS = [
  {
    num: "1",
    title: "Upload Dataset",
    desc: "Unggah file data Anda (format CSV, Excel, TSV, JSON).",
    bg: "var(--tint-sage)",
    to: "/cari-dataset",
    icon: <Upload size={15} strokeWidth={1.7} />,
  },
  {
    num: "2",
    title: "Jelajahi & Pahami Data",
    desc: "Lihat ringkasan, lakukan eksplorasi, dan bersihkan data jika diperlukan.",
    bg: "var(--tint-sand)",
    to: "/dataset",
    icon: <Search size={15} strokeWidth={1.7} />,
  },
  {
    num: "3",
    title: "Analisis Data",
    desc: "Lakukan analisis statistik, korelasi, dan visualisasi data.",
    bg: "var(--tint-amber)",
    to: "/analisis",
    icon: <BarChart2 size={15} strokeWidth={1.7} />,
  },
  {
    num: "4",
    title: "ML Intelligence",
    desc: "Bangun, latih, dan evaluasi model machine learning.",
    bg: "var(--tint-peach)",
    to: "/ml",
    icon: <Cpu size={15} strokeWidth={1.7} />,
  },
  {
    num: "5",
    title: "Hasilkan Insight",
    desc: "Simpan hasil analisis, buat laporan, dan dukung penelitian Anda.",
    bg: "var(--tint-rose)",
    to: "/laporan",
    icon: <ArrowRight size={15} strokeWidth={1.7} />,
  },
];

const CORE_FEATURES = [
  {
    title: "Manajemen Dataset",
    desc: "Upload, kelola, dan jelajahi dataset dengan mudah.",
    bg: "var(--tint-peach)",
    icon: <FileSpreadsheet size={16} strokeWidth={1.7} />,
    to: "/dataset",
  },
  {
    title: "Analisis Data",
    desc: "Statistik deskriptif, visualisasi, korelasi, dan analisis lanjutan.",
    bg: "var(--tint-sage)",
    icon: <BarChart2 size={16} strokeWidth={1.7} />,
    to: "/analisis",
  },
  {
    title: "ML Intelligence",
    desc: "Bangun dan evaluasi model machine learning tanpa coding yang kompleks.",
    bg: "var(--tint-amber)",
    icon: <Cpu size={16} strokeWidth={1.7} />,
    to: "/ml",
  },
  {
    title: "Dukungan Riset",
    desc: "Temukan literatur, analisis research gap, dan buat laporan penelitian.",
    bg: "var(--tint-rose)",
    icon: <Search size={16} strokeWidth={1.7} />,
    to: "/riset",
  },
];

const RESEARCH_TOOLS = [
  {
    name: "Academic Research",
    sub: "Riset publikasi",
    category: "Riset",
    requires: "Siap pakai",
    to: "/riset",
    needsDataset: false,
    icon: <BookOpen size={14} strokeWidth={1.7} />,
  },
  {
    name: "Research Gap",
    sub: "Analisis literatur",
    category: "Riset",
    requires: "Publikasi",
    to: "/riset/gap",
    needsDataset: false,
    icon: <Compass size={14} strokeWidth={1.7} />,
  },
  {
    name: "Research Report",
    sub: "Laporan A4 siap PDF",
    category: "Laporan",
    requires: "Dataset",
    to: "/laporan",
    needsDataset: true,
    icon: <FileSpreadsheet size={14} strokeWidth={1.7} />,
  },
  {
    name: "Editor Analysis",
    sub: "Notebook Python lokal",
    category: "Studio",
    requires: "Opsional",
    to: "/editor",
    needsDataset: false,
    icon: <Code2 size={14} strokeWidth={1.7} />,
  },
  {
    name: "Node Editor",
    sub: "Pipeline ML visual",
    category: "Studio",
    requires: "Opsional",
    to: "/node-editor",
    needsDataset: false,
    icon: <Network size={14} strokeWidth={1.7} />,
  },
];

/** Bar sparkline komposisi kolom bergaya Figcraft */
function ColumnSparkline({
  numeric,
  categorical,
  datetime,
}: {
  numeric: number;
  categorical: number;
  datetime: number;
}) {
  const total = Math.max(1, numeric + categorical + datetime);
  const barCount = Math.min(34, Math.max(18, total));
  const numBars = Math.round((numeric / total) * barCount);
  const heights = [18, 28, 14, 24, 32, 20, 26, 16, 30, 22, 18, 28, 15, 25, 32, 19, 24, 29];

  return (
    <div className="space-y-2.5 pt-2">
      <div className="flex items-end gap-1.5 h-9 overflow-hidden" aria-hidden>
        {Array.from({ length: barCount }).map((_, idx) => {
          const isNumeric = idx < numBars;
          const h = heights[idx % heights.length];
          return (
            <span
              key={idx}
              className="flex-1 min-w-[4px] max-w-[10px] rounded-full transition-all"
              style={{
                height: `${h}px`,
                backgroundColor: isNumeric
                  ? "var(--empiris-vivid)"
                  : "color-mix(in srgb, var(--empiris-vivid) 38%, transparent)",
              }}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted tabular-nums">
        <span>
          {formatInt(numeric)} numerik · {formatInt(categorical)} kategorikal ·{" "}
          {formatInt(datetime)} tanggal
        </span>
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-xs inline-block"
              style={{ backgroundColor: "var(--empiris-vivid)" }}
            />
            Numerik
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-xs inline-block"
              style={{
                backgroundColor:
                  "color-mix(in srgb, var(--empiris-vivid) 38%, transparent)",
              }}
            />
            Kategorikal
          </span>
        </span>
      </div>
    </div>
  );
}

/** Halaman Overview VELA — sesuai desain Figcraft */
export default function Overview() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const dropzoneSectionRef = useRef<HTMLDivElement>(null);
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

  const welcomeBanner = (onUploadClick: () => void) => (
    <section
      className="border border-[var(--empiris-border)] p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
      style={{
        backgroundColor: "var(--tint-sand)",
        borderRadius: "var(--radius-lg)",
      }}
    >
      <div className="space-y-3 max-w-2xl">
        <p className="text-xs font-medium text-muted">Selamat Datang di VELA</p>
        <h2 className="vela-display text-[22px] sm:text-[26px] font-bold text-fg leading-tight">
          Asisten Riset Berbasis Data untuk Peneliti
        </h2>
        <p className="text-[13.5px] text-fg-2 leading-relaxed">
          VELA membantu Anda mengelola dataset, menganalisis data, membangun model machine learning, hingga menemukan wawasan riset, semua dalam satu workspace yang terintegrasi.
        </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button
              variant="dark"
              size="md"
              onClick={() => navigate("/cari-dataset")}
              disabled={busy}
              className="rounded-full px-5"
            >
              Cari Dataset
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={onUploadClick}
              disabled={busy}
              className="rounded-full px-5"
            >
              Unggah Dataset
            </Button>
            <Button
              variant="empiris"
              size="sm"
              icon={<FileSpreadsheet size={13} strokeWidth={1.7} />}
              onClick={() => void handleLoadSample()}
              disabled={busy}
              className="rounded-full"
            >
              Muat Data Contoh
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<FolderKanban size={13} strokeWidth={1.6} />}
              onClick={() => openProjects(true)}
              disabled={busy}
            >
              Proyek
            </Button>
          </div>
      </div>

      <div
        className="w-32 h-32 sm:w-40 sm:h-40 shrink-0 flex items-center justify-center p-4 self-center md:self-auto"
        style={{
          backgroundColor: "#0e0c0b",
          borderRadius: "var(--radius-lg)",
        }}
      >
        <img
          src="/vela-brand-dark.png"
          alt="Logo VELA"
          className="w-full h-full object-contain"
        />
      </div>
    </section>
  );

  const fiveStepsSection = (
    <section className="space-y-3.5">
      <div>
        <h2 className="vela-heading text-[18px] font-bold text-fg">
          Mulai dengan 5 Langkah Mudah
        </h2>
        <p className="text-xs text-muted mt-0.5">
          Ikuti alur berikut untuk melakukan analisis penelitian menggunakan VELA.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {FIVE_STEPS.map((step) => (
          <button
            key={step.num}
            type="button"
            onClick={() => {
              if (step.num === "1" && !analysis && dropzoneSectionRef.current) {
                dropzoneSectionRef.current.scrollIntoView({ behavior: "smooth" });
              } else {
                navigate(step.to);
              }
            }}
            className="vela-card-interactive vela-pressable group text-left p-4 border border-line/60 flex flex-col justify-between gap-3 cursor-pointer"
            style={{
              backgroundColor: step.bg,
              borderRadius: "var(--radius-lg)",
            }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-fg-2 tabular-nums">
                    {step.num}
                  </span>
                  <span
                    className="w-8 h-8 flex items-center justify-center bg-surface border border-line text-fg"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    {step.icon}
                  </span>
                </div>
                <ChevronRight
                  size={14}
                  className="text-muted group-hover:text-fg group-hover:translate-x-0.5 transition-transform"
                />
              </div>
              <p className="vela-heading text-[13.5px] font-bold text-fg leading-snug">
                {step.title}
              </p>
              <p className="text-[11.5px] text-fg-2 leading-relaxed">
                {step.desc}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );

  const featuresAndAboutSection = (
    <section className="space-y-3.5">
      <div>
        <h2 className="vela-heading text-[18px] font-bold text-fg">
          Fitur Utama VELA
        </h2>
        <p className="text-xs text-muted mt-0.5">
          Semua yang Anda butuhkan untuk penelitian berbasis data, dalam satu platform.
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {CORE_FEATURES.map((feat) => (
            <button
              key={feat.title}
              type="button"
              onClick={() => navigate(feat.to)}
              className="vela-card-interactive vela-pressable text-left bg-surface border border-line p-4 flex items-start gap-3.5 cursor-pointer"
              style={{ borderRadius: "var(--radius-lg)" }}
            >
              <span
                className="w-10 h-10 shrink-0 flex items-center justify-center text-fg border border-line/60"
                style={{
                  backgroundColor: feat.bg,
                  borderRadius: "var(--radius-sm)",
                }}
              >
                {feat.icon}
              </span>
              <div className="min-w-0 space-y-1">
                <p className="vela-heading text-sm font-bold text-fg">
                  {feat.title}
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div
          className="lg:col-span-4 p-5 sm:p-6 flex flex-col justify-between gap-4 border border-[rgba(255,252,247,0.08)]"
          style={{
            backgroundColor: "#181512",
            color: "#fffcf7",
            borderRadius: "var(--radius-lg)",
          }}
        >
          <div className="space-y-2.5">
            <h3 className="vela-heading text-lg font-bold text-[#fffcf7]">
              Tentang VELA
            </h3>
            <p className="text-xs text-[#d7d0c7] leading-relaxed">
              VELA adalah platform terpadu untuk membantu peneliti mengelola data, melakukan analisis, membangun machine learning, serta mendapatkan wawasan ilmiah yang relevan.
            </p>
          </div>
          <div className="space-y-3">
            <p className="text-[11px] text-[#93877d]">
              Ramah untuk peneliti · Aman dan privat · Dirancang untuk riset
            </p>
            <button
              type="button"
              onClick={() => navigate("/tentang")}
              className="vela-pressable inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full cursor-pointer"
              style={{
                backgroundColor: "#f3d8c6",
                color: "#181512",
              }}
            >
              <span>Pelajari Lebih Lanjut</span>
              <ArrowRight size={13} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );

  const toolsTableSection = (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="vela-heading text-[18px] font-bold text-fg">
          Alat riset
        </h2>
        <span className="text-xs text-muted">
          {analysis
            ? `${RESEARCH_TOOLS.length} dari ${RESEARCH_TOOLS.length} siap dipakai`
            : `${RESEARCH_TOOLS.filter((t) => !t.needsDataset).length} dari ${RESEARCH_TOOLS.length} siap dipakai`}
        </span>
      </div>
      <div
        className="bg-surface border border-line overflow-hidden"
        style={{ borderRadius: "var(--radius-lg)" }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-subtle/70 border-b border-line text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">
                <th className="py-2.5 px-4">Nama</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Membutuhkan</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {RESEARCH_TOOLS.map((tool) => {
                const ready = !tool.needsDataset || !!analysis;
                return (
                  <tr
                    key={tool.to}
                    onClick={() => navigate(tool.to)}
                    className="hover:bg-subtle/50 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-7 h-7 flex items-center justify-center bg-[#181512] text-[#fffcf7] shrink-0"
                          style={{ borderRadius: "var(--radius-xs)" }}
                        >
                          {tool.icon}
                        </span>
                        <div>
                          <p className="font-semibold text-fg">{tool.name}</p>
                          <p className="text-[11px] text-muted">{tool.sub}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-fg-2">{tool.category}</td>
                    <td className="py-3 px-4">
                      <span
                        className={[
                          "inline-flex items-center gap-1.5 font-medium",
                          ready ? "text-good" : "text-warning",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "w-1.5 h-1.5 rounded-full",
                            ready ? "bg-good" : "bg-warning",
                          ].join(" ")}
                        />
                        {ready ? "Siap" : "Butuh dataset"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-muted">{tool.requires}</td>
                    <td className="py-3 px-4 text-right">
                      <ArrowUpRight
                        size={14}
                        className="inline text-muted"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );

  /* ==========================================================================
   * A. BELUM ADA DATASET — Onboarding sesuai Figcraft
   * ========================================================================== */
  if (!analysis) {
    return (
      <div className="space-y-7 vela-panel-enter">
        <PageHeader
          overline="Workspace / Overview"
          title="Overview"
          actions={
            !tourSeen ? (
              <div className="flex items-center gap-2">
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
              </div>
            ) : undefined
          }
        />

        {welcomeBanner(() =>
          dropzoneSectionRef.current?.scrollIntoView({ behavior: "smooth" })
        )}

        {/* Unggah Dataset */}
        <div ref={dropzoneSectionRef} className="space-y-4">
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

        {fiveStepsSection}
        {featuresAndAboutSection}
        {toolsTableSection}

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
   * B. DATASET AKTIF — Executive Command Center sesuai Figcraft
   * ========================================================================== */
  const summary = summarizeQuality(analysis.quality);
  const missingCells = analysis.profile.missing_values;
  const primaryTask = analysis.ml_intelligence.task_detection.primary_task;
  const topMethod =
    analysis.ml_intelligence.recommendation.recommendations[0];
  const keywords = (analysis.fingerprint?.representation?.keywords ?? []).slice(
    0,
    5
  );

  return (
    <div className="space-y-7 vela-panel-enter">
      <PageHeader
        overline="Workspace / Overview"
        title="Overview"
        meta={`Dataset aktif: ${analysis.filename} · Diperiksa ${analyzedAt ?? "baru saja"} · ${formatBytes(analysis.profile.memory_usage)}`}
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

      {welcomeBanner(() => {
        setError(null);
        setReplaceDialogOpen(true);
      })}

      {analysis.limits.truncated && (
        <Card padding="sm" className="bg-subtle/70 text-[13px] text-fg-2">
          Dataset memiliki {formatInt(analysis.limits.columns_total)} kolom; VELA menganalisis{" "}
          {formatInt(analysis.limits.columns_analyzed)} kolom pertama dan korelasi memakai maksimal 24 kolom numerik.
        </Card>
      )}

      {/* Figcraft Row: Dataset Anda siap digunakan + Langkah berikutnya */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card padding="lg" className="lg:col-span-8 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <h2 className="vela-heading text-[18px] font-bold text-fg">
              Dataset Anda siap digunakan
            </h2>
            <p className="text-xs text-muted truncate">{analysis.filename}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => navigate("/dataset")}
              className="vela-pressable text-left p-3.5 border border-line/60 cursor-pointer"
              style={{
                backgroundColor: "var(--tint-peach)",
                borderRadius: "var(--radius-md)",
              }}
            >
              <p className="vela-heading text-[22px] font-bold text-fg tabular-nums leading-tight">
                {formatInt(analysis.profile.rows)}
              </p>
              <p className="text-xs text-muted mt-0.5">
                Baris
                {cleanReport && cleanReport.rows_dropped > 0
                  ? ` (−${formatInt(cleanReport.rows_dropped)} dibersihkan)`
                  : ""}
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/analisis/statistik")}
              className="vela-pressable text-left p-3.5 border border-line/60 cursor-pointer"
              style={{
                backgroundColor: "var(--tint-sage)",
                borderRadius: "var(--radius-md)",
              }}
            >
              <p className="vela-heading text-[22px] font-bold text-fg tabular-nums leading-tight">
                {formatInt(analysis.profile.columns)}
              </p>
              <p className="text-xs text-muted mt-0.5">Kolom</p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/analisis/kosong")}
              className="vela-pressable text-left p-3.5 border border-line/60 cursor-pointer"
              style={{
                backgroundColor: "var(--tint-amber)",
                borderRadius: "var(--radius-md)",
              }}
            >
              <p className="vela-heading text-[22px] font-bold text-fg tabular-nums leading-tight">
                {formatInt(missingCells)}
              </p>
              <p className="text-xs text-muted mt-0.5">Nilai kosong</p>
            </button>
          </div>

          <ColumnSparkline
            numeric={analysis.profile.numeric_columns}
            categorical={analysis.profile.categorical_columns}
            datetime={analysis.profile.datetime_columns}
          />
        </Card>

        <Card padding="lg" className="lg:col-span-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="vela-heading text-[18px] font-bold text-fg">
              Langkah berikutnya
            </h2>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-good shrink-0" />
                <span className="font-medium text-fg">Analisis data</span>
                <span className="text-good font-semibold">· Tersedia</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={[
                    "w-2 h-2 rounded-full shrink-0",
                    mlEvaluation ? "bg-good" : "bg-warning",
                  ].join(" ")}
                />
                <span className="font-medium text-fg">ML Intelligence</span>
                <span
                  className={
                    mlEvaluation
                      ? "text-good font-semibold"
                      : "text-warning font-semibold"
                  }
                >
                  · {mlEvaluation ? "Sudah dievaluasi" : "Belum dijalankan"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={[
                    "w-2 h-2 rounded-full shrink-0",
                    research ? "bg-good" : "bg-muted",
                  ].join(" ")}
                />
                <span className="font-medium text-fg">Pustaka &amp; SINTA</span>
                <span className="text-muted">
                  · {research ? `${formatInt(research.result_count)} paper` : "Belum dicari"}
                </span>
              </div>
            </div>
            <p className="text-xs text-muted leading-relaxed pt-1">
              Gunakan tombol analisis untuk memeriksa kualitas, korelasi, dan pola data.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              variant="dark"
              size="sm"
              onClick={() => navigate("/dataset")}
              className="rounded-full px-4 flex-1"
            >
              Buka Dataset
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/analisis")}
              className="rounded-full px-4 flex-1"
            >
              Lihat Analisis
            </Button>
          </div>
        </Card>
      </section>

      {fiveStepsSection}

      {/* Ringkasan Kesehatan + Peta Navigasi Riset */}
      <Card
        padding="lg"
        tone={
          summary.criticalCount > 0
            ? "critical"
            : summary.warningCount > 0
              ? "warning"
              : "default"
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

      {/* Tiga Panel Ringkasan Detail */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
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

        {/* Panel 2: ML Intelligence */}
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

        {/* Panel 3: Eksplorasi Literatur & Gap */}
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
                className="w-7 h-7 flex items-center justify-center bg-surface border border-literatur-border text-literatur"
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
                  <p className="text-xs text-muted leading-relaxed">
                    Hubungkan temuan dataset ini dengan jurnal ilmiah terindeks dan temukan celah riset yang belum banyak diteliti.
                  </p>
                  {keywords.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted flex items-center gap-1.5">
                        <Compass size={11} className="text-literatur" />
                        Topik terdeteksi dari dataset
                      </p>
                    <div className="flex flex-wrap gap-1.5">
                      {keywords.map((kw) => (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => navigate("/riset")}
                          className="vela-pressable px-2.5 py-0.5 text-[11px] font-medium bg-surface text-literatur border border-literatur-border hover:border-literatur cursor-pointer"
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

      {featuresAndAboutSection}
      {toolsTableSection}

      {/* Dialog Ganti Dataset Aktif */}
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
