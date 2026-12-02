import { apiFetch } from "./client";
import type { VisionAnalysisResponse } from "../types.extra";
import { MAX_VISION_DATASET_BYTES } from "../visionLimits";

function makeImageForm(
  files: File[],
  options: { task?: string; autoDownload?: boolean }
): FormData {
  const form = new FormData();
  const paths = files.map(
    (file) => (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
  );
  files.forEach((file) => form.append("files", file, file.name));
  form.append("paths", JSON.stringify(paths));
  if (options.task) form.append("task", options.task);
  if (options.autoDownload !== undefined) {
    form.append("auto_download", String(options.autoDownload));
  }
  return form;
}

export interface VisionClassifierStatus {
  model_name: string;
  model_version: string;
  model_size_bytes: number;
  opencv_available: boolean;
  bundle_ready: boolean;
  model_path: string;
  labels_path: string;
}

export interface VisionClassificationResponse {
  model: string;
  model_version: string;
  model_task: string;
  backend_mode?: string;
  label_source?: string | null;
  total_files: number;
  classified_count: number;
  unreadable_count: number;
  mean_top1_score: number;
  predicted_class_distribution: Record<string, number>;
  sample_predictions: Array<{
    name: string;
    folder_csv_label?: string | null;
    predictions: Array<{ label: string; score: number }>;
  }>;
  custom_ml?: {
    status: string;
    method?: string;
    selected_model?: string;
    split?: string;
    feature_count?: number;
    training_samples?: number;
    validation_samples?: number;
    class_count?: number;
    classes?: string[];
    confusion_matrix?: number[][];
    accuracy?: number;
    balanced_accuracy?: number;
    macro_f1?: number;
    weighted_f1?: number;
    note?: string;
  };
  method_note?: string;
}

export function fetchVisionClassifierStatus(): Promise<VisionClassifierStatus> {
  return apiFetch<VisionClassifierStatus>("/api/vision/classifier-status");
}

/** Analisis kumpulan gambar atau arsip ZIP di backend Vision Intelligence */
export async function analyzeVisionDataset(
  files: File[],
  task: string
): Promise<VisionAnalysisResponse> {
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_VISION_DATASET_BYTES) {
    throw new Error("Total ukuran dataset gambar melebihi batas 500 MB.");
  }
  if (files.length === 1 && files[0].name.toLowerCase().endsWith(".zip")) {
    const zipFile = files[0];
    const qs = new URLSearchParams({ filename: zipFile.name, task });
    return apiFetch<VisionAnalysisResponse>(
      `/api/vision/analyze?${qs}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: zipFile,
      },
      900_000
    );
  }

  return apiFetch<VisionAnalysisResponse>(
    "/api/vision/analyze",
    {
      method: "POST",
      body: makeImageForm(files, { task }),
    },
    900_000
  );
}

/** Klasifikasi gambar (MobileNetV2 ONNX / CPU Baseline) & training custom classifier */
export async function classifyVisionDataset(
  files: File[],
  options: { autoDownload?: boolean } = {}
): Promise<VisionClassificationResponse> {
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_VISION_DATASET_BYTES) {
    throw new Error("Total ukuran dataset gambar melebihi batas 500 MB.");
  }
  if (files.length === 1 && files[0].name.toLowerCase().endsWith(".zip")) {
    const zipFile = files[0];
    const qs = new URLSearchParams({
      filename: zipFile.name,
      auto_download: options.autoDownload ? "true" : "false",
    });
    return apiFetch<VisionClassificationResponse>(
      `/api/vision/classify?${qs}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: zipFile,
      },
      900_000
    );
  }

  return apiFetch<VisionClassificationResponse>(
    "/api/vision/classify",
    {
      method: "POST",
      body: makeImageForm(files, { autoDownload: Boolean(options.autoDownload) }),
    },
    900_000
  );
}
