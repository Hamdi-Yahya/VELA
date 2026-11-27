import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, FolderOpen, Image as ImageIcon, Upload } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Metric from "../../components/ui/Metric";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import { Select } from "../../components/ui/Input";
import { MonochromeBarChart } from "../../components/charts/MonochromeCharts";
import { analyzeVisionDataset } from "../../lib/api/vision";
import { formatBytes, formatInt, formatNumber } from "../../lib/format";
import type { VisionAnalysisResponse } from "../../lib/types.extra";

const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "bmp", "webp", "tif", "tiff"]);
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

function isSupportedVisionFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ext === "zip" || IMAGE_EXTS.has(ext);
}

/** Halaman Vision Intelligence — audit kesiapan dataset gambar atau arsip ZIP */
export default function Vision() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [task, setTask] = useState("classification");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VisionAnalysisResponse | null>(null);

  const previews = useMemo(() => {
    return files
      .filter((f) => !f.name.toLowerCase().endsWith(".zip"))
      .slice(0, 12)
      .map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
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
    if (totalSize > MAX_TOTAL_BYTES) {
      setError("Total ukuran file melebihi batas 20 MB.");
      return;
    }
    setFiles(chosen);
    setResult(null);
  };

  const handleAnalyze = async () => {
    if (!files.length) return;
    setError(null);
    setBusy(true);
    try {
      const res = await analyzeVisionDataset(files, task);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menganalisis dataset gambar.");
    } finally {
      setBusy(false);
    }
  };

  const totalSize = files.reduce((acc, f) => acc + f.size, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Alat"
        title="Vision Intelligence"
        lead="Periksa kesiapan koleksi gambar atau arsip ZIP untuk pelatihan model penglihatan komputer."
      />

      <Card padding="lg" className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-4 items-end">
          <div className="space-y-2">
            <p className="text-sm font-medium text-fg">Pilih gambar, folder berlabel, atau arsip ZIP</p>
            <p className="text-xs text-muted">
              Tips: unggah folder atau ZIP berisi subfolder per kelas (mis. <code>kucing/</code>, <code>anjing/</code>) agar distribusi kelas terdeteksi otomatis. Maksimal 20 MB.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                icon={<ImageIcon size={14} />}
                onClick={() => fileInputRef.current?.click()}
              >
                Pilih Gambar / ZIP
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<FolderOpen size={14} />}
                onClick={() => folderInputRef.current?.click()}
              >
                Pilih Folder
              </Button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <Select
                label="Target task vision"
                value={task}
                onChange={(e) => setTask(e.target.value)}
                options={[
                  { value: "classification", label: "Klasifikasi Gambar" },
                  { value: "object_detection", label: "Deteksi Objek" },
                  { value: "segmentation", label: "Segmentasi Gambar" },
                  { value: "image_similarity", label: "Kemiripan Gambar" },
                  { value: "image_clustering", label: "Clustering Gambar" },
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
              Analisis
            </Button>
          </div>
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

        {files.length > 0 && (
          <div className="border-t border-line pt-4 space-y-3">
            <p className="text-xs text-fg-2 tabular-nums">
              Terpilih: <strong className="text-fg">{formatInt(files.length)}</strong> file ({formatBytes(totalSize)})
            </p>
            {previews.length > 0 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {previews.map((p) => (
                  <div
                    key={p.url}
                    className="aspect-square border border-line bg-subtle overflow-hidden"
                    style={{ borderRadius: "var(--radius-sm)" }}
                    title={p.name}
                  >
                    <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {error && <ErrorState title="Analisis Vision gagal" reason={error} />}

      {!result && !busy && files.length === 0 && (
        <Card padding="lg">
          <div className="flex flex-col items-center text-center py-8 gap-2">
            <Eye size={28} className="text-muted" />
            <p className="text-sm font-semibold text-fg">Belum ada koleksi gambar dianalisis</p>
            <p className="text-xs text-muted max-w-md">
              Pilih beberapa gambar, folder berlabel, atau arsip ZIP di atas untuk memeriksa resolusi, keseimbangan kelas, dan kesiapan eksperimen.
            </p>
          </div>
        </Card>
      )}

      {result && (
        <div className="space-y-8">
          {/* Metrik Utama */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card padding="md">
              <Metric value={formatInt(result.analysis.total_samples)} label="Gambar Valid" />
            </Card>
            <Card padding="md">
              <Metric value={formatInt(result.analysis.class_count)} label="Kelas Terdeteksi" />
            </Card>
            <Card padding="md">
              <Metric value={formatInt(result.analysis.duplicate_count)} label="Indikasi Duplikat" />
            </Card>
            <Card padding="md">
              <Metric
                value={`${formatInt(result.analysis.dimensions.width_median)}×${formatInt(result.analysis.dimensions.height_median)}`}
                label="Resolusi Median (px)"
              />
            </Card>
          </section>

          {/* Distribusi Kelas & Karakteristik */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card padding="lg" className="space-y-3">
              <h2 className="text-base font-semibold text-fg">Distribusi kelas</h2>
              <p className="text-xs text-fg-2">{result.analysis.label_source_description}</p>
              {Object.keys(result.analysis.class_distribution).length > 0 ? (
                <MonochromeBarChart
                  data={Object.entries(result.analysis.class_distribution).map(([label, value]) => ({
                    label,
                    value,
                  }))}
                  valueLabel="Jumlah Gambar"
                  height={220}
                />
              ) : (
                <p className="text-xs text-muted py-4">
                  Tidak ada struktur label kelas yang terdeteksi dari folder atau metadata CSV.
                </p>
              )}
            </Card>

            <Card padding="lg" className="space-y-4">
              <h2 className="text-base font-semibold text-fg">Karakteristik visual & format</h2>
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                  <p className="text-muted">Kecerahan rata-rata</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {formatNumber(result.analysis.visual_characteristics.mean_brightness_0_255, 1)} / 255
                  </p>
                </div>
                <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                  <p className="text-muted">Kontras rata-rata</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {formatNumber(result.analysis.visual_characteristics.mean_contrast_luminance_std_0_255, 1)}
                  </p>
                </div>
                <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                  <p className="text-muted">Format gambar</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {Object.entries(result.analysis.formats)
                      .map(([k, v]) => `${k} (${v})`)
                      .join(", ")}
                  </p>
                </div>
                <div className="p-3 bg-subtle" style={{ borderRadius: "var(--radius-sm)" }}>
                  <p className="text-muted">File rusak / seragam</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {result.analysis.invalid_files} / {result.analysis.near_uniform_count}
                  </p>
                </div>
              </div>
            </Card>
          </section>

          {/* Kesiapan Eksperimen */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-fg">
              Pemeriksaan kesiapan ({result.readiness.selected_task})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.readiness.items.map((item) => (
                <Card key={item.name} padding="md" className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-fg">{item.name}</span>
                    <StatusBadge kind="info" label={item.status} />
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">{item.evidence}</p>
                </Card>
              ))}
            </div>
          </section>

          {/* Rekomendasi Pendekatan */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-fg">Rekomendasi pendekatan model</h2>
            {result.recommendations.warnings.map((w, i) => (
              <Card key={i} padding="sm" tone="warning" className="text-xs text-fg-2">
                {w}
              </Card>
            ))}

            <Card padding="lg" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-fg">{result.recommendations.primary.name}</h3>
                <StatusBadge kind="good" label={`Kompleksitas: ${result.recommendations.primary.complexity}`} />
              </div>
              <p className="text-xs text-fg-2 leading-relaxed">{result.recommendations.primary.reason}</p>
              <p className="text-xs text-muted">
                <strong>Kebutuhan komputasi:</strong> {result.recommendations.primary.computational_requirements}
              </p>
            </Card>

            {result.recommendations.alternatives.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.recommendations.alternatives.map((alt) => (
                  <Card key={alt.name} padding="md" className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-fg">{alt.name}</span>
                      <StatusBadge kind="info" label={alt.complexity} />
                    </div>
                    <p className="text-xs text-fg-2 leading-relaxed">{alt.reason}</p>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
