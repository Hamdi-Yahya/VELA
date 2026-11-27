import type { UploadProgress } from "../types.extra";

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

/** Upload file via XHR agar bisa lacak progress — kembalikan parsed JSON */
export function uploadFile<T>(
  path: string,
  file: File,
  onProgress?: (p: UploadProgress) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE}${path}`);
    xhr.responseType = "text";

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress({
          loaded: e.loaded,
          total: e.total,
          percent: Math.round((e.loaded / e.total) * 100),
        });
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as T);
        } catch {
          resolve(xhr.responseText as unknown as T);
        }
      } else {
        reject(new Error(`Server mengembalikan status ${xhr.status}`));
      }
    });

    xhr.addEventListener("error", () =>
      reject(new Error("Tidak dapat terhubung ke server."))
    );
    xhr.addEventListener("abort", () =>
      reject(new Error("Upload dibatalkan."))
    );

    xhr.send(file);
  });
}

/**
 * Analyze dataset dengan lacak progress.
 * Header Content-Type TIDAK di-set — browser otomatis pakai octet-stream.
 */
export function analyzeDataset<T>(
  filename: string,
  file: File,
  onProgress?: (p: UploadProgress) => void
): Promise<T> {
  return uploadFile<T>(
    `/api/datasets/analyze?filename=${encodeURIComponent(filename)}`,
    file,
    onProgress
  );
}

