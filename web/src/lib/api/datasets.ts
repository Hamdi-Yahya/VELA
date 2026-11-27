import { apiFetch } from "./client";
import type { DatasetProfile, CleanReport } from "../types";
import type { CleanStrategy, DatasetSearchResponse } from "../types.extra";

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
 * Laporan pembersihan dibaca dari header X-Dora-Report (base64 JSON).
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
  const res = await fetch(`${BASE}/api/datasets/clean?${params}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  });

  if (!res.ok) {
    let msg = `Pembersihan gagal (${res.status}).`;
    try {
      const data = (await res.json()) as { detail?: string };
      if (data?.detail) msg = data.detail;
    } catch {
      // Abaikan
    }
    throw new Error(msg);
  }

  const csv = await res.text();
  const headerRaw = res.headers.get("X-Dora-Report") ?? "";
  let report: CleanReport = {} as CleanReport;
  try {
    report = JSON.parse(atob(headerRaw));
  } catch {
    // Fallback kosong jika header tidak terbaca
  }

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
