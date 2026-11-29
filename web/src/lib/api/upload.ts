import { ApiError, extractErrorMessage } from "./client";
import { normalizeDatasetAnalysis } from "../normalize";
import type { UploadProgress } from "../types.extra";

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
const MAX_CSV_BYTES = 10 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 120_000;

/** Validasi file CSV di frontend sebelum dikirim ke server (sesuai design.md §8.1 & master.md §5) */
export function validateCsvFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext !== "csv") {
    return "VELA versi web hanya membaca file CSV (.csv).";
  }
  if (file.size === 0) {
    return "File CSV kosong. Pilih file yang berisi data tabel.";
  }
  if (file.size > MAX_CSV_BYTES) {
    return "File terlalu besar. Batasnya 10 MB. Coba simpan sebagian baris saja, lalu unggah lagi.";
  }
  return null;
}

/** Upload file raw bytes (application/octet-stream) via XHR agar progress terlacak stabil */
export function uploadFile<T>(
  path: string,
  file: File,
  onProgress?: (p: UploadProgress) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE}${path}`);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.responseType = "text";
    xhr.setRequestHeader("Content-Type", "application/octet-stream");

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress({
          loaded: e.loaded,
          total: e.total,
          percent: Math.min(100, Math.round((e.loaded / e.total) * 100)),
        });
      }
    });

    xhr.addEventListener("load", () => {
      const ct = xhr.getResponseHeader("content-type") ?? "";
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText);
          resolve(parsed as T);
        } catch {
          reject(
            new ApiError(
              xhr.status,
              "Respons server tidak berformat JSON yang valid. Pastikan server API VELA berjalan normal."
            )
          );
        }
      } else {
        const retryRaw = xhr.getResponseHeader("Retry-After");
        const retryAfter = retryRaw ? Number.parseInt(retryRaw, 10) : undefined;
        const msg = extractErrorMessage(xhr.status, xhr.responseText ?? "", ct);
        reject(
          new ApiError(
            xhr.status,
            msg,
            Number.isFinite(retryAfter) ? retryAfter : undefined
          )
        );
      }
    });

    xhr.addEventListener("timeout", () =>
      reject(
        new ApiError(
          0,
          "Analisis melebihi batas waktu (2 menit). Coba unggah file lebih kecil atau ulangi sebentar lagi."
        )
      )
    );

    xhr.addEventListener("error", () =>
      reject(
        new ApiError(
          0,
          "Tidak dapat terhubung ke server backend. Pastikan server FastAPI aktif di port 8000."
        )
      )
    );

    xhr.addEventListener("abort", () =>
      reject(new ApiError(0, "Unggahan dibatalkan."))
    );

    xhr.send(file);
  });
}

/**
 * Analyze dataset dengan lacak progress XHR, validasi CSV ≤ 10 MB, dan normalisasi defensif.
 */
export async function analyzeDataset<T>(
  filename: string,
  file: File,
  onProgress?: (p: UploadProgress) => void
): Promise<T> {
  const validationErr = validateCsvFile(file);
  if (validationErr) {
    throw new ApiError(400, validationErr);
  }
  const raw = await uploadFile<unknown>(
    `/api/datasets/analyze?filename=${encodeURIComponent(filename)}`,
    file,
    onProgress
  );
  return normalizeDatasetAnalysis(raw) as unknown as T;
}
