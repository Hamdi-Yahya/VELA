import type { DragEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderOpen,
  Image as ImageIcon,
  RotateCcw,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Metric from "../../components/ui/Metric";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import ScoreBar from "../../components/ui/ScoreBar";
import Tabs from "../../components/ui/Tabs";
import { Dialog } from "../../components/ui/Dialog";
import { Select } from "../../components/ui/Input";
import { MonochromeBarChart } from "../../components/charts/MonochromeCharts";
import VideoAuditTab from "./VideoAuditTab";
import VisionClassifierTab from "./VisionClassifierTab";
import { analyzeVisionDataset } from "../../lib/api/vision";
import { formatBytes, formatInt, formatNumber } from "../../lib/format";
import type { VisionAnalysisResponse } from "../../lib/types.extra";
import { MAX_VISION_DATASET_BYTES } from "../../lib/visionLimits";

const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "bmp", "webp", "tif", "tiff"]);

function isSupportedVisionFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ext === "zip" || IMAGE_EXTS.has(ext);
}

/** Halaman Vision Intelligence — patuh pada design.md §8.9 */
export default function Vision() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<"image" | "classifier" | "video">("image");
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [task, setTask] = useState("classification");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VisionAnalysisResponse | null>(null);

  const [inspectIdx, setInspectIdx] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);

  const previews = useMemo(() => {
    return files
      .filter((f) => !f.name.toLowerCase().endsWith(".zip"))
      .slice(0, 16)
      .map((f) => ({
        name: f.name,
        size: f.size,
        url: URL.createObjectURL(f),
      }));
  }, [files]);

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const handleSelectFiles = (list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    const chosen = Array.from(list).filter(isSupportedVisionFile);
    if (!chosen.length) {
      setError("Pilih file gambar (JPG, PNG, WEBP, BMP, TIFF) atau arsip ZIP.");
      return;
    }
    const totalSize = chosen.reduce((acc, f) => acc + f.size, 0);
    if (totalSize > MAX_VISION_DATASET_BYTES) {
      setError("Total ukuran dataset gambar melebihi batas 500 MB.");
      return;
    }
    setFiles(chosen);
    setResult(null);
    setInspectIdx(null);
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
    try {
      const res = await analyzeVisionDataset(files, task);
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menganalisis dataset gambar."
      );
    } finally {
      setBusy(false);
    }
  };

  const openInspector = (idx: number) => {
    setInspectIdx(idx);
    setZoom(1);
  };

  const totalSize = files.reduce((acc, f) => acc + f.size, 0);
  const activePreview =
    inspectIdx !== null ? previews[inspectIdx] ?? null : null;

  const classDistribution = result?.analysis?.class_distribution ?? {};
  const formats = result?.analysis?.formats ?? {};

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Kompas Empiris · Computer Vision"
        compass="empiris"
        title="Vision Intelligence"
        lead="Audit kualitas koleksi gambar (resolusi, kecerahan, keseimbangan kelas) maupun koleksi klip video (durasi, keyframe, rasio aspek) beserta saran arsitektur model."
      />

      <Tabs
        value={activeTab}
        onValueChange={(id) => setActiveTab(id as "image" | "classifier" | "video")}
        compass="empiris"
        items={[
          {
            value: "image",
            label: "Audit Dataset Gambar",
            badge: files.length > 0 ? files.length : undefined,
            content: (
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
              ? "border-line-strong bg-subtle"
              : "border-line hover:border-line-strong bg-surface",
          ].join(" ")}
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <div
            className="w-10 h-10 mx-auto flex items-center justify-center bg-subtle border border-line text-fg"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <ImageIcon size={18} />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-fg">
              {dragging
                ? "Lepaskan gambar atau ZIP di sini"
                : "Seret gambar / arsip ZIP ke sini, atau pilih folder berlabel"}
            </p>
            <p className="text-xs text-muted max-w-lg mx-auto">
              Tip: unggah folder atau ZIP berisi subfolder per kelas (mis.{" "}
              <code className="font-mono">kucing/</code>,{" "}
              <code className="font-mono">anjing/</code>) agar distribusi kelas terdeteksi otomatis. Maksimal 500 MB.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              icon={<ImageIcon size={14} />}
              onClick={() => fileInputRef.current?.click()}
            >
              Pilih gambar / ZIP
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<FolderOpen size={14} />}
              onClick={() => folderInputRef.current?.click()}
            >
              Pilih folder
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end justify-between border-t border-line pt-4">
          <div className="w-full sm:w-72">
            <Select
              label="Target tugas vision"
              value={task}
              onChange={(e) => setTask(e.target.value)}
              options={[
                { value: "classification", label: "Klasifikasi gambar" },
                { value: "object_detection", label: "Deteksi objek" },
                { value: "segmentation", label: "Segmentasi gambar" },
                { value: "image_similarity", label: "Kemiripan gambar" },
                { value: "image_clustering", label: "Clustering gambar" },
              ]}
            />
          </div>
          <Button
            variant="primary"
            icon={<Upload size={14} />}
            loading={busy}
            disabled={!files.length}
            onClick={handleAnalyze}
          >
            Analisis koleksi ({formatInt(files.length)})
          </Button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".zip,.jpg,.jpeg,.png,.bmp,.webp,.tif,.tiff"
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

        {/* Galeri Thumbnail — klik untuk Zoom/Inspeksi */}
        {files.length > 0 && (
          <div className="border-t border-line pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-fg-2 tabular-nums">
                Terpilih:{" "}
                <strong className="text-fg">{formatInt(files.length)}</strong>{" "}
                file ({formatBytes(totalSize)})
              </p>
              {previews.length > 0 && (
                <span className="text-muted">
                  Klik gambar untuk zoom & inspeksi
                </span>
              )}
            </div>

            {previews.length > 0 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5">
                {previews.map((p, idx) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => openInspector(idx)}
                    className="group relative aspect-square border border-line hover:border-line-strong bg-subtle overflow-hidden transition-colors cursor-zoom-in"
                    style={{ borderRadius: "var(--radius-sm)" }}
                    title={`Inspeksi ${p.name}`}
                  >
                    <img
                      src={p.url}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-0 bg-inverse/0 group-hover:bg-inverse/40 transition-colors flex items-center justify-center">
                      <ZoomIn
                        size={16}
                        className="text-on-inverse opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {error && <ErrorState title="Analisis Vision gagal" reason={error} />}

      {!result && !busy && files.length === 0 && (
        <Card padding="lg">
          <div className="flex flex-col items-center text-center py-6 gap-2">
            <Eye size={24} className="text-muted" />
            <p className="text-sm font-semibold text-fg">
              Belum ada koleksi gambar dianalisis
            </p>
            <p className="text-xs text-muted max-w-md leading-relaxed">
              Pilih beberapa gambar, folder berlabel, atau arsip ZIP di atas untuk memeriksa resolusi, kecerahan, keseimbangan kelas, dan rekomendasi arsitektur model.
            </p>
          </div>
        </Card>
      )}

      {result && (
        <div className="space-y-8 dora-panel-enter">
          {/* Metrik Utama */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card padding="md">
              <Metric
                value={formatInt(result.analysis?.total_samples)}
                label="Gambar valid"
              />
            </Card>
            <Card padding="md">
              <Metric
                value={formatInt(result.analysis?.class_count)}
                label="Kelas terdeteksi"
              />
            </Card>
            <Card padding="md">
              <Metric
                value={formatInt(result.analysis?.duplicate_count)}
                label="Indikasi duplikat"
              />
            </Card>
            <Card padding="md">
              <Metric
                value={`${formatInt(result.analysis?.dimensions?.width_median)}×${formatInt(result.analysis?.dimensions?.height_median)}`}
                label="Resolusi median (px)"
              />
            </Card>
          </section>

          {/* Distribusi Kelas & Karakteristik */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card padding="lg" className="space-y-3">
              <h2 className="text-base font-semibold text-fg">Distribusi kelas</h2>
              <p className="text-xs text-fg-2">
                {result.analysis?.label_source_description}
              </p>
              {Object.keys(classDistribution).length > 0 ? (
                <MonochromeBarChart
                  data={Object.entries(classDistribution).map(([label, value]) => ({
                    label,
                    value,
                  }))}
                  valueLabel="Jumlah gambar"
                  height={230}
                  exportName="vision_distribusi_kelas"
                  exportTitle="Distribusi Kelas Dataset Gambar"
                />
              ) : (
                <p className="text-xs text-muted py-4">
                  Tidak ada struktur label kelas yang terdeteksi dari folder atau metadata CSV.
                </p>
              )}
            </Card>

            <Card padding="lg" className="space-y-4">
              <h2 className="text-base font-semibold text-fg">
                Karakteristik visual & format
              </h2>
              <div className="space-y-3">
                <ScoreBar
                  label={`Kecerahan rata-rata (${formatNumber(result.analysis?.visual_characteristics?.mean_brightness_0_255, 1)} / 255)`}
                  value={
                    ((result.analysis?.visual_characteristics
                      ?.mean_brightness_0_255 ?? 0) /
                      255) *
                    100
                  }
                />
                <ScoreBar
                  label={`Kontras rata-rata (${formatNumber(result.analysis?.visual_characteristics?.mean_contrast_luminance_std_0_255, 1)})`}
                  value={Math.min(
                    100,
                    ((result.analysis?.visual_characteristics
                      ?.mean_contrast_luminance_std_0_255 ?? 0) /
                      128) *
                      100
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums pt-2">
                <div
                  className="p-3 bg-subtle border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <p className="text-muted">Format gambar</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {Object.keys(formats).length > 0
                      ? Object.entries(formats)
                          .map(([k, v]) => `${k} (${v})`)
                          .join(", ")
                      : "—"}
                  </p>
                </div>
                <div
                  className="p-3 bg-subtle border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <p className="text-muted">File rusak / seragam</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {formatInt(result.analysis?.invalid_files)} /{" "}
                    {formatInt(result.analysis?.near_uniform_count)}
                  </p>
                </div>
              </div>
            </Card>
          </section>

          {/* Kesiapan Eksperimen */}
          {(result.readiness?.items?.length ?? 0) > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-fg">
                Pemeriksaan kesiapan ({result.readiness.selected_task})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.readiness.items.map((item) => (
                  <Card key={item.name} padding="md" className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-fg">
                        {item.name}
                      </span>
                      <StatusBadge kind="info" label={item.status} />
                    </div>
                    <p className="text-xs text-fg-2 leading-relaxed">
                      {item.evidence}
                    </p>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {/* Rekomendasi Pendekatan */}
          {result.recommendations && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-fg">
                Rekomendasi pendekatan model
              </h2>
              {(result.recommendations.warnings ?? []).map((w, i) => (
                <Card key={i} padding="sm" tone="warning" className="text-xs text-fg-2">
                  {w}
                </Card>
              ))}

              {result.recommendations.primary && (
                <Card padding="lg" className="space-y-2 border-line-strong">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="px-2 py-0.5 text-[11px] font-semibold bg-inverse text-on-inverse"
                        style={{ borderRadius: "var(--radius-sm)" }}
                      >
                        Rekomendasi utama
                      </span>
                      <h3 className="text-sm font-bold text-fg">
                        {result.recommendations.primary.name}
                      </h3>
                    </div>
                    <StatusBadge
                      kind="info"
                      label={`Kompleksitas: ${result.recommendations.primary.complexity}`}
                    />
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">
                    {result.recommendations.primary.reason}
                  </p>
                  <p className="text-xs text-muted">
                    <strong className="text-fg-2">Kebutuhan komputasi:</strong>{" "}
                    {result.recommendations.primary.computational_requirements}
                  </p>
                </Card>
              )}

              {(result.recommendations.alternatives?.length ?? 0) > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {result.recommendations.alternatives.map((alt) => (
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
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Dialog Zoom & Inspeksi Gambar */}
      <Dialog
        open={activePreview !== null}
        onClose={() => setInspectIdx(null)}
        title={activePreview?.name ?? "Inspeksi gambar"}
        description={
          activePreview
            ? `${formatBytes(activePreview.size)} · Gambar ${(inspectIdx ?? 0) + 1} dari ${previews.length}`
            : undefined
        }
        size="lg"
      >
        {activePreview && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ZoomOut size={13} />}
                  onClick={() =>
                    setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
                  }
                >
                  Perkecil
                </Button>
                <span className="px-2 text-xs font-mono tabular-nums text-fg-2">
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ZoomIn size={13} />}
                  onClick={() =>
                    setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))
                  }
                >
                  Perbesar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<RotateCcw size={13} />}
                  onClick={() => setZoom(1)}
                >
                  Reset
                </Button>
              </div>

              {previews.length > 1 && (
                <div className="inline-flex items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ChevronLeft size={14} />}
                    onClick={() =>
                      setInspectIdx((i) =>
                        i === null
                          ? 0
                          : (i - 1 + previews.length) % previews.length
                      )
                    }
                    aria-label="Gambar sebelumnya"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ChevronRight size={14} />}
                    onClick={() =>
                      setInspectIdx((i) =>
                        i === null ? 0 : (i + 1) % previews.length
                      )
                    }
                    aria-label="Gambar berikutnya"
                  />
                </div>
              )}
            </div>

            <div
              className="border border-line bg-subtle h-[55vh] overflow-auto flex items-center justify-center p-4"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <img
                src={activePreview.url}
                alt={activePreview.name}
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: "transform 160ms ease-out",
                }}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </div>
        )}
      </Dialog>
              </div>
            ),
          },
          {
            value: "classifier",
            label: "Klasifikasi & Training Gambar",
            badge: "ONNX / ML",
            content: <VisionClassifierTab />,
          },
          {
            value: "video",
            label: "Audit Dataset Video",
            badge: "Lokal",
            content: <VideoAuditTab />,
          },
        ]}
      />
    </div>
  );
}
