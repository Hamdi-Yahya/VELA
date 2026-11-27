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
      path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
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
