import { MAX_VISION_DATASET_BYTES } from "./visionLimits";

export interface VideoClipMetric {
  id: string;
  name: string;
  size: number;
  format: string;
  label: string | null;
  valid: boolean;
  width: number;
  height: number;
  durationSec: number;
  aspectBucket: string;
  brightness: number | null;
  contrast: number | null;
  thumbnailUrl: string | null;
  objectUrl: string;
  error?: string;
}

export interface VideoReadinessItem {
  name: string;
  status: "Siap" | "Perhatian" | "Kurang";
  evidence: string;
}

export interface VideoModelRecommendation {
  name: string;
  complexity: "Ringan" | "Menengah" | "Tinggi";
  reason: string;
  computeNote: string;
}

export interface VideoAuditReport {
  task: string;
  totalFiles: number;
  validCount: number;
  invalidCount: number;
  totalBytes: number;
  classCount: number;
  classDistribution: Record<string, number>;
  imbalanceRatio: number | null;
  formats: Record<string, number>;
  aspectBuckets: Record<string, number>;
  resolutionMedian: { width: number; height: number };
  duration: {
    min: number;
    mean: number;
    median: number;
    max: number;
    total: number;
  };
  meanBrightness: number;
  meanContrast: number;
  clips: VideoClipMetric[];
  readiness: VideoReadinessItem[];
  primaryRec: VideoModelRecommendation;
  alternativeRecs: VideoModelRecommendation[];
  warnings: string[];
}

export const VIDEO_EXTS = new Set([
  "mp4",
  "webm",
  "mov",
  "mkv",
  "avi",
  "m4v",
  "ogg",
]);

export function isSupportedVideoFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return VIDEO_EXTS.has(ext) || file.type.startsWith("video/");
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function classifyAspect(w: number, h: number): string {
  if (!w || !h) return "Tidak diketahui";
  const r = w / h;
  if (Math.abs(r - 16 / 9) < 0.14) return "16:9 (Lanskap)";
  if (Math.abs(r - 9 / 16) < 0.12) return "9:16 (Vertikal)";
  if (Math.abs(r - 4 / 3) < 0.12) return "4:3 (Klasik)";
  if (Math.abs(r - 1) < 0.12) return "1:1 (Persegi)";
  return r > 1 ? "Lanskap Lainnya" : "Potret Lainnya";
}

function inferLabelFromFile(file: File): string | null {
  const rel = (file as File & { webkitRelativePath?: string })
    .webkitRelativePath;
  if (!rel) return null;
  const parts = rel.split("/").filter(Boolean);
  if (parts.length >= 3) {
    return parts[parts.length - 2];
  }
  if (parts.length === 2) {
    return parts[0];
  }
  return null;
}

function probeSingleVideo(file: File): Promise<VideoClipMetric> {
  const objectUrl = URL.createObjectURL(file);
  const ext = (file.name.split(".").pop() || "video").toUpperCase();
  const label = inferLabelFromFile(file);

  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    let settled = false;
    const finish = (metric: VideoClipMetric) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      resolve(metric);
    };

    const timer = setTimeout(() => {
      finish({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        format: ext,
        label,
        valid: false,
        width: 0,
        height: 0,
        durationSec: 0,
        aspectBucket: "Tidak diketahui",
        brightness: null,
        contrast: null,
        thumbnailUrl: null,
        objectUrl,
        error: "Waktu pembacaan metadata habis (codec mungkin tidak didukung browser).",
      });
    }, 6500);

    video.onerror = () => {
      finish({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        format: ext,
        label,
        valid: false,
        width: 0,
        height: 0,
        durationSec: 0,
        aspectBucket: "Tidak diketahui",
        brightness: null,
        contrast: null,
        thumbnailUrl: null,
        objectUrl,
        error: "Browser tidak dapat mendekode format/codec video ini.",
      });
    };

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;

      const seekTarget =
        durationSec > 0.4 ? Math.min(1.5, durationSec * 0.25) : 0;

      const captureFrame = () => {
        let thumbnailUrl: string | null = null;
        let brightness: number | null = null;
        let contrast: number | null = null;
        try {
          if (width > 0 && height > 0) {
            const cw = Math.min(320, width);
            const ch = Math.max(1, Math.round((height / width) * cw));
            const canvas = document.createElement("canvas");
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(video, 0, 0, cw, ch);
              thumbnailUrl = canvas.toDataURL("image/jpeg", 0.72);
              const imgData = ctx.getImageData(0, 0, cw, ch).data;
              let sum = 0;
              let sumSq = 0;
              let count = 0;
              for (let i = 0; i < imgData.length; i += 16) {
                const lum =
                  0.299 * imgData[i] +
                  0.587 * imgData[i + 1] +
                  0.114 * imgData[i + 2];
                sum += lum;
                sumSq += lum * lum;
                count++;
              }
              if (count > 0) {
                const mean = sum / count;
                const variance = Math.max(0, sumSq / count - mean * mean);
                brightness = mean;
                contrast = Math.sqrt(variance);
              }
            }
          }
        } catch {
          // Abaikan bila frame tidak dapat diekstrak
        }

        finish({
          id: crypto.randomUUID(),
          name: file.name,
          size: file.size,
          format: ext,
          label,
          valid: width > 0 && height > 0,
          width,
          height,
          durationSec,
          aspectBucket: classifyAspect(width, height),
          brightness,
          contrast,
          thumbnailUrl,
          objectUrl,
        });
      };

      if (seekTarget > 0) {
        video.onseeked = captureFrame;
        try {
          video.currentTime = seekTarget;
        } catch {
          captureFrame();
        }
      } else {
        video.onloadeddata = captureFrame;
      }
    };
  });
}

export async function auditVideoCollection(
  files: File[],
  task: string,
  onProgress?: (done: number, total: number) => void
): Promise<VideoAuditReport> {
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_VISION_DATASET_BYTES) {
    throw new Error("Total ukuran koleksi video melebihi batas 500 MB.");
  }

  const clips: VideoClipMetric[] = [];
  for (let i = 0; i < files.length; i++) {
    const metric = await probeSingleVideo(files[i]);
    clips.push(metric);
    onProgress?.(i + 1, files.length);
  }

  const valid = clips.filter((c) => c.valid);
  const invalidCount = clips.length - valid.length;
  const classDistribution: Record<string, number> = {};
  const formats: Record<string, number> = {};
  const aspectBuckets: Record<string, number> = {};

  valid.forEach((c) => {
    formats[c.format] = (formats[c.format] || 0) + 1;
    aspectBuckets[c.aspectBucket] = (aspectBuckets[c.aspectBucket] || 0) + 1;
    if (c.label) {
      classDistribution[c.label] = (classDistribution[c.label] || 0) + 1;
    }
  });

  const classCounts = Object.values(classDistribution);
  const classCount = classCounts.length;
  const imbalanceRatio =
    classCount >= 2 && Math.min(...classCounts) > 0
      ? Math.max(...classCounts) / Math.min(...classCounts)
      : null;

  const widths = valid.map((c) => c.width);
  const heights = valid.map((c) => c.height);
  const durations = valid.map((c) => c.durationSec);
  const totalDur = durations.reduce((a, b) => a + b, 0);

  const brightVals = valid
    .map((c) => c.brightness)
    .filter((v): v is number => v !== null);
  const contrastVals = valid
    .map((c) => c.contrast)
    .filter((v): v is number => v !== null);

  const meanBrightness = brightVals.length
    ? brightVals.reduce((a, b) => a + b, 0) / brightVals.length
    : 0;
  const meanContrast = contrastVals.length
    ? contrastVals.reduce((a, b) => a + b, 0) / contrastVals.length
    : 0;

  const uniqueResCount = new Set(valid.map((c) => `${c.width}x${c.height}`))
    .size;
  const minDur = durations.length ? Math.min(...durations) : 0;
  const maxDur = durations.length ? Math.max(...durations) : 0;
  const durRatio = minDur > 0.2 ? maxDur / minDur : maxDur > 0 ? 5 : 1;

  const readiness: VideoReadinessItem[] = [
    {
      name: "Kecukupan jumlah klip",
      status:
        valid.length >= 20
          ? "Siap"
          : valid.length >= 6
            ? "Perhatian"
            : "Kurang",
      evidence: `${valid.length} klip valid terdeteksi${invalidCount > 0 ? ` (${invalidCount} gagal dibaca codec browser)` : ""}. Untuk transfer learning video minimal disarankan ≥ 20 klip per kelas.`,
    },
    {
      name: "Konsistensi resolusi & rasio aspek",
      status:
        uniqueResCount <= 1
          ? "Siap"
          : uniqueResCount <= 3
            ? "Perhatian"
            : "Kurang",
      evidence:
        uniqueResCount <= 1
          ? `Seluruh klip seragam di ${Math.round(median(widths))}×${Math.round(median(heights))} px.`
          : `Ditemukan ${uniqueResCount} variasi resolusi. Disarankan penyeragaman resize + letterbox/center-crop (mis. 224×224) saat preprocessing.`,
    },
    {
      name: "Keseragaman durasi klip",
      status: durRatio <= 2.5 ? "Siap" : durRatio <= 6 ? "Perhatian" : "Kurang",
      evidence: `Rentang durasi ${minDur.toFixed(1)} dtk – ${maxDur.toFixed(1)} dtk (median ${median(durations).toFixed(1)} dtk). Gunakan uniform temporal sampling (8–16 frame/klip).`,
    },
    {
      name: "Keseimbangan kelas & label",
      status:
        classCount === 0
          ? "Perhatian"
          : imbalanceRatio !== null && imbalanceRatio > 2.5
            ? "Perhatian"
            : "Siap",
      evidence:
        classCount === 0
          ? "Belum ada label subfolder terdeteksi. Unggah folder berlabel per kelas untuk klasifikasi video terbimbing."
          : `${classCount} kelas terdeteksi${imbalanceRatio ? ` dengan rasio ketimpangan ${imbalanceRatio.toFixed(2)}×` : ""}.`,
    },
  ];

  const warnings: string[] = [];
  if (invalidCount > 0) {
    warnings.push(
      `${invalidCount} video tidak dapat didekode langsung oleh browser (mis. codec AVI/MKV lawas). Konversi ke MP4 (H.264) agar konsisten di pipeline training.`
    );
  }
  if (imbalanceRatio !== null && imbalanceRatio > 3) {
    warnings.push(
      `Distribusi kelas video timpang (${imbalanceRatio.toFixed(1)}×). Pertimbangkan class-weighted loss atau augmentasi temporal pada kelas minoritas.`
    );
  }
  if (meanBrightness > 0 && (meanBrightness < 45 || meanBrightness > 220)) {
    warnings.push(
      `Rata-rata kecerahan keyframe (${meanBrightness.toFixed(0)}/255) cenderung ekstrem; aktifkan augmentasi ColorJitter saat training.`
    );
  }

  let primaryRec: VideoModelRecommendation;
  let alternativeRecs: VideoModelRecommendation[];

  if (task === "temporal_detection") {
    primaryRec = {
      name: "YOLOv8 / RT-DETR + ByteTrack (Frame-level Detection)",
      complexity: "Menengah",
      reason:
        "Efektif untuk deteksi dan pelacakan objek lintas frame secara real-time dengan biaya pelatihan jauh lebih ringan dibanding 3D CNN murni.",
      computeNote: "1× GPU 8–12 GB VRAM (sampling 5–15 FPS).",
    };
    alternativeRecs = [
      {
        name: "ActionFormer (Temporal Action Localization)",
        complexity: "Tinggi",
        reason:
          "Cocok bila target riset adalah melokalisasi stempel waktu mulai-selesai aksi pada video berdurasi panjang.",
        computeNote: "Ekstraksi fitur backbone I3D/VideoMAE + 1× GPU 16 GB.",
      },
      {
        name: "MobileNetV3-SSD + SORT",
        complexity: "Ringan",
        reason:
          "Pilihan cepat untuk perangkat edge atau eksperimen skripsi tanpa GPU besar.",
        computeNote: "CPU multi-core atau GPU 4–6 GB.",
      },
    ];
  } else if (task === "video_anomaly") {
    primaryRec = {
      name: "CLIP ViT-B/16 + Temporal Autoencoder / MIL",
      complexity: "Menengah",
      reason:
        "Memanfaatkan representasi visual-semantik CLIP per frame lalu mendeteksi penyimpangan pola temporal tanpa perlu anotasi frame-by-frame.",
      computeNote: "1× GPU 8 GB VRAM (ekstraksi embedding beku + kepala MLP ringan).",
    };
    alternativeRecs = [
      {
        name: "VideoMAE-Base (Self-Supervised Feature Extractor)",
        complexity: "Tinggi",
        reason:
          "Sangat kuat menangkap anomali gerakan halus pada rekaman CCTV atau proses industri.",
        computeNote: "GPU 16–24 GB VRAM.",
      },
      {
        name: "Optical Flow + Isolation Forest",
        complexity: "Ringan",
        reason:
          "Baseline statistik yang sangat transparan dan dapat dijalankan di CPU.",
        computeNote: "CPU 4–8 core.",
      },
    ];
  } else {
    // action_recognition / video_classification
    primaryRec =
      valid.length < 40
        ? {
            name: "X3D-M / SlowFast Pretrained (Transfer Learning + Linear Probe)",
            complexity: "Menengah",
            reason:
              "Untuk koleksi video berukuran kecil-menengah, fine-tuning ringan arsitektur X3D-M pretrained Kinetics-400 meminimalkan risiko overfitting.",
            computeNote: "1× GPU 8–12 GB VRAM, 8–16 frame per klip.",
          }
        : {
            name: "VideoMAE-Base / TimeSformer (Vision Transformer Spatiotemporal)",
            complexity: "Tinggi",
            reason:
              "Memberikan akurasi state-of-the-art untuk pengenalan aksi dan klasifikasi video dengan dinamika gerakan kompleks.",
            computeNote: "1× GPU 16–24 GB VRAM (mixed-precision fp16).",
          };

    alternativeRecs = [
      {
        name: "2D CNN / ViT + Temporal Mean/Attention Pooling",
        complexity: "Ringan",
        reason:
          "Sangat efisien jika kelas video sudah dapat dibedakan dari beberapa keyframe representatif.",
        computeNote: "GPU 6–8 GB atau Google Colab T4.",
      },
      {
        name: "R(2+1)D-18 (ResNet Spatiotemporal)",
        complexity: "Menengah",
        reason:
          "Arsitektur klasik yang stabil, mudah direproduksi di PyTorchVideo/Torchvision, dan banyak dirujuk pada jurnal akademik.",
        computeNote: "GPU 8–12 GB VRAM.",
      },
    ];
  }

  return {
    task,
    totalFiles: files.length,
    validCount: valid.length,
    invalidCount,
    totalBytes,
    classCount,
    classDistribution,
    imbalanceRatio,
    formats,
    aspectBuckets,
    resolutionMedian: {
      width: Math.round(median(widths)),
      height: Math.round(median(heights)),
    },
    duration: {
      min: minDur,
      mean: durations.length ? totalDur / durations.length : 0,
      median: median(durations),
      max: maxDur,
      total: totalDur,
    },
    meanBrightness,
    meanContrast,
    clips,
    readiness,
    primaryRec,
    alternativeRecs,
    warnings,
  };
}
