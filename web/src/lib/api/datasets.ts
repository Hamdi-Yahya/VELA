import { ApiError, apiFetch, extractErrorMessage } from "./client";
import { normalizeCleanReport } from "../normalize";
import type { DatasetProfile, CleanReport } from "../types";
import type { CleanStrategy, DatasetSearchResponse } from "../types.extra";

/** Decode base64 UTF-8 dengan aman untuk header X-Dora-Report */
function decodeBase64Utf8(b64: string): string {
  const normalized = b64.trim().replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

/** Profil cepat — hanya metadata tanpa analisis penuh */
export function profileDataset(filename: string, file: File): Promise<DatasetProfile> {
  return apiFetch<DatasetProfile>(
    `/api/datasets/profile?filename=${encodeURIComponent(filename)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
    }
  );
}

export type CleanResult = {
  csv: string;
  report: CleanReport;
};

/**
 * Bersihkan dataset — respons berupa CSV teks.
 * Laporan pembersihan dibaca dari header X-Dora-Report (base64 UTF-8 JSON) dengan fallback aman.
 */
export async function cleanDataset(
  filename: string,
  file: File,
  strategy: CleanStrategy,
  columns?: string[]
): Promise<CleanResult> {
  const params = new URLSearchParams({
    filename,
    strategy,
    ...(columns?.length ? { columns: columns.join(",") } : {}),
  });

  const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90_000);

  let res: Response;
  try {
    res = await fetch(`${BASE}/api/datasets/clean?${params}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if ((err as Error).name === "AbortError") {
      throw new ApiError(0, "Pembersihan melebihi batas waktu. Coba lagi sebentar.");
    }
    throw new ApiError(0, "Tidak dapat terhubung ke server backend saat membersihkan data.");
  }
  clearTimeout(timer);

  if (!res.ok) {
    const ct = res.headers.get("content-type") ?? "";
    let bodyText = "";
    try {
      bodyText = await res.text();
    } catch {
      // Abaikan
    }
    const retryRaw = res.headers.get("Retry-After");
    const retryAfter = retryRaw ? Number.parseInt(retryRaw, 10) : undefined;
    throw new ApiError(
      res.status,
      extractErrorMessage(res.status, bodyText, ct),
      Number.isFinite(retryAfter) ? retryAfter : undefined
    );
  }

  const csv = await res.text();
  if (!csv.trim()) {
    throw new ApiError(500, "Server mengembalikan file CSV bersih yang kosong.");
  }

  const headerRaw = res.headers.get("X-Dora-Report") ?? "";
  let parsedReport: unknown = null;
  if (headerRaw.trim()) {
    try {
      parsedReport = JSON.parse(decodeBase64Utf8(headerRaw));
    } catch {
      parsedReport = null;
    }
  }

  const report = normalizeCleanReport(parsedReport, strategy);
  return { csv, report };
}

/** Cari dataset dari sumber eksternal */
export function searchDatasets(
  q: string,
  sources: string[],
  limit = 20
): Promise<DatasetSearchResponse> {
  const params = new URLSearchParams({
    q,
    sources: sources.join(","),
    limit: String(limit),
  });
  return apiFetch<DatasetSearchResponse>(`/api/datasets/search?${params}`);
}

export interface RemoteDatasetDownload {
  file: File;
  filename: string;
  truncated: boolean;
  rows: number;
}

/** Unduh dataset publik (Hugging Face, Kaggle, OpenML, Zenodo) menjadi File CSV standar siap analisis */
export async function downloadRemoteDataset(
  source: string,
  id: string,
  name: string
): Promise<RemoteDatasetDownload> {
  const params = new URLSearchParams({ source, id, name });
  const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90_000);

  let res: Response;
  try {
    res = await fetch(`${BASE}/api/datasets/remote/download?${params}`, {
      method: "GET",
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if ((err as Error).name === "AbortError") {
      throw new ApiError(0, "Unduhan dataset melebihi batas waktu (90 detik). Coba dataset yang lebih ringkas atau unduh manual lewat tautan sumber.");
    }
    throw new ApiError(0, "Tidak dapat terhubung ke server backend VELA saat mengunduh dataset.");
  }
  clearTimeout(timer);

  if (!res.ok) {
    const ct = res.headers.get("content-type") ?? "";
    let bodyText = "";
    try {
      bodyText = await res.text();
    } catch {
      // ignore
    }
    throw new ApiError(res.status, extractErrorMessage(res.status, bodyText, ct));
  }

  const csvText = await res.text();
  if (!csvText.trim()) {
    throw new ApiError(400, "File CSV yang diterima dari sumber publik kosong.");
  }

  const headerName = res.headers.get("X-Vela-Filename")?.trim();
  const fallbackSlug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 64) || "dataset_publik";
  const filename = headerName && headerName.endsWith(".csv") ? headerName : `${fallbackSlug}.csv`;
  const truncated = res.headers.get("X-Vela-Truncated") === "true";
  const rows = Number.parseInt(res.headers.get("X-Vela-Rows") ?? "0", 10) || 0;

  const file = new File([csvText], filename, { type: "text/csv;charset=utf-8" });
  return { file, filename, truncated, rows };
}
