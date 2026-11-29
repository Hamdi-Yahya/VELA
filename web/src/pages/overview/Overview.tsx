import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CopyX,
  Download,
  FileSpreadsheet,
  History,
  RotateCcw,
  Search,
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
import { localDb, useLiveQuery, type DatasetVersionEntry } from "../../lib/local/db";
import { previewAnalysis } from "../../dev/preview";
import type { DatasetAnalysis } from "../../lib/types";
import type { UploadProgress } from "../../lib/types.extra";

/** Halaman Overview sesuai design.md §8.1 (monokrom, 4 langkah, ringkasan -> detail) */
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
  const [slowNotice, setSlowNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDropRows, setConfirmDropRows] = useState(false);

  const recentVersions = useLiveQuery(
    () => localDb.datasetVersions.orderBy("createdAt").reverse().limit(4).toArray(),
    [],
    [] as DatasetVersionEntry[]
  );

  // Tampilkan pesan jujur jika proses analisis > 10 detik (design.md §7.5)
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
      if (!res.ok) throw new Error("sample_missing");
      const text = await res.text();
      const sampleFile = new File([text], "student_performance_sample.csv", {
        type: "text/csv",
      });
      await runAnalysis(sampleFile);
    } catch {
      // Fallback ke data pratinjau lokal bila backend belum berjalan
      setDataset(previewAnalysis);
      addToast("Data contoh pratinjau dimuat (tanpa server).", "info");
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
      status: phase === "upload" ? "active" : phase === "analyze" ? "done" : "pending",
    },
    {
      label: "Menghitung statistik dan memeriksa kualitas data…",
      status: phase === "analyze" ? "active" : "pending",
      detail:
        phase === "analyze"
          ? "Memeriksa nilai kosong, duplikat, outlier, korelasi, dan kandidat ML."
          : undefined,
    },
  ];

  /* ==========================================================================
   * A. BELUM ADA DATASET (design.md §8.1 A)
   * ========================================================================== */
  if (!analysis) {
    return (
      <div className="space-y-10">
        <PageHeader
          overline="Mulai"
          title="Kenali data kamu dalam beberapa menit"
          lead="DORA memeriksa kualitas data, menyarankan metode machine learning, dan mencarikan penelitian terkait. Semua dalam Bahasa Indonesia."
        />

        <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-6 items-start">
          <div className="space-y-4">
            <Dropzone
              onFile={runAnalysis}
              accept=".csv"
              maxSizeMB={10}
              disabled={busy}
              previewBeforeSubmit
              onLoadSample={handleLoadSample}
              sampleLabel="Coba data contoh"
              headline="Seret file CSV ke sini atau klik untuk memilih"
              hint="CSV · maksimal 10 MB · 120 kolom pertama"
            />

            {busy && (
              <Card padding="md" aria-live="polite">
                <div className="space-y-4">
                  <ProgressBar
                    value={phase === "analyze" ? 100 : uploadPct}
                    label={
                      phase === "analyze"
                        ? "Memeriksa kualitas dan menghitung statistik…"
                        : "Membaca dan mengunggah file CSV…"
                    }
                  />
                  <LoadingSteps steps={loadingSteps} />
                  {slowNotice && (
                    <p className="text-xs text-muted border-t border-line pt-2.5">
                      Ini bisa memakan waktu hingga ±1 menit untuk file besar atau saat server baru bangun.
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
                altAction={{ label: "Coba data contoh", onClick: () => void handleLoadSample() }}
              />
            )}

            <div className="flex flex-wrap items-center gap-3 text-[13px] text-fg-2">
              <span>Belum punya data?</span>
              <Button
                variant="secondary"
                size="sm"
                icon={<FileSpreadsheet size={13} strokeWidth={1.5} />}
                onClick={handleLoadSample}
                disabled={busy}
              >
                Coba data contoh
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Search size={13} strokeWidth={1.5} />}
                onClick={() => navigate("/cari-dataset")}
                disabled={busy}
              >
                Cari dataset publik →
              </Button>
            </div>
          </div>

          <Card padding="md" className="space-y-4">
            <h2 className="text-base font-semibold text-fg">Cara kerja</h2>
            <ol className="space-y-3 text-[14px] text-fg-2">
              <li className="flex gap-2.5">
                <span
                  className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  1
                </span>
                <span>
                  Unggah file <Term id="dataset">dataset</Term> CSV (maksimal 10 MB).
                </span>
              </li>
              <li className="flex gap-2.5">
                <span
                  className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  2
                </span>
                <span>
                  Periksa <Term id="missing">nilai kosong</Term>,{" "}
                  <Term id="duplikat">duplikat</Term>, dan{" "}
                  <Term id="outlier">outlier</Term>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span
                  className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  3
                </span>
                <span>Pilih dan uji metode machine learning yang cocok.</span>
              </li>
              <li className="flex gap-2.5">
                <span
                  className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  4
                </span>
                <span>Cari pustaka akademik terkait dan cetak laporan.</span>
              </li>
            </ol>
            <p className="text-xs text-muted border-t border-line pt-3 leading-relaxed">
              Data kamu tidak disimpan di server setelah analisis selesai — file sementara langsung dihapus begitu analisis selesai.
            </p>
          </Card>
        </div>

        {recentVersions.length > 0 && (
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={15} strokeWidth={1.5} className="text-muted" />
                <h2 className="text-base font-semibold text-fg">
                  Muat ulang dari riwayat versi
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
   * B. DATASET AKTIF (design.md §8.1 B)
   * ========================================================================== */
  const summary = summarizeQuality(analysis.quality);
  const missingCells = analysis.profile.missing_values;
  const totalCells = Math.max(1, analysis.profile.rows * analysis.profile.columns);
  const missingPct = (missingCells / totalCells) * 100;
  const primaryTask = analysis.ml_intelligence.task_detection.primary_task;
  const topMethod = analysis.ml_intelligence.recommendation.recommendations[0];
  const colTotal = Math.max(
    1,
    analysis.profile.numeric_columns +
      analysis.profile.categorical_columns +
      analysis.profile.datetime_columns
  );

  return (
    <div className="space-y-10">
      <PageHeader
        overline="Dataset Aktif"
        title={analysis.filename}
        meta={`Diperiksa ${analyzedAt ?? "baru saja"} · ${formatInt(analysis.profile.rows)} baris · ${formatInt(analysis.profile.columns)} kolom`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={clearDataset}>
              Ganti dataset
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate("/laporan")}>
              Buat laporan
            </Button>
          </>
        }
      />

      {analysis.limits.truncated && (
        <Card padding="sm" className="bg-subtle text-[13px] text-fg-2">
          Dataset punya {formatInt(analysis.limits.columns_total)} kolom; yang dianalisis{" "}
          {formatInt(analysis.limits.columns_analyzed)} kolom pertama. Korelasi memakai 24 kolom angka pertama.
        </Card>
      )}

      {/* Lapis 1: Kalimat ringkasan + status badge */}
      <Card
        padding="md"
        tone={
          summary.criticalCount > 0
            ? "critical"
            : summary.warningCount > 0
              ? "warning"
              : "good"
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-[0.04em] text-muted">
              Ringkasan
            </p>
            <p className="text-[15px] font-medium text-fg leading-snug">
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
                  : "Baik"
            }
          />
        </div>
      </Card>

      {/* 5 angka ringkasan utama */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => navigate("/dataset")}
          className="text-left bg-surface border border-line hover:border-line-strong p-4 sm:p-5 transition-colors duration-[120ms] ease-out cursor-pointer"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <Metric
            value={formatInt(analysis.profile.rows)}
            label="Baris"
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
          className="text-left bg-surface border border-line hover:border-line-strong p-4 sm:p-5 transition-colors duration-[120ms] ease-out cursor-pointer"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <Metric value={formatInt(analysis.profile.columns)} label="Kolom" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/analisis/kosong")}
          className="text-left bg-surface border border-line hover:border-line-strong p-4 sm:p-5 transition-colors duration-[120ms] ease-out cursor-pointer"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <Metric
            value={formatPercent(missingPct)}
            label="Sel kosong"
            sub={`${formatInt(missingCells)} sel`}
          />
        </button>

        <button
          type="button"
          onClick={() => navigate("/analisis/duplikat")}
          className="text-left bg-surface border border-line hover:border-line-strong p-4 sm:p-5 transition-colors duration-[120ms] ease-out cursor-pointer"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <Metric
            value={formatInt(analysis.profile.duplicate_rows)}
            label="Duplikat"
          />
        </button>

        <Card padding="md" className="col-span-2 sm:col-span-1">
          <Metric
            value={formatBytes(analysis.profile.memory_usage)}
            label="Ukuran"
          />
        </Card>
      </section>

      {/* Alur 4 langkah utama (design.md §7.1) */}
      <Card padding="md" className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-[0.04em] text-muted">
          Alur analisis
        </p>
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
              label: "Pilih metode",
              done: !!mlEvaluation,
              meta: mlEvaluation ? "sudah diuji" : "belum diuji",
              onClick: () => navigate("/ml"),
            },
            {
              label: "Cari referensi & laporan",
              done: !!research,
              meta: research ? `${formatInt(research.result_count)} paper` : "belum dibuka",
              onClick: () => navigate("/riset"),
            },
          ]}
        />
      </Card>

      {/* Lapis 2: Dua kartu inti — Yang perlu diperhatikan & Kemungkinan tugas ML */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-fg">
              Yang perlu diperhatikan
            </h2>
            {analysis.quality.length === 0 ? (
              <p className="text-sm text-fg-2">
                Tidak ada masalah kualitas data yang menonjol pada pemeriksaan awal.
              </p>
            ) : (
              <ul className="space-y-3">
                {analysis.quality.slice(0, 3).map((item, idx) => (
                  <li
                    key={idx}
                    className="border-b border-line pb-3 last:border-b-0 last:pb-0 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[14px] font-medium text-fg">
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
                    <p className="text-[13px] text-fg-2 leading-relaxed">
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
              onClick={() => navigate("/dataset")}
            >
              Perbaiki di Dataset →
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowRight size={13} strokeWidth={1.5} />}
              onClick={() => navigate("/analisis/diagnosis")}
            >
              Lihat semua di Analisis
            </Button>
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-fg">
              Kemungkinan tugas machine learning
            </h2>
            {primaryTask ? (
              <div className="space-y-3">
                <div>
                  <p className="text-[15px] font-semibold text-fg">
                    {primaryTask.label || primaryTask.task}
                    {primaryTask.target ? (
                      <span className="font-normal text-fg-2">
                        {" "}
                        · <Term id="target">target</Term>{" "}
                        <code className="font-mono text-fg">
                          “{primaryTask.target}”
                        </code>
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[13px] text-muted mt-0.5">
                    {confidenceLabel(primaryTask.score)}
                  </p>
                </div>

                {primaryTask.reasons?.length ? (
                  <ul className="list-disc list-inside text-[13px] text-fg-2 space-y-1">
                    {primaryTask.reasons.slice(0, 3).map((reason, i) => (
                      <li key={i}>{reason}</li>
                    ))}
                  </ul>
                ) : null}

                {topMethod && (
                  <div className="pt-3 border-t border-line space-y-1.5">
                    <p className="text-xs text-muted">Metode teratas</p>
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
              variant="secondary"
              size="sm"
              onClick={() => navigate("/ml")}
            >
              Lihat semua rekomendasi →
            </Button>
          </div>
        </Card>
      </section>

      {/* Pembersihan cepat (jika file mentah tersedia) */}
      {sourceFile && (missingCells > 0 || analysis.profile.duplicate_rows > 0) && (
        <Card padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Pembersihan cepat
              </h2>
              <p className="text-[13px] text-muted mt-0.5">
                Bersihkan nilai kosong atau duplikat lalu analisis ulang otomatis. Data asli kamu tidak berubah.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={13} strokeWidth={1.5} />}
              onClick={downloadActiveCsv}
              disabled={isCleaning}
            >
              Unduh CSV aktif
            </Button>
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
                  {cleanPhase === "analyzing" && cleaningStrategy === "impute"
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
                  Hapus baris yang ada nilai kosongnya
                </Button>
              </>
            )}
            {analysis.profile.duplicate_rows > 0 && (
              <Button
                variant="secondary"
                size="sm"
                icon={<CopyX size={13} strokeWidth={1.5} />}
                loading={isCleaning && cleaningStrategy === "drop_duplicates"}
                disabled={isCleaning}
                onClick={() => void runQuickClean("drop_duplicates")}
              >
                {cleanPhase === "analyzing" && cleaningStrategy === "drop_duplicates"
                  ? "Menganalisis ulang…"
                  : `Hapus ${formatInt(analysis.profile.duplicate_rows)} baris duplikat`}
              </Button>
            )}
          </div>

          {cleanError && <ErrorState title="Pembersihan gagal" reason={cleanError} />}
        </Card>
      )}

      {/* Jenis kolom: bar monokrom bertingkat sesuai design.md §8.1 */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-fg">Jenis kolom</h2>
          <p className="text-[13px] text-fg-2 tabular-nums">
            {formatInt(analysis.profile.numeric_columns)} angka ·{" "}
            {formatInt(analysis.profile.categorical_columns)} kategori ·{" "}
            {formatInt(analysis.profile.datetime_columns)} tanggal
          </p>
        </div>
        <div
          className="h-2.5 w-full bg-subtle flex overflow-hidden border border-line"
          style={{ borderRadius: "var(--radius-sm)" }}
          role="img"
          aria-label={`${analysis.profile.numeric_columns} kolom angka, ${analysis.profile.categorical_columns} kategori, ${analysis.profile.datetime_columns} tanggal`}
        >
          <div
            className="bg-fg h-full"
            style={{ width: `${(analysis.profile.numeric_columns / colTotal) * 100}%` }}
            title={`Angka: ${analysis.profile.numeric_columns}`}
          />
          <div
            className="bg-muted h-full"
            style={{ width: `${(analysis.profile.categorical_columns / colTotal) * 100}%` }}
            title={`Kategori: ${analysis.profile.categorical_columns}`}
          />
          <div
            className="bg-line h-full"
            style={{ width: `${(analysis.profile.datetime_columns / colTotal) * 100}%` }}
            title={`Tanggal: ${analysis.profile.datetime_columns}`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-fg inline-block" />
            Angka ({formatInt(analysis.profile.numeric_columns)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-muted inline-block" />
            Kategori ({formatInt(analysis.profile.categorical_columns)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-line border border-line-strong/30 inline-block" />
            Tanggal ({formatInt(analysis.profile.datetime_columns)})
          </span>
        </div>
      </Card>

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
