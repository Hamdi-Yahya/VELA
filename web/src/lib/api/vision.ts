import { apiFetch } from "./client";
import type { VisionAnalysisResponse } from "../types.extra";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error(`Gagal membaca ${file.name}`));
    reader.readAsDataURL(file);
  });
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
      120_000
    );
  }

  const encoded = await Promise.all(
    files.map(async (file) => ({
      path:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
        file.name,
      data_base64: await fileToBase64(file),
    }))
  );

  return apiFetch<VisionAnalysisResponse>(
    "/api/vision/analyze",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, files: encoded }),
    },
    120_000
  );
}

/** Klasifikasi gambar (MobileNetV2 ONNX / CPU Baseline) & training custom classifier */
export async function classifyVisionDataset(
  files: File[],
  options: { autoDownload?: boolean } = {}
): Promise<VisionClassificationResponse> {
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
      180_000
    );
  }

  const encoded = await Promise.all(
    files.map(async (file) => ({
      path:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
        file.name,
      data_base64: await fileToBase64(file),
    }))
  );

  return apiFetch<VisionClassificationResponse>(
    "/api/vision/classify",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auto_download: Boolean(options.autoDownload),
        files: encoded,
      }),
    },
    180_000
  );
}
