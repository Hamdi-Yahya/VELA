import type { DragEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  Film,
  FolderOpen,
  Play,
  Upload,
  Video as VideoIcon,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Metric from "../../components/ui/Metric";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import ScoreBar from "../../components/ui/ScoreBar";
import { Dialog } from "../../components/ui/Dialog";
import { Select } from "../../components/ui/Input";
import { MonochromeBarChart } from "../../components/charts/MonochromeCharts";
import {
  auditVideoCollection,
  isSupportedVideoFile,
  type VideoAuditReport,
  type VideoClipMetric,
} from "../../lib/videoAudit";
import { formatBytes, formatInt, formatNumber } from "../../lib/format";
import { MAX_VISION_DATASET_BYTES } from "../../lib/visionLimits";

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0 dtk";
  if (sec < 60) return `${formatNumber(sec, 1)} dtk`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${s}d`;
}

/** Tab Audit Dataset Video — ekstraksi metadata & keyframe lokal 100% di browser (tanpa unggah file berat) */
export default function VideoAuditTab() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [task, setTask] = useState("action_recognition");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<VideoAuditReport | null>(null);
  const [inspectClip, setInspectClip] = useState<VideoClipMetric | null>(null);

  // Bersihkan ObjectURL saat laporan berubah atau unmount
  useEffect(() => {
    return () => {
      report?.clips.forEach((c) => URL.revokeObjectURL(c.objectUrl));
    };
  }, [report]);

  const handleSelectFiles = (list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    const chosen = Array.from(list).filter(isSupportedVideoFile);
    if (!chosen.length) {
      setError(
        "Pilih file video yang didukung (MP4, WEBM, MOV, MKV, AVI, M4V)."
      );
      return;
    }
    if (chosen.length > 60) {
      setError("Maksimal 60 klip video per sesi audit di browser.");
      return;
    }
    const totalSize = chosen.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > MAX_VISION_DATASET_BYTES) {
      setError("Total ukuran koleksi video melebihi batas 500 MB.");
      return;
    }
    setFiles(chosen);
    setReport(null);
    setInspectClip(null);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleSelectFiles(e.dataTransfer.files);
  };

  const handleAnalyze = async () => {
    if (!files.length) return;
    setError(null);
    setBusy(true);
    setProgress({ done: 0, total: files.length });
    try {
      const res = await auditVideoCollection(files, task, (done, total) => {
        setProgress({ done, total });
      });
      setReport(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengaudit koleksi video."
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const totalSize = files.reduce((a, f) => a + f.size, 0);

  return (
    <div className="space-y-8">
      {/* Area Upload & Kontrol */}
      <Card padding="lg" className="space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setDragging(false);
          }}
          onDrop={handleDrop}
          className={[
            "border border-dashed p-6 text-center transition-colors space-y-3",
            dragging
              ? "border-empiris bg-subtle"
              : "border-line hover:border-line-strong bg-surface",
          ].join(" ")}
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <div
            className="w-10 h-10 mx-auto flex items-center justify-center bg-subtle border border-line text-empiris"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <Film size={18} />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-fg">
              {dragging
                ? "Lepaskan koleksi video di sini"
                : "Seret klip video (MP4/WEBM/MOV) atau pilih folder berlabel per kelas"}
            </p>
            <p className="text-xs text-muted max-w-xl mx-auto">
              Diproses <strong>100% lokal di browser</strong> tanpa unggah ke
              server. Gunakan struktur subfolder per kelas (mis.{" "}
              <code className="font-mono">berjalan/</code>,{" "}
              <code className="font-mono">berlari/</code>) agar distribusi kelas
              terdeteksi otomatis. Maksimal 500 MB per koleksi.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              icon={<VideoIcon size={14} />}
              onClick={() => fileInputRef.current?.click()}
            >
              Pilih file video
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<FolderOpen size={14} />}
              onClick={() => folderInputRef.current?.click()}
            >
              Pilih folder berlabel
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end justify-between border-t border-line pt-4">
          <div className="w-full sm:w-72">
            <Select
              label="Target tugas video"
              value={task}
              onChange={(e) => setTask(e.target.value)}
              options={[
                {
                  value: "action_recognition",
                  label: "Pengenalan aksi (Action Recognition)",
                },
                {
                  value: "video_classification",
                  label: "Klasifikasi klip video",
                },
                {
                  value: "temporal_detection",
                  label: "Deteksi & pelacakan objek lintas frame",
                },
                {
                  value: "video_anomaly",
                  label: "Deteksi anomali rekaman video",
                },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {files.length > 0 && (
              <span className="text-xs text-fg-2 tabular-nums">
                Terpilih: <strong className="text-fg">{formatInt(files.length)}</strong>{" "}
                klip ({formatBytes(totalSize)})
              </span>
            )}
            <Button
              variant="empiris"
              icon={<Upload size={14} />}
              loading={busy}
              disabled={!files.length}
              onClick={() => void handleAnalyze()}
            >
              {progress
                ? `Memindai (${progress.done}/${progress.total})…`
                : `Audit koleksi video (${formatInt(files.length)})`}
            </Button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="video/*,.mp4,.webm,.mov,.mkv,.avi,.m4v"
          className="sr-only"
          onChange={(e) => {
            handleSelectFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          // @ts-expect-error webkitdirectory is supported in Chromium/Firefox for folder uploads
          webkitdirectory=""
          className="sr-only"
          onChange={(e) => {
            handleSelectFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </Card>

      {error && <ErrorState title="Audit video gagal" reason={error} />}

      {!report && !busy && files.length === 0 && (
        <Card padding="lg">
          <div className="flex flex-col items-center text-center py-6 gap-2">
            <Film size={24} className="text-muted" />
            <p className="text-sm font-semibold text-fg">
              Belum ada koleksi video diaudit
            </p>
            <p className="text-xs text-muted max-w-md leading-relaxed">
              Pilih klip video atau folder berlabel di atas untuk memeriksa
              resolusi, durasi, rasio aspek, kualitas pencahayaan keyframe,
              keseimbangan kelas, serta rekomendasi arsitektur video AI.
            </p>
          </div>
        </Card>
      )}

      {report && (
        <div className="space-y-8 vela-panel-enter">
          {/* Metrik Utama */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card padding="md">
              <Metric
                value={formatInt(report.validCount)}
                label="Klip video valid"
              />
            </Card>
            <Card padding="md">
              <Metric
                value={formatDuration(report.duration.median)}
                label={`Durasi median (total ${formatDuration(report.duration.total)})`}
              />
            </Card>
            <Card padding="md">
              <Metric
                value={
                  report.resolutionMedian.width > 0
                    ? `${formatInt(report.resolutionMedian.width)}×${formatInt(report.resolutionMedian.height)}`
                    : "—"
                }
                label="Resolusi median (px)"
              />
            </Card>
            <Card padding="md">
              <Metric
                value={formatInt(report.classCount)}
                label="Kelas subfolder terdeteksi"
              />
            </Card>
          </section>

          {/* Galeri Keyframe — klik untuk putar & inspeksi */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-fg">
                Pratinjau keyframe &amp; metadata klip
              </h2>
              <span className="text-xs text-muted">
                Klik kartu klip untuk memutar video &amp; melihat detail teknis
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {report.clips.slice(0, 20).map((clip) => (
                <button
                  key={clip.id}
                  type="button"
                  onClick={() => setInspectClip(clip)}
                  className="group text-left border border-line hover:border-empiris bg-surface overflow-hidden transition-colors cursor-pointer flex flex-col"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <div className="relative aspect-video bg-subtle flex items-center justify-center overflow-hidden">
                    {clip.thumbnailUrl ? (
                      <img
                        src={clip.thumbnailUrl}
                        alt={clip.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Film size={20} className="text-muted" />
                    )}
                    <span className="absolute inset-0 bg-inverse/0 group-hover:bg-inverse/40 transition-colors flex items-center justify-center">
                      <Play
                        size={18}
                        className="text-on-inverse opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                    </span>
                    {clip.valid && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 text-[10px] font-mono bg-black/75 text-white rounded">
                        {formatDuration(clip.durationSec)}
                      </span>
                    )}
                  </div>
                  <div className="p-2 space-y-0.5">
                    <p className="text-[11px] font-semibold text-fg truncate">
                      {clip.name}
                    </p>
                    <p className="text-[10px] font-mono text-muted truncate">
                      {clip.valid
                        ? `${clip.width}×${clip.height}${clip.label ? ` · ${clip.label}` : ""}`
                        : "Gagal didekode"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Distribusi Kelas / Rasio Aspek & Karakteristik Visual */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card padding="lg" className="space-y-3">
              <h2 className="text-base font-semibold text-fg">
                {report.classCount > 0
                  ? "Distribusi kelas video"
                  : "Distribusi rasio aspek"}
              </h2>
              {report.classCount > 0 ? (
                <MonochromeBarChart
                  data={Object.entries(report.classDistribution).map(
                    ([label, value]) => ({ label, value })
                  )}
                  valueLabel="Jumlah klip"
                  height={220}
                  exportName="vision_video_distribusi_kelas"
                  exportTitle="Distribusi Kelas Dataset Video"
                />
              ) : (
                <MonochromeBarChart
                  data={Object.entries(report.aspectBuckets).map(
                    ([label, value]) => ({ label, value })
                  )}
                  valueLabel="Jumlah klip"
                  height={220}
                  exportName="vision_video_rasio_aspek"
                  exportTitle="Distribusi Rasio Aspek Video"
                />
              )}
            </Card>

            <Card padding="lg" className="space-y-4">
              <h2 className="text-base font-semibold text-fg">
                Karakteristik temporal, pencahayaan &amp; format
              </h2>
              <div className="space-y-3">
                <ScoreBar
                  label={`Kecerahan keyframe rata-rata (${formatNumber(report.meanBrightness, 1)} / 255)`}
                  value={(report.meanBrightness / 255) * 100}
                />
                <ScoreBar
                  label={`Kontras keyframe rata-rata (${formatNumber(report.meanContrast, 1)})`}
                  value={Math.min(100, (report.meanContrast / 128) * 100)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums pt-2">
                <div
                  className="p-3 bg-subtle border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <p className="text-muted">Rentang durasi</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {formatDuration(report.duration.min)} –{" "}
                    {formatDuration(report.duration.max)}
                  </p>
                </div>
                <div
                  className="p-3 bg-subtle border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <p className="text-muted">Format / Gagal baca</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {Object.entries(report.formats)
                      .map(([k, v]) => `${k} (${v})`)
                      .join(", ") || "—"}{" "}
                    · {formatInt(report.invalidCount)} gagal
                  </p>
                </div>
              </div>
            </Card>
          </section>

          {/* Kesiapan Eksperimen */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-fg">
              Pemeriksaan kesiapan eksperimen video
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.readiness.map((item) => (
                <Card key={item.name} padding="md" className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-fg">
                      {item.name}
                    </span>
                    <StatusBadge
                      kind={
                        item.status === "Siap"
                          ? "good"
                          : item.status === "Perhatian"
                            ? "warning"
                            : "critical"
                      }
                      label={item.status}
                    />
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    {item.evidence}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          {/* Rekomendasi Arsitektur Video AI */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-fg">
              Rekomendasi arsitektur model video
            </h2>
            {report.warnings.map((w, i) => (
              <Card
                key={i}
                padding="sm"
                tone="warning"
                className="text-xs text-fg-2"
              >
                {w}
              </Card>
            ))}

            <Card padding="lg" className="space-y-2 border-empiris">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge kind="empiris" label="Rekomendasi utama" />
                  <h3 className="text-sm font-bold text-fg">
                    {report.primaryRec.name}
                  </h3>
                </div>
                <StatusBadge
                  kind="info"
                  label={`Kompleksitas: ${report.primaryRec.complexity}`}
                />
              </div>
              <p className="text-xs text-fg-2 leading-relaxed">
                {report.primaryRec.reason}
              </p>
              <p className="text-xs text-muted">
                <strong className="text-fg-2">Estimasi komputasi:</strong>{" "}
                {report.primaryRec.computeNote}
              </p>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.alternativeRecs.map((alt) => (
                <Card key={alt.name} padding="md" className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-fg">
                      {alt.name}
                    </span>
                    <StatusBadge kind="info" label={alt.complexity} />
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    {alt.reason}
                  </p>
                  <p className="text-[11px] text-muted">{alt.computeNote}</p>
                </Card>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Dialog Inspeksi Klip Video */}
      <Dialog
        open={inspectClip !== null}
        onClose={() => setInspectClip(null)}
        title={inspectClip?.name ?? "Inspeksi video"}
        description={
          inspectClip
            ? `${formatBytes(inspectClip.size)} · ${inspectClip.format}${inspectClip.label ? ` · Kelas: ${inspectClip.label}` : ""}`
            : undefined
        }
        size="lg"
      >
        {inspectClip && (
          <div className="space-y-4 text-xs">
            {inspectClip.valid ? (
              <div
                className="bg-black border border-line overflow-hidden"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <video
                  src={inspectClip.objectUrl}
                  controls
                  className="w-full max-h-[50vh] mx-auto"
                />
              </div>
            ) : (
              <ErrorState
                title="Video tidak dapat diputar di browser"
                reason={
                  inspectClip.error ||
                  "Codec file ini tidak didukung oleh pemutar HTML5 browser."
                }
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div
                className="p-2.5 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-muted">Resolusi</p>
                <p className="font-semibold text-fg mt-0.5">
                  {inspectClip.valid
                    ? `${inspectClip.width}×${inspectClip.height} px`
                    : "—"}
                </p>
              </div>
              <div
                className="p-2.5 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-muted">Durasi</p>
                <p className="font-semibold text-fg mt-0.5">
                  {formatDuration(inspectClip.durationSec)}
                </p>
              </div>
              <div
                className="p-2.5 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-muted">Rasio aspek</p>
                <p className="font-semibold text-fg mt-0.5">
                  {inspectClip.aspectBucket}
                </p>
              </div>
              <div
                className="p-2.5 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <p className="text-muted">Kecerahan / Kontras</p>
                <p className="font-semibold text-fg mt-0.5">
                  {inspectClip.brightness !== null
                    ? `${formatNumber(inspectClip.brightness, 0)} / ${formatNumber(inspectClip.contrast ?? 0, 0)}`
                    : "—"}
                </p>
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
