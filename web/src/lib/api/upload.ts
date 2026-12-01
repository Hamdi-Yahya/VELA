import { ApiError, extractErrorMessage } from "./client";
import { normalizeDatasetAnalysis } from "../normalize";
import type { UploadProgress } from "../types.extra";

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
const MAX_CSV_BYTES = 300 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 900_000;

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
    return "File terlalu besar. Batasnya 300 MB.";
  }
  return null;
}

/** Convert formats that the browser cannot decode (Parquet, Feather, ARFF). */
export async function convertDatasetToCsv(file: File, baseName?: string): Promise<File> {
  const raw = await fetch(
    `${BASE}/api/datasets/convert?filename=${encodeURIComponent(file.name)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    }
  );
  if (!raw.ok) {
    const body = await raw.text();
    throw new ApiError(
      raw.status,
      extractErrorMessage(raw.status, body, raw.headers.get("content-type") ?? "")
    );
  }
  const csv = await raw.blob();
  const name = baseName || file.name.replace(/\.[^.]+$/, "dataset");
  return new File([csv], `${name}.csv`, { type: "text/csv;charset=utf-8" });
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
          "Unggah atau analisis melebihi batas waktu. Periksa koneksi, lalu coba lagi."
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
 * Analyze dataset dengan progress unggah, batas 300 MB, dan normalisasi defensif.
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
