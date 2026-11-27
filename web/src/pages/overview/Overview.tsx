import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CopyX,
  Download,
  FileSpreadsheet,
  History,
  RotateCcw,
  Search,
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
import { analyzeDataset } from "../../lib/api/upload";
import { useQuickClean } from "../../lib/hooks/useQuickClean";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatBytes, formatInt, formatPercent } from "../../lib/format";
import { confidenceLabel, summarizeQuality } from "../../lib/summary";
import { localDb, useLiveQuery, type DatasetVersionEntry } from "../../lib/local/db";
import type { DatasetAnalysis } from "../../lib/types";
import type { UploadProgress } from "../../lib/types.extra";

/** Halaman Overview — titik masuk upload dan ringkasan kondisi dataset aktif */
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

  const recentVersions = useLiveQuery(
    () => localDb.datasetVersions.orderBy("createdAt").reverse().limit(3).toArray(),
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
      if (!res.ok) throw new Error("File contoh tidak ditemukan.");
      const text = await res.text();
      const sampleFile = new File([text], "student_performance_sample.csv", {
        type: "text/csv",
      });
      await runAnalysis(sampleFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data contoh.");
    }
  };

  const handleRestoreVersion = async (entry: DatasetVersionEntry) => {
    const file = new File([entry.csvText], `${entry.sourceName.replace(/\.csv$/i, "")}_bersih.csv`, {
      type: "text/csv",
    });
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
      detail: phase === "analyze" ? "Menghitung korelasi, outlier, dan kandidat ML…" : undefined,
    },
  ];

  if (!analysis) {
    return (
      <div className="space-y-8">
        <PageHeader
          overline="Mulai"
          title="Kenali data kamu dalam beberapa menit"
          lead="DORA memeriksa kualitas dataset CSV, menyarankan metode machine learning, dan mencarikan literatur penelitian terkait."
        />

        <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
          <div className="space-y-4">
            <Dropzone onFile={runAnalysis} accept=".csv" maxSizeMB={10} disabled={busy} />

            {busy && (
              <Card padding="md" aria-live="polite">
                <div className="space-y-4">
                  <ProgressBar
                    value={phase === "analyze" ? 100 : uploadPct}
                    label={phase === "analyze" ? "Menganalisis isi dataset…" : "Mengunggah file…"}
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

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="secondary"
                size="sm"
                icon={<FileSpreadsheet size={14} />}
                onClick={handleLoadSample}
                disabled={busy}
              >
                Coba dengan data contoh
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Search size={14} />}
                onClick={() => navigate("/cari-dataset")}
                disabled={busy}
              >
                Cari dataset publik
              </Button>
            </div>
          </div>

          <Card padding="lg" className="space-y-4">
            <h2 className="text-sm font-semibold text-fg">Alur kerja DORA</h2>
            <ol className="space-y-2.5 text-sm text-fg-2">
              <li className="flex gap-2.5">
                <span className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0" style={{ borderRadius: "var(--radius-sm)" }}>1</span>
                <span>Unggah file <Term id="dataset">dataset</Term> CSV (maks. 10 MB).</span>
              </li>
              <li className="flex gap-2.5">
                <span className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0" style={{ borderRadius: "var(--radius-sm)" }}>2</span>
                <span>Periksa <Term id="missing">nilai kosong</Term>, <Term id="duplikat">duplikat</Term>, dan <Term id="outlier">outlier</Term>.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0" style={{ borderRadius: "var(--radius-sm)" }}>3</span>
                <span>Tinjau rekomendasi dan uji model machine learning.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="text-xs font-semibold text-fg w-5 h-5 border border-line inline-flex items-center justify-center shrink-0" style={{ borderRadius: "var(--radius-sm)" }}>4</span>
                <span>Cari pustaka akademik relevan dan ekspor laporan.</span>
              </li>
            </ol>
            <p className="text-xs text-muted border-t border-line pt-3 leading-relaxed">
              File yang diunggah diproses sementara saat permintaan berlangsung dan langsung dihapus dari penyimpanan sementara setelah selesai.
            </p>
          </Card>
        </div>

        {recentVersions.length > 0 && (
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={15} className="text-muted" />
                <h2 className="text-sm font-semibold text-fg">Riwayat dataset bersih lokal</h2>
              </div>
              <span className="text-xs text-muted">Tersimpan di browser ini</span>
            </div>
            <div className="divide-y divide-line border-t border-line">
              {recentVersions.map((ver) => (
                <div key={ver.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-fg">{ver.sourceName}</p>
                    <p className="text-xs text-muted">
                      Strategi:{" "}
                      {ver.strategy === "impute"
                        ? "Isi nilai kosong"
                        : ver.strategy === "drop_duplicates"
                          ? "Hapus duplikat"
                          : "Hapus baris kosong"}{" "}
                      · {formatInt(ver.report.rows_after)} baris · {new Date(ver.createdAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RotateCcw size={13} />}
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

  const summary = summarizeQuality(analysis.quality);
  const missingCells = analysis.profile.missing_values;
  const totalCells = Math.max(1, analysis.profile.rows * analysis.profile.columns);
  const missingPct = (missingCells / totalCells) * 100;
  const duplicatePct = (analysis.profile.duplicate_rows / Math.max(1, analysis.profile.rows)) * 100;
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

  return (
    <div className="space-y-8">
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

      <Card
        padding="md"
        tone={summary.criticalCount > 0 ? "critical" : summary.warningCount > 0 ? "warning" : "good"}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-[220px]">
            <p className="text-sm font-medium text-fg">{summary.headline}</p>
            <p className="text-xs text-muted tabular-nums">
              Skor kesiapan data: <strong className="text-fg">{Math.round(readinessScore)}/100</strong> (berdasarkan kelengkapan sel & keunikan baris)
            </p>
          </div>
          <StatusBadge
            kind={summary.criticalCount > 0 ? "critical" : summary.warningCount > 0 ? "warning" : "good"}
            label={
              summary.criticalCount > 0
                ? `${summary.criticalCount} Kritis`
                : summary.warningCount > 0
                  ? `${summary.warningCount} Peringatan`
                  : "Siap pakai"
            }
          />
        </div>
      </Card>

      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <Card padding="md">
          <Metric value={formatInt(analysis.profile.rows)} label="Baris" />
        </Card>
        <Card padding="md">
          <Metric value={formatInt(analysis.profile.columns)} label="Kolom" />
        </Card>
        <Card padding="md">
          <Metric
            value={formatPercent(missingPct)}
            label="Sel kosong"
            sub={`${formatInt(missingCells)} sel`}
          />
        </Card>
        <Card padding="md">
          <Metric value={formatInt(analysis.profile.duplicate_rows)} label="Duplikat" />
        </Card>
        <Card padding="md" className="col-span-2 sm:col-span-1">
          <Metric value={formatBytes(analysis.profile.memory_usage)} label="Ukuran memori" />
        </Card>
      </section>

      {sourceFile && (
        <Card padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div>
              <h2 className="text-sm font-semibold text-fg">Pembersihan Cepat (1-Klik & Analisis Ulang Otomatis)</h2>
              <p className="text-xs text-muted mt-0.5">
                Klik salah satu tindakan untuk membersihkan missing value atau duplikat dan langsung memperbarui hasil analisis.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={13} />}
              onClick={downloadActiveCsv}
              disabled={isCleaning}
            >
              Unduh CSV Aktif
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-line p-3.5 space-y-2.5" style={{ borderRadius: "var(--radius-sm)" }}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-fg">Missing Value ({formatInt(missingCells)} sel kosong)</p>
                <StatusBadge
                  kind={missingCells === 0 ? "good" : "warning"}
                  label={missingCells === 0 ? "Bersih" : "Perlu dibersihkan"}
                />
              </div>
              <p className="text-xs text-fg-2">
                Isi otomatis dengan median/modus agar jumlah baris tetap utuh, atau hapus baris yang memiliki sel kosong.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Sparkles size={13} />}
                  loading={isCleaning && cleaningStrategy === "impute"}
                  disabled={isCleaning}
                  onClick={() => void runQuickClean("impute")}
                >
                  {cleanPhase === "analyzing" && cleaningStrategy === "impute"
                    ? "Menganalisis ulang…"
                    : "Isi Nilai Kosong"}
                </Button>
                <Button
                  variant="danger-outline"
                  size="sm"
                  icon={<Trash2 size={13} />}
                  loading={isCleaning && cleaningStrategy === "drop_rows"}
                  disabled={isCleaning}
                  onClick={() => void runQuickClean("drop_rows")}
                >
                  {cleanPhase === "analyzing" && cleaningStrategy === "drop_rows"
                    ? "Menganalisis ulang…"
                    : "Hapus Baris Kosong"}
                </Button>
              </div>
            </div>

            <div className="border border-line p-3.5 space-y-2.5" style={{ borderRadius: "var(--radius-sm)" }}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-fg">
                  Data Duplikat ({formatInt(analysis.profile.duplicate_rows)} baris duplikat)
                </p>
                <StatusBadge
                  kind={analysis.profile.duplicate_rows === 0 ? "good" : "warning"}
                  label={analysis.profile.duplicate_rows === 0 ? "Bersih" : "Perlu dibersihkan"}
                />
              </div>
              <p className="text-xs text-fg-2">
                Hapus baris yang sama persis di seluruh kolom dengan mempertahankan kemunculan pertama, lalu analisis ulang otomatis.
              </p>
              <div className="pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<CopyX size={13} />}
                  loading={isCleaning && cleaningStrategy === "drop_duplicates"}
                  disabled={isCleaning}
                  onClick={() => void runQuickClean("drop_duplicates")}
                >
                  {cleanPhase === "analyzing" && cleaningStrategy === "drop_duplicates"
                    ? "Menganalisis ulang…"
                    : "Hapus Duplikat"}
                </Button>
              </div>
            </div>
          </div>

          {cleanError && <ErrorState title="Pembersihan gagal" reason={cleanError} />}

          {cleanReport && (
            <div className="border border-line bg-subtle p-3 flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderRadius: "var(--radius-sm)" }}>
              <span className="text-fg">
                Pembaruan terakhir:{" "}
                <strong>
                  {cleanReport.strategy === "drop_duplicates"
                    ? `${formatInt(cleanReport.rows_dropped)} duplikat dihapus`
                    : cleanReport.strategy === "impute"
                      ? `${formatInt(cleanReport.cells_imputed)} sel diisi`
                      : `${formatInt(cleanReport.rows_dropped)} baris kosong dihapus`}
                </strong>{" "}
                · Baris {formatInt(cleanReport.rows_before)} → {formatInt(cleanReport.rows_after)} · Kosong{" "}
                {formatInt(cleanReport.missing_before)} → {formatInt(cleanReport.missing_after)}
              </span>
              <span className="text-muted">Analisis otomatis telah diperbarui</span>
            </div>
          )}
        </Card>
      )}

      <Card padding="md" className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">
          Langkah analisis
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
              label: "Uji metode ML",
              done: !!mlEvaluation,
              meta: mlEvaluation ? "Sudah diuji" : "Estimasi awal",
              onClick: () => navigate("/ml"),
            },
            {
              label: "Referensi & laporan",
              done: !!research,
              onClick: () => navigate("/riset"),
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-fg">Yang perlu diperhatikan</h2>
            {analysis.quality.length === 0 ? (
              <p className="text-sm text-fg-2">
                Tidak ada masalah kualitas data yang menonjol pada pemeriksaan awal.
              </p>
            ) : (
              <ul className="space-y-3">
                {analysis.quality.slice(0, 3).map((item, idx) => (
                  <li key={idx} className="border-b border-line pb-3 last:border-b-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-fg">{item.title}</span>
                      <StatusBadge
                        kind={item.severity === "critical" ? "critical" : item.severity === "warning" ? "warning" : "info"}
                        label={item.severity === "critical" ? "Kritis" : item.severity === "warning" ? "Cek" : "Info"}
                      />
                    </div>
                    <p className="text-xs text-fg-2 leading-relaxed">{item.problem}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
            <Button variant="secondary" size="sm" onClick={() => navigate("/dataset")}>
              Bersihkan di Dataset
            </Button>
            <Button variant="ghost" size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate("/analisis/visualisasi")}>
              Visualisasi Data
            </Button>
            <Button variant="ghost" size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate("/analisis/diagnosis")}>
              Lihat semua temuan
            </Button>
          </div>
        </Card>

        <Card padding="lg" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-fg">Kemungkinan tugas machine learning</h2>
            {primaryTask ? (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-fg">
                    {primaryTask.label || primaryTask.task}
                    {primaryTask.target ? ` · target "${primaryTask.target}"` : ""}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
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
                    <p className="text-xs text-muted">Rekomendasi teratas</p>
                    <ScoreBar value={topMethod.score ?? 0} label={topMethod.method} />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-fg-2">
                {analysis.ml_intelligence.task_detection.message || "Belum ada tugas ML yang terdeteksi otomatis."}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
            <Button variant="secondary" size="sm" onClick={() => navigate("/ml")}>
              Buka ML Intelligence
            </Button>
          </div>
        </Card>
      </div>

      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-fg">Komposisi jenis kolom</h2>
          <p className="text-xs text-muted tabular-nums">
            {analysis.profile.numeric_columns} angka · {analysis.profile.categorical_columns} kategori · {analysis.profile.datetime_columns} tanggal
          </p>
        </div>
        <div className="h-2.5 w-full bg-subtle flex overflow-hidden" style={{ borderRadius: "var(--radius-sm)" }}>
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
            className="bg-line-strong/30 h-full"
            style={{ width: `${(analysis.profile.datetime_columns / colTotal) * 100}%` }}
            title={`Tanggal: ${analysis.profile.datetime_columns}`}
          />
        </div>
      </Card>
    </div>
  );
}
