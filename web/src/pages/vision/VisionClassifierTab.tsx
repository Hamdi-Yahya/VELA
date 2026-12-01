import { useCallback, useEffect, useRef, useState } from "react";
import {
  Brain,
  CheckCircle2,
  FolderOpen,
  Image as ImageIcon,
  Play,
  RefreshCw,
  Upload,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Metric from "../../components/ui/Metric";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import { Checkbox } from "../../components/ui/Input";
import { MonochromeBarChart } from "../../components/charts/MonochromeCharts";
import {
  classifyVisionDataset,
  fetchVisionClassifierStatus,
  type VisionClassificationResponse,
  type VisionClassifierStatus,
} from "../../lib/api/vision";
import { formatBytes, formatInt, formatPercent } from "../../lib/format";
import { MAX_VISION_DATASET_BYTES } from "../../lib/visionLimits";

const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "bmp", "webp", "tif", "tiff"]);

function isSupportedVisionFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ext === "zip" || IMAGE_EXTS.has(ext);
}

/**
 * Tab Klasifikasi & Training Gambar — paritas Desktop `app/vision/image_classifier.py`:
 * - Mengecek ketersediaan OpenCV DNN + ONNX MobileNetV2 bundle
 * - Opsi unduh otomatis MobileNetV2 ONNX atau fallback instan RGB Histogram LogisticRegression
 * - Melatih classifier kustom bila folder/ZIP berlabel kelas, lalu menampilkan metrik evaluasi & confusion matrix
 */
export default function VisionClassifierTab() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [status, setStatus] = useState<VisionClassifierStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [autoDownload, setAutoDownload] = useState(false);

  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VisionClassificationResponse | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const s = await fetchVisionClassifierStatus();
      setStatus(s);
    } catch {
      setStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSelectFiles = (list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    const chosen = Array.from(list).filter(isSupportedVisionFile);
    if (!chosen.length) {
      setError("Pilih gambar (JPG, PNG, WEBP, BMP, TIFF) atau arsip ZIP berlabel.");
      return;
    }
    const totalSize = chosen.reduce((acc, f) => acc + f.size, 0);
    if (totalSize > MAX_VISION_DATASET_BYTES) {
      setError("Total ukuran dataset gambar melebihi batas 500 MB.");
      return;
    }
    setFiles(chosen);
    setResult(null);
  };

  const handleRunClassify = async () => {
    if (!files.length) return;
    setError(null);
    setBusy(true);
    try {
      const res = await classifyVisionDataset(files, { autoDownload });
      setResult(res);
      await loadStatus();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menjalankan klasifikasi gambar di server."
      );
    } finally {
      setBusy(false);
    }
  };

  const totalSize = files.reduce((acc, f) => acc + f.size, 0);
  const distEntries = Object.entries(result?.predicted_class_distribution ?? {});
  const customMl = result?.custom_ml;

  return (
    <div className="space-y-6">
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
              <Brain size={15} className="text-empiris" />
              Status Engine Klasifikasi Gambar (Desktop Parity)
            </h3>
            <p className="text-xs text-muted">
              Mendukung MobileNetV2 ONNX (OpenCV DNN) untuk fitur pretrained ImageNet serta fallback otomatis CPU RGB-Histogram LogisticRegression.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {status ? (
              <>
                <StatusBadge
                  kind={status.opencv_available ? "good" : "warning"}
                  label={status.opencv_available ? "OpenCV Siap" : "Tanpa OpenCV"}
                />
                <StatusBadge
                  kind={status.bundle_ready ? "good" : "info"}
                  label={
                    status.bundle_ready
                      ? `${status.model_name} Siap`
                      : "Mode Baseline CPU"
                  }
                />
              </>
            ) : (
              <StatusBadge kind="warning" label="Backend belum terdeteksi" />
            )}
            <Button
              variant="ghost"
              size="sm"
              loading={loadingStatus}
              icon={<RefreshCw size={12} />}
              onClick={() => void loadStatus()}
            >
              Cek
            </Button>
          </div>
        </div>

        <Checkbox
          label="Izinkan server mengunduh MobileNetV2 ONNX (~14 MB) otomatis bila belum terpasang"
          checked={autoDownload}
          onChange={(e) => setAutoDownload(e.target.checked)}
        />
      </Card>

      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
              <ImageIcon size={15} className="text-empiris" />
              Pilih Dataset Gambar / Folder Berlabel / ZIP
            </h3>
            <p className="text-xs text-muted">
              Untuk melatih & mengevaluasi classifier kustom (holdout accuracy, macro F1, confusion matrix), gunakan folder atau ZIP berisi minimal 2 subfolder kelas dengan beberapa gambar per kelas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.bmp,.webp,.tif,.tiff,.zip"
              className="hidden"
              onChange={(e) => handleSelectFiles(e.target.files)}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
              className="hidden"
              onChange={(e) => handleSelectFiles(e.target.files)}
            />
            <Button
              variant="secondary"
              size="sm"
              icon={<Upload size={13} />}
              onClick={() => fileInputRef.current?.click()}
            >
              Pilih Gambar / ZIP
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<FolderOpen size={13} />}
              onClick={() => folderInputRef.current?.click()}
            >
              Pilih Folder Berkelas
            </Button>
            <Button
              variant="empiris"
              size="sm"
              loading={busy}
              disabled={!files.length}
              icon={<Play size={13} />}
              onClick={() => void handleRunClassify()}
            >
              Jalankan Klasifikasi
            </Button>
          </div>
        </div>

        {files.length > 0 && (
          <p className="text-xs text-fg-2">
            Terpilih <strong>{formatInt(files.length)} file</strong> (
            {formatBytes(totalSize)}).
          </p>
        )}
      </Card>

      {error && (
        <ErrorState
          title="Klasifikasi Gambar Gagal"
          reason={error}
          onRetry={() => {
            void handleRunClassify();
          }}
        />
      )}

      {result && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Metric
              label="Total Gambar Terklasifikasi"
              value={`${formatInt(result.classified_count)} / ${formatInt(result.total_files)}`}
            />
            <Metric
              label="Rata-rata Skor Top-1"
              value={formatPercent(result.mean_top1_score * 100)}
            />
            <Metric
              label="Holdout Accuracy"
              value={
                customMl?.accuracy !== undefined
                  ? formatPercent(customMl.accuracy * 100)
                  : "—"
              }
            />
            <Metric
              label="Macro F1-Score"
              value={
                customMl?.macro_f1 !== undefined
                  ? formatPercent(customMl.macro_f1 * 100)
                  : "—"
              }
            />
          </div>

          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-good" />
                <span className="text-sm font-semibold text-fg">
                  Model: {result.model} ({result.model_version})
                </span>
              </div>
              {customMl && (
                <StatusBadge
                  kind={
                    customMl.status === "evaluated" || customMl.status === "ok"
                      ? "good"
                      : "info"
                  }
                  label={
                    customMl.status === "evaluated" || customMl.status === "ok"
                      ? `Custom Classifier: ${customMl.selected_model || customMl.method || "Terlatih"}`
                      : customMl.status
                  }
                />
              )}
            </div>
            {result.method_note && (
              <p className="text-xs text-fg-2 leading-relaxed">{result.method_note}</p>
            )}
            {customMl?.note && (
              <p className="text-xs text-muted leading-relaxed">{customMl.note}</p>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {distEntries.length > 0 && (
              <Card padding="md" className="space-y-3">
                <h4 className="text-sm font-semibold text-fg">
                  Distribusi Prediksi Kelas
                </h4>
                <MonochromeBarChart
                  data={distEntries.slice(0, 12).map(([label, value]) => ({
                    label,
                    value,
                  }))}
                  height={240}
                />
              </Card>
            )}

            {customMl?.confusion_matrix && customMl.classes && (
              <Card padding="md" className="space-y-3 overflow-x-auto">
                <h4 className="text-sm font-semibold text-fg">
                  Confusion Matrix Evaluasi Holdout
                </h4>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="py-1.5 px-2 text-left">Aktual \ Prediksi</th>
                      {customMl.classes.map((cls) => (
                        <th key={cls} className="py-1.5 px-2 text-right">
                          {cls}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {customMl.confusion_matrix.map((row, rIdx) => (
                      <tr key={rIdx} className="border-b border-line-subtle">
                        <td className="py-1.5 px-2 font-medium text-fg">
                          {customMl.classes?.[rIdx] ?? `Kelas ${rIdx}`}
                        </td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`py-1.5 px-2 text-right font-mono ${
                              rIdx === cIdx ? "font-bold text-empiris" : "text-fg-2"
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </div>

          {result.sample_predictions.length > 0 && (
            <Card padding="md" className="space-y-3 overflow-x-auto">
              <h4 className="text-sm font-semibold text-fg">
                Sampel Prediksi Top-K ({result.sample_predictions.length} gambar)
              </h4>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 px-2 text-left">Berkas</th>
                    <th className="py-2 px-2 text-left">Label Asal</th>
                    <th className="py-2 px-2 text-left">Prediksi Top-K</th>
                  </tr>
                </thead>
                <tbody>
                  {result.sample_predictions.slice(0, 24).map((item, idx) => (
                    <tr key={`${item.name}-${idx}`} className="border-b border-line-subtle">
                      <td className="py-2 px-2 font-mono text-fg">{item.name}</td>
                      <td className="py-2 px-2 text-fg-2">
                        {item.folder_csv_label || "—"}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex flex-wrap gap-1.5">
                          {item.predictions.slice(0, 3).map((p, pIdx) => (
                            <StatusBadge
                              key={`${p.label}-${pIdx}`}
                              kind={pIdx === 0 ? "empiris" : "info"}
                              label={`${p.label} (${formatPercent(p.score * 100)})`}
                            />
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
